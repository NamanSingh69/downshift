import { MODELS, getModel } from "./models";
import { tierFor } from "./tiers";
import { LEVERS, type Lever, type LineResult, type Model, type Option, type Quality, type Report, type Tier, type WorkloadLine } from "./types";

export const MINUTES_PER_MONTH = 730 * 60;
/** Share of requests assumed easy enough for a model one tier down. See ARCHITECTURE.md. */
export const ROUTED_SHARE = 0.3;
export const COMMITMENT_DISCOUNT = 0.2;
/** A switch has to save at least this much, or we say "keep what you have". */
export const MIN_SWITCH_SHARE = 0.05;
export const MIN_SWITCH_USD = 1;

const TIER_NAME: Record<Tier, string> = { 1: "frontier", 2: "strong", 3: "basic", 4: "unsuitable" };
const TIER_LIMIT: Record<Quality, Tier> = { frontier: 1, "good-enough": 2, cheapest: 3 };

/** Chance the previous request came recently enough to keep the cache warm, for evenly random arrivals. */
export function cacheHitRate(requestsPerMonth: number, ttlMinutes: number): number {
  return 1 - Math.exp((-requestsPerMonth * ttlMinutes) / MINUTES_PER_MONTH);
}

interface Settings { requests: number; caching: boolean; batching: boolean }

/** Monthly USD for `requests` requests on one model. Every discount is used only when it lowers the bill. */
export function monthlyCost(model: Model, line: WorkloadLine, { requests, caching, batching }: Settings): number {
  const prefix = line.inputTokens * line.prefixShare;
  const plain = line.inputTokens * model.input + line.outputTokens * model.output;
  let cached = plain;
  if (model.cache && (caching || model.cache.automatic) && prefix >= model.cache.minTokens) {
    const hit = cacheHitRate(requests, model.cache.ttlMinutes);
    const prefixPrice = hit * model.cache.read + (1 - hit) * model.cache.write;
    cached = Math.min(plain, plain - prefix * model.input + prefix * prefixPrice);
  }
  let waiting = cached;
  if (batching && model.batch) {
    const keep = 1 - model.batch.discount;
    waiting = Math.min(cached, model.batch.stacksWithCache ? cached * keep : plain * keep);
  }
  const perRequest = (1 - line.batchShare) * cached + line.batchShare * waiting;
  return (requests * perRequest) / 1e6;
}

/** One or two models sharing the traffic. */
interface Plan { main: Model; easy: Model | null }

function planCost(plan: Plan, line: WorkloadLine, caching: boolean, batching: boolean): number {
  const all = line.requestsPerMonth;
  if (!plan.easy) return monthlyCost(plan.main, line, { requests: all, caching, batching });
  return monthlyCost(plan.main, line, { requests: all * (1 - ROUTED_SHARE), caching, batching }) +
    monthlyCost(plan.easy, line, { requests: all * ROUTED_SHARE, caching, batching });
}

const candidates = (line: WorkloadLine, limit: Tier): Model[] =>
  MODELS.filter((m) => m.status === "current" && tierFor(m.id, line.task).tier <= limit);

const worthIt = (from: number, to: number): boolean => from - to >= Math.max(MIN_SWITCH_USD, from * MIN_SWITCH_SHARE);

