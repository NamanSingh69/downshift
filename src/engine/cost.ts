import { MODELS, getModel } from "./models";
import { SCORES, isBetter, tierFor } from "./tiers";
import { LEVERS, type Lever, type LineResult, type Model, type Option, type Quality, type Report, type Tier, type WorkloadLine } from "./types";

export const MINUTES_PER_MONTH = 730 * 60;
/** Share of requests assumed easy enough for a model one tier down. See ARCHITECTURE.md. */
export const ROUTED_SHARE = 0.3;
export const COMMITMENT_DISCOUNT = 0.2;
/** USD a month. Our own choice: the smallest bill of the buyer described in GTM.md. */
export const COMMITMENT_MIN_USD = 2_000;
/** Requests a month, about one every ten minutes. Below it a few heavy jobs decide the bill. Our own choice. */
export const STEADY_FROM = 4_380;
/** A switch has to save at least this much, or we say "keep what you have". */
export const MIN_SWITCH_SHARE = 0.05;
export const MIN_SWITCH_USD = 1;
/** Prices this close count as equal, and then the better model wins. */
export const TIE_SHARE = 0.05;
/** Stored with every report. Change it with each change of a price or a rule (add a letter for a second one on the same day). */
export const RULES = "2026-12-24";

const TIER_NAME: Record<Tier, string> = { 1: "frontier", 2: "strong", 3: "basic", 4: "unsuitable" };
const TIER_LIMIT: Record<Quality, Tier> = { frontier: 1, "good-enough": 2, cheapest: 3 };

/** Chance the previous request came recently enough to keep the cache warm, for evenly random arrivals. */
export function cacheHitRate(requestsPerMonth: number, ttlMinutes: number): number {
  return 1 - Math.exp((-requestsPerMonth * ttlMinutes) / MINUTES_PER_MONTH);
}

/** asSet: price the settings as they are, also where caching costs more than it saves. Otherwise a discount is used only when it lowers the bill. */
interface Settings { requests: number; caching: boolean; batching: boolean; asSet?: boolean }

/** Monthly USD for `requests` requests on one model. */
export function monthlyCost(model: Model, line: WorkloadLine, { requests, caching, batching, asSet = false }: Settings): number {
  const prefix = line.inputTokens * line.prefixShare;
  const plain = line.inputTokens * model.input + line.outputTokens * model.output;
  let cached = plain;
  let reads = 0;
  if (model.cache && (caching || model.cache.automatic) && prefix >= model.cache.minTokens) {
    const hit = cacheHitRate(requests, model.cache.ttlMinutes);
    const prefixPrice = hit * model.cache.read + (1 - hit) * model.cache.write;
    cached = plain - prefix * model.input + prefix * prefixPrice;
    if (!asSet) cached = Math.min(plain, cached);
    reads = prefix * hit * model.cache.read;
  }
  let waiting = cached;
  if (batching && model.batch) {
    const { discount, onCached } = model.batch;
    const both = onCached === null ? Infinity : cached * (1 - discount) + reads * (discount - onCached);
    waiting = Math.min(cached, both, asSet && onCached !== null ? Infinity : plain * (1 - discount));
  }
  const perRequest = (1 - line.batchShare) * cached + line.batchShare * waiting;
  return (requests * perRequest) / 1e6;
}

/** One or two models sharing the traffic. */
interface Plan { main: Model; easy: Model | null }

function planCost(plan: Plan, line: WorkloadLine, caching: boolean, batching: boolean, asSet = false): number {
  const all = line.requestsPerMonth;
  if (!plan.easy) return monthlyCost(plan.main, line, { requests: all, caching, batching, asSet });
  return monthlyCost(plan.main, line, { requests: all * (1 - ROUTED_SHARE), caching, batching, asSet }) +
    monthlyCost(plan.easy, line, { requests: all * ROUTED_SHARE, caching, batching, asSet });
}

const isBelow = (id: string, line: WorkloadLine): boolean => tierFor(id, line.task).tier > TIER_LIMIT[line.quality];