export function analyseLine(line: WorkloadLine): LineResult {
  const current = getModel(line.modelId);
  const limit = TIER_LIMIT[line.quality];
  const asIs = (p: Plan): number => planCost(p, line, line.alreadyCaching, line.alreadyBatching);
  const full = (p: Plan): number => planCost(p, line, true, true);
  const alone = (main: Model): Plan => ({ main, easy: null });
  const meetsNeed = (m: Model): boolean => tierFor(m.id, line.task).tier <= limit;
  const start = asIs(alone(current));

  // 1. Downgrade. Judge models by the bill after every discount, as the table on the page does, against today's bill.
  let main = current;
  for (const m of candidates(line, limit)) {
    if (full(alone(m)) <= start && full(alone(m)) < full(alone(main)) - 1e-12) main = m;
  }
  if (!worthIt(full(alone(current)), full(alone(main)))) main = current;

  // 2. Routing: easy requests go one tier down if that is really cheaper. Never for "must stay frontier", and
  // "cheapest" already sends everything to the cheapest suitable model.
  let plan = alone(main);
  if (limit === 2 && meetsNeed(main)) {
    for (const easy of candidates(line, 3)) {
      const p: Plan = { main, easy };
      if (easy.id !== main.id && asIs(p) <= asIs(alone(main)) && full(p) < full(plan) - 1e-12) plan = p;
    }
    if (!worthIt(full(alone(main)), full(plan))) plan = alone(main);
  }

  // 3 and 4. Caching, then batch, each priced on the models chosen above. Differences of one running total cannot double-count.
  // A cheaper model that only pays off with its discounts on starts out dearer than today. That extra comes off the
  // discount that makes up for it, so no part is negative and the parts still add up.
  const steps: Record<Lever, number> = {
    downgrade: asIs(alone(main)),
    routing: asIs(plan),
    caching: planCost(plan, line, true, line.alreadyBatching),
    batch: full(plan),
  };
  const savings = {} as Record<Lever, number>;
  let running = start;
  for (const lever of LEVERS) {
    const next = Math.min(running, steps[lever]);
    savings[lever] = running - next;
    running = next;
  }

  const options = topOptions(line, limit);
  return {
    line, currentCost: start, optimisedCost: running, savings,
    recommendedModelId: plan.main.id, routedModelId: plan.easy?.id ?? null,
    options, reason: explain(line, current, plan, savings, start, steps.downgrade > start, meetsNeed(plan.main) ? null : options[0]),
  };
}

function topOptions(line: WorkloadLine, limit: Tier): Option[] {
  return candidates(line, limit)
    .map((m) => ({
      modelId: m.id, tier: tierFor(m.id, line.task).tier,
      monthlyCost: monthlyCost(m, line, { requests: line.requestsPerMonth, caching: true, batching: true }),
    }))
    .sort((a, b) => a.monthlyCost - b.monthlyCost)
    .slice(0, 3);
}

/** `better` is set when the kept model is below the chosen quality: the cheapest one that is not, even if it costs more. */
function explain(line: WorkloadLine, current: Model, plan: Plan, savings: Record<Lever, number>, start: number, needsDiscounts: boolean, better: Option | null | undefined): string {
  const parts: string[] = [];
  if (plan.main.id !== current.id) {
    parts.push(`${plan.main.name} is in the ${TIER_NAME[tierFor(plan.main.id, line.task).tier]} group for this task and costs less${needsDiscounts ? " once the changes below are on" : ""}`);
  }
  if (plan.easy) parts.push(`${Math.round(ROUTED_SHARE * 100)}% of requests can go to ${plan.easy.name}`);
  const notable = Math.max(MIN_SWITCH_USD, start * 0.01);
  if (savings.caching >= notable) parts.push("the repeated part of your prompt can be cached");
  if (savings.batch >= notable) parts.push("work that can wait can use batch pricing");
  if (better) {
    const cost = better.monthlyCost.toLocaleString("en-US", { style: "currency", currency: "USD" });
    parts.unshift(`${current.name} is below the quality you chose for this task. The cheapest model that meets it is ${getModel(better.modelId).name}, for ${cost} a month`);
  }
  if (parts.length === 0) return `${current.name} is already a good fit. We found nothing worth changing.`;
  const text = parts.join("; ");
  return `${text[0]?.toUpperCase()}${text.slice(1)}.`;
}

export function analyse(lines: readonly WorkloadLine[]): Report {
  const results = lines.map(analyseLine);
  const sum = (f: (r: LineResult) => number): number => results.reduce((t, r) => t + f(r), 0);
  const currentMonthly = sum((r) => r.currentCost);
  const optimisedMonthly = sum((r) => r.optimisedCost);
  const savings = {} as Record<Lever, number>;
  for (const lever of LEVERS) savings[lever] = sum((r) => r.savings[lever]);
  const monthlySavings = currentMonthly - optimisedMonthly;
  return {
    lines: results, currentMonthly, optimisedMonthly, monthlySavings, annualSavings: monthlySavings * 12, savings,
    commitmentExtra: optimisedMonthly * COMMITMENT_DISCOUNT,
    commitmentInstead: currentMonthly * COMMITMENT_DISCOUNT,
  };
}