const candidates = (line: WorkloadLine, limit: Tier): Model[] =>
  MODELS.filter((m) => m.status === "current" && line.outputTokens <= (m.maxOutput ?? Infinity) && tierFor(m.id, line.task).tier <= limit);

const worthIt = (from: number, to: number): boolean => from - to >= Math.max(MIN_SWITCH_USD, from * MIN_SWITCH_SHARE);

/** The cheapest model, or a better one that costs at most 5% more. */
function pick(models: readonly Model[], cost: (m: Model) => number, line: WorkloadLine): Model | null {
  const sorted = [...models].sort((a, b) => cost(a) - cost(b));
  const cheapest = sorted[0];
  if (!cheapest) return null;
  return sorted.filter((m) => cost(m) <= cost(cheapest) * (1 + TIE_SHARE))
    .reduce((best, m) => (isBetter(m.id, best.id, line.task) ? m : best));
}

export function analyseLine(line: WorkloadLine): LineResult {
  const current = getModel(line.modelId);
  const limit = TIER_LIMIT[line.quality];
  const asIs = (p: Plan): number => planCost(p, line, line.alreadyCaching, line.alreadyBatching, true);
  const full = (p: Plan): number => planCost(p, line, true, true);
  const alone = (main: Model): Plan => ({ main, easy: null });
  const tooWeak = isBelow(current.id, line);
  const start = asIs(alone(current));

  // 1. Downgrade. Judge models by the bill after every discount, as the table on the page does, against today's bill.
  // A model that is good enough has to be beaten by 5%. One that is too weak goes as soon as a better one costs no more than today.
  const priceOf = (m: Model): number => full(alone(m));
  const main = pick(candidates(line, limit).filter((m) => priceOf(m) <= start && (tooWeak || worthIt(priceOf(current), priceOf(m)))), priceOf, line) ?? current;

  // 2. Routing: easy requests go one tier down if that is really cheaper. Never for "must stay frontier", and
  // "cheapest" already sends everything to the cheapest suitable model.
  let easy: Model | null = null;
  if (limit === 2 && !isBelow(main.id, line)) {
    const split = (m: Model): Plan => ({ main, easy: m });
    easy = pick(candidates(line, 3).filter((m) => asIs(split(m)) <= asIs(alone(main)) && worthIt(priceOf(main), full(split(m)))), (m) => full(split(m)), line);
  }
  const plan: Plan = { main, easy };

  // 3 and 4. Caching, then batch, each priced on the models chosen above. Differences of one running total cannot double-count.
  // A cheaper model that only pays off with its discounts on starts out dearer than today. That extra comes off the
  // discount that makes up for it, so no part is negative and the parts still add up.
  const steps: Record<Lever, number> = {
    downgrade: asIs(alone(main)),
    routing: asIs(plan),
    caching: planCost(plan, line, true, line.alreadyBatching),
    batch: full(plan),
  };
  const cachingLoses = planCost(plan, line, line.alreadyCaching, line.alreadyBatching) < steps.routing - 1e-9;
  const savings = {} as Record<Lever, number>;
  let running = start;
  for (const lever of LEVERS) {
    const next = Math.min(running, steps[lever]);
    savings[lever] = running - next;
    running = next;
  }

  const needsDiscounts = steps.downgrade > start;
  const notable = Math.max(MIN_SWITCH_USD, start * 0.01);
  /** Worth a word: it saves something, or the new model is only cheaper because of it. */
  const mention = (saving: number, step: number): boolean => saving >= notable || (needsDiscounts && step >= 0.01);
  const changes: string[] = [];
  if (mention(savings.caching, steps.routing - steps.caching)) changes.push(cachingLoses ? "caching costs more than it saves at this volume, so leave it off" : "the repeated part of your prompt can be cached");
  if (mention(savings.batch, steps.caching - steps.batch)) changes.push("work that can wait can use batch pricing");

  const options = topOptions(line, limit, priceOf, main === current ? null : main);
  return {
    line, currentCost: start, optimisedCost: running, savings,
    recommendedModelId: plan.main.id, routedModelId: plan.easy?.id ?? null,
    options, reason: explain(line, current, plan, changes, needsDiscounts, isBelow(main.id, line) ? options[0] : undefined),
  };
}

/** The model we advise first, or our pick when we advise no switch. Then the cheapest others. */
function topOptions(line: WorkloadLine, limit: Tier, cost: (m: Model) => number, advised: Model | null): Option[] {
  const all = candidates(line, limit);
  const first = advised ?? pick(all, cost, line);
  const others = all.filter((m) => m !== first).sort((a, b) => cost(a) - cost(b));
  return [...(first ? [first] : []), ...others].slice(0, 3)
    .map((m) => ({ modelId: m.id, tier: tierFor(m.id, line.task).tier, monthlyCost: cost(m) }));
}

/** `better` is set when the kept model is below the chosen quality: our pick among those that are not. It costs more than today's bill. */
function explain(line: WorkloadLine, current: Model, plan: Plan, changes: string[], needsDiscounts: boolean, better: Option | undefined): string {
  const parts: string[] = [];
  if (plan.main.id !== current.id) {
    const place = tierFor(plan.main.id, line.task);
    if (isBelow(current.id, line)) parts.push(`${current.name} is below the quality you chose for this task`);
    parts.push(`${plan.main.name} is in the ${TIER_NAME[place.tier]} group for this task (${place.basis}, ${current.name}: ${tierFor(current.id, line.task).basis}) and costs less${needsDiscounts ? " once the changes below are on" : ""}`);
    if (place.lowerAtDefault) parts.push(`it reaches that group only at its highest effort setting (Intelligence Index ${SCORES[plan.main.id]?.ii}, but ${SCORES[plan.main.id]?.low} at the default), which writes more output tokens than we price here`);
  }
  if (plan.easy) parts.push(`${Math.round(ROUTED_SHARE * 100)}% of requests can go to ${plan.easy.name}, in the ${TIER_NAME[tierFor(plan.easy.id, line.task).tier]} group`);
  parts.push(...changes);
  if (better) {
    const cost = better.monthlyCost.toLocaleString("en-US", { style: "currency", currency: "USD" });
    parts.unshift(`${current.name} is below the quality you chose for this task. ${getModel(better.modelId).name} meets it for ${cost} a month`);
  }
  if (parts.length === 0) return `${current.name} is already a good fit. We found nothing worth changing.`;
  const text = parts.join("; ");
  return `${text[0]?.toUpperCase()}${text.slice(1)}.`;
}

/** True when we keep a model that is below the chosen quality, because every one that meets it costs more than today's bill. */
export const missesQuality = (report: Report): boolean => report.lines.some((r) => isBelow(r.recommendedModelId, r.line));
/** True when a model in use today is below the chosen quality, whether we can replace it or not. */
export const startsBelow = (report: Report): boolean => report.lines.some((r) => isBelow(r.line.modelId, r.line));

/** Monthly USD saved by the commitment, or null where we do not offer it. */
export interface CommitmentOffer { instead: number | null; extra: number | null }

/**
 * Whoever uses less than 1 - discount of what they committed to pays more than list price. So we offer it only on a
 * bill that is large enough and where at least that share comes from steady work: requests that cannot wait, in a
 * workload with regular traffic. The form does not ask how use changes from month to month, so this is a stand-in.
 */
export function commitmentOffer(report: Report): CommitmentOffer {
  const fits = (total: number, cost: (r: LineResult) => number): boolean => {
    const steady = report.lines
      .filter((r) => r.line.requestsPerMonth >= STEADY_FROM)
      .reduce((t, r) => t + cost(r) * (1 - r.line.batchShare), 0);
    return total >= COMMITMENT_MIN_USD && steady >= total * (1 - COMMITMENT_DISCOUNT);
  };
  if (!fits(report.currentMonthly, (r) => r.currentCost)) return { instead: null, extra: null };
  // Our own advice can shrink the bill below what is worth committing to.
  return { instead: report.commitmentInstead, extra: fits(report.optimisedMonthly, (r) => r.optimisedCost) ? report.commitmentExtra : null };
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
    rules: RULES,
  };
}
