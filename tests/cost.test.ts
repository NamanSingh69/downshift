import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { COMMITMENT_MIN_USD, RULES, STEADY_FROM, analyse, analyseLine, cacheHitRate, commitmentOffer, monthlyCost } from "../src/engine/cost";
import { MODELS, getModel } from "../src/engine/models";
import { tierFor } from "../src/engine/tiers";
import { EFFICIENT_BELOW, isLean } from "../src/shared/thresholds";
import { LEVERS, QUALITIES, TASKS, type WorkloadLine } from "../src/engine/types";

const line = (over: Partial<WorkloadLine> = {}): WorkloadLine => ({
  id: "a", label: "Support bot", modelId: "gpt-6.2-sol", requestsPerMonth: 40_000, inputTokens: 3_000, outputTokens: 400,
  task: "chat", quality: "good-enough", prefixShare: 0.8, batchShare: 0, alreadyCaching: false, alreadyBatching: false, ...over,
});

describe("current cost", () => {
  it("multiplies tokens by the published price", () => {
    // 40,000 x (3,000 x $2 + 400 x $10) / 1M = $400
    expect(analyseLine(line({ prefixShare: 0 })).currentCost).toBeCloseTo(400, 6);
  });
  it("counts caching in today's bill where the provider does it without being asked", () => {
    for (const modelId of ["gpt-5.4", "gemini-4-carbon"]) {
      const own = line({ modelId, inputTokens: 10_000, prefixShare: 0.7, quality: "frontier" });
      expect(analyseLine(own).currentCost).toBeCloseTo(analyseLine({ ...own, alreadyCaching: true }).currentCost, 9);
      expect(analyseLine(own).currentCost).toBeLessThan(analyseLine({ ...own, prefixShare: 0 }).currentCost);
    }
    const optIn = line({ modelId: "claude-opus-5-6", prefixShare: 0.7, quality: "frontier" });
    expect(analyseLine(optIn).currentCost).toBeGreaterThan(analyseLine({ ...optIn, alreadyCaching: true }).currentCost);
  });
  it("does not assume that GPT-6 reuses a fixed start in front of a changing end, because by default it does not", () => {
    const own = line({ prefixShare: 0.7, quality: "frontier" });
    const r = analyseLine(own);
    expect(r.currentCost).toBeCloseTo(400, 6);
    // 40,000 x (2,100 x $0.10 + 900 x $2 + 400 x $10) / 1M = $240.40 once a breakpoint is set
    expect(analyseLine({ ...own, alreadyCaching: true }).currentCost).toBeCloseTo(240.4, 1);
    expect(r.savings.caching).toBeCloseTo(159.6, 1);
  });
  it("counts caching and batching the user already has, so they are not sold back as savings", () => {
    const r = analyseLine(line({ modelId: "claude-opus-5-6", quality: "frontier", batchShare: 0.5, alreadyCaching: true, alreadyBatching: true }));
    expect(r.savings.caching).toBeLessThanOrEqual(1e-9);
    expect(r.savings.batch).toBeLessThanOrEqual(1e-9);
  });
});

describe("caching", () => {
  it("does nothing when the repeated prefix is under the provider's minimum", () => {
    const m = getModel("gpt-6.2-sol");
    const l = line({ inputTokens: 1_000, prefixShare: 0.9 });
    expect(monthlyCost(m, l, { requests: 40_000, caching: true, batching: false })).toBeCloseTo(
      monthlyCost(m, l, { requests: 40_000, caching: false, batching: false }), 9);
  });
  it("never makes the bill higher, even when traffic is too thin to keep the cache warm", () => {
    const m = getModel("claude-opus-5-6");
    const l = line({ requestsPerMonth: 30 });
    expect(cacheHitRate(30, 5)).toBeLessThan(0.01);
    expect(monthlyCost(m, l, { requests: 30, caching: true, batching: false })).toBeCloseTo(
      monthlyCost(m, l, { requests: 30, caching: false, batching: false }), 9);
  });
});

describe("caching that is on but does not pay", () => {
  const thin = (over: Partial<WorkloadLine>): WorkloadLine =>
    line({ quality: "frontier", requestsPerMonth: 30, inputTokens: 20_000, outputTokens: 500, prefixShare: 0.9, alreadyCaching: true, ...over });
  it("puts the paid cache writes in today's bill", () => {
    // 30 x (18,000 x about $5 + 2,000 x $4 + 500 x $20) / 1M = $3.23, against $2.70 without caching
    const r = analyseLine(thin({ modelId: "claude-opus-5-6" }));
    expect(r.currentCost).toBeCloseTo(3.23, 2);
    expect(analyseLine(thin({ modelId: "claude-opus-5-6", alreadyCaching: false })).currentCost).toBeCloseTo(2.7, 6);
  });
  it("puts them in the batch part of today's bill as well", () => {
    // Everything in batch: half of $3.23, not half of $2.70, because the cache is on there too
    const r = analyseLine(thin({ modelId: "claude-opus-5-6", batchShare: 1, alreadyBatching: true }));
    expect(r.currentCost).toBeCloseTo(3.23 / 2, 2);
    expect(r.optimisedCost).toBeCloseTo(2.7 / 2, 2);
  });
  it("advises to leave it off, and does not advise to cache", () => {
    const r = analyseLine(thin({ modelId: "gemini-helium", requestsPerMonth: 500, inputTokens: 90_000 }));
    expect(r.recommendedModelId).toBe("gemini-helium");
    expect(r.savings.caching).toBeGreaterThan(1);
    expect(r.optimisedCost).toBeCloseTo(monthlyCost(getModel("gemini-helium"), r.line, { requests: 500, caching: false, batching: false }), 6);
    expect(r.reason).toMatch(/costs more than it saves at this volume, so leave it off/);
    expect(r.reason).not.toMatch(/can be cached/);
  });
});

describe("batch", () => {
  it("halves the waiting share where the provider sells batch", () => {
    const m = getModel("gpt-6.2-sol");
    const l = line({ batchShare: 1, prefixShare: 0 });
    expect(monthlyCost(m, l, { requests: 40_000, caching: false, batching: true })).toBeCloseTo(200, 6);
  });
  it("does not stack batch with caching on Groq, whose docs say the discounts do not combine", () => {
    const m = getModel("groq/gpt-oss-120b");
    const l = line({ batchShare: 1, inputTokens: 4_000, prefixShare: 1, outputTokens: 0 });
    const cost = monthlyCost(m, l, { requests: 1_000_000, caching: true, batching: true });
    expect(cost).toBeCloseTo((4_000 * 0.33 * 0.5 * 1_000_000) / 1e6, 0);
  });
});

describe("published rules for caching and batch together", () => {
  const bill = (over: Partial<WorkloadLine>): number => analyseLine(line({ inputTokens: 10_000, prefixShare: 1, batchShare: 1, alreadyCaching: true, alreadyBatching: true, ...over })).currentCost;
  it("halves cached tokens in a Mistral batch, as its price table does", () => {
    // 300,000 x (10,000 x $0.0125 + 400 x $0.30) / 1M = $73.50
    expect(bill({ modelId: "mistral-5-flash", requestsPerMonth: 300_000 })).toBeCloseTo(73.5, 1);
  });
  it("keeps the cached price of Gemini 2.5 Flash-Lite in a batch, as its price table does", () => {
    // 300,000 x (10,000 x $0.01 + 400 x $0.20) / 1M = $54
    expect(bill({ modelId: "gemini-2.5-flash-lite", requestsPerMonth: 300_000 })).toBeCloseTo(54, 1);
  });
  it("keeps the cache of GPT-5.4 warm for 30 minutes, the time OpenAI calls typical", () => {
    // Hit rate 1 - e^(-5,000 x 30 / 43,800) = 0.9675: 5,000 x (18,000 x $0.3232 + 2,000 x $2.50 + 400 x $15) / 1M
    expect(bill({ modelId: "gpt-5.4", requestsPerMonth: 5_000, inputTokens: 20_000, prefixShare: 0.9, batchShare: 0 })).toBeCloseTo(84.09, 1);
  });
});

describe("no double counting", () => {
  it("makes the levers add up to exactly the total saving, for every model, task and quality", () => {
    for (const m of MODELS) for (const task of TASKS) for (const quality of QUALITIES) {
      const r = analyseLine(line({ modelId: m.id, task, quality, batchShare: 0.4 }));
      const sum = LEVERS.reduce((s, k) => s + r.savings[k], 0);
      expect(sum).toBeCloseTo(r.currentCost - r.optimisedCost, 6);
      expect(r.optimisedCost).toBeGreaterThan(0);
      for (const k of LEVERS) expect(r.savings[k]).toBeGreaterThanOrEqual(-1e-9);
    }
  });
  it("values caching on the replacement model, not on the model it just replaced", () => {
    const l = line({ modelId: "claude-fable-5-2" });
    const r = analyseLine(l);
    const old = getModel("claude-fable-5-2");
    const cachingOnOld = monthlyCost(old, l, { requests: 40_000, caching: false, batching: false }) -
      monthlyCost(old, l, { requests: 40_000, caching: true, batching: false });
    expect(r.recommendedModelId).not.toBe("claude-fable-5-2");
    expect(r.savings.caching).toBeLessThan(cachingOnOld / 5);
  });
});

describe("recommendations", () => {
  it("does not keep a model when the table beside it shows a clearly cheaper one", () => {
    const r = analyseLine(line({ modelId: "gpt-4o-mini", requestsPerMonth: 100_000, inputTokens: 9_000, prefixShare: 0.9, batchShare: 1, alreadyCaching: true }));
    expect(r.options.length).toBeGreaterThan(0);
    for (const modelId of ["gpt-4o-mini", "claude-opus-5-6", "gemini-3.8-flash"])
      for (const task of TASKS) for (const quality of QUALITIES) for (const batchShare of [0, 0.5, 1]) for (const prefixShare of [0, 0.5, 0.95])
        for (const inputTokens of [500, 5_000, 50_000]) for (const requestsPerMonth of [2_000, 200_000]) {
          const x = analyseLine(line({ modelId, task, quality, batchShare, prefixShare, inputTokens, requestsPerMonth }));
          const best = x.options[0]?.monthlyCost ?? Infinity;
          expect(x.optimisedCost - best).toBeLessThan(Math.max(1, x.optimisedCost * 0.05) + 1e-9);
          for (const k of LEVERS) expect(x.savings[k]).toBeGreaterThanOrEqual(-1e-9);
          expect(LEVERS.reduce((s, k) => s + x.savings[k], 0)).toBeCloseTo(x.currentCost - x.optimisedCost, 6);
        }
  });
  it("never moves work to a model below the tier the user asked for, or to a preview model", () => {
    const limit = { frontier: 1, "good-enough": 2, cheapest: 3 } as const;
    for (const m of MODELS) for (const task of TASKS) for (const quality of QUALITIES) {
      const r = analyseLine(line({ modelId: m.id, task, quality }));
      for (const o of r.options) expect(tierFor(o.modelId, task).tier).toBeLessThanOrEqual(limit[quality]);
      if (r.recommendedModelId === m.id) continue;
      expect(tierFor(r.recommendedModelId, task).tier).toBeLessThanOrEqual(limit[quality]);
      expect(getModel(r.recommendedModelId).status).toBe("current");
    }
  });
  it("moves no request below frontier when the user says it must stay frontier", () => {
    for (const m of MODELS) for (const task of TASKS) {
      const r = analyseLine(line({ modelId: m.id, task, quality: "frontier" }));
      expect(r.routedModelId).toBeNull();
      if (r.recommendedModelId !== m.id) expect(tierFor(r.recommendedModelId, task).tier).toBe(1);
    }
  });
  it("routes easy requests only for good enough, at most one level down, and says which level", () => {
    let routed = 0;
    for (const m of MODELS) for (const task of TASKS) for (const quality of QUALITIES) for (const inputTokens of [500, 3_000]) for (const outputTokens of [50, 2_000]) {
      const r = analyseLine(line({ modelId: m.id, task, quality, inputTokens, outputTokens }));
      if (!r.routedModelId) continue;
      routed++;
      expect(quality).toBe("good-enough");
      expect(tierFor(r.routedModelId, task).tier).toBeLessThanOrEqual(3);
      expect(getModel(r.routedModelId).status).toBe("current");
      if (tierFor(r.routedModelId, task).tier === 3) expect(r.reason).toMatch(/30% of requests can go to .* in the basic group/);
    }
    expect(routed).toBeGreaterThan(0);
  });
  it("replaces a model below the chosen quality whenever one that meets it costs no more than today's bill", () => {
    // Front example as agentic work that must stay frontier: today $400, Sol with caching $240.40, Sonnet 5.6 with caching $242.50
    const sol = analyseLine(line({ task: "agentic", quality: "frontier", prefixShare: 0.7 }));
    expect([sol.currentCost, sol.recommendedModelId]).toEqual([400, "claude-sonnet-5-6"]);
    expect(sol.optimisedCost).toBeCloseTo(242.5, 0);
    expect(sol.reason).toMatch(/^GPT-6\.2 Sol is below the quality you chose for this task; Claude Sonnet 5\.6 is in the frontier group/);
    // 2,000,000 requests on Haiku 4.5: keeping it and caching would cost $34,800, Terra costs $33,400
    const haiku = analyseLine(line({ modelId: "claude-haiku-4-5", task: "code", quality: "frontier", requestsPerMonth: 2_000_000, inputTokens: 20_000, outputTokens: 2_000, prefixShare: 0.7 }));
    expect(haiku.recommendedModelId).toBe("gpt-6.1-terra");
    expect(haiku.optimisedCost).toBeCloseTo(33_400, -1);
  });
  it("names the discounts a dearer model needs, even when the saving that is left is small", () => {
    for (const m of MODELS) for (const task of TASKS) for (const quality of QUALITIES) for (const prefixShare of [0.5, 0.7, 0.9]) {
      const r = analyseLine(line({ modelId: m.id, task, quality, prefixShare, batchShare: 0.3 }));
      if (/once the changes below are on/.test(r.reason)) expect(r.reason).toMatch(/can be cached|batch pricing/);
    }
  });
  it("says so when the current model is below the chosen quality, and names one that meets it", () => {
    const r = analyseLine(line({ modelId: "gpt-4o-mini", task: "agentic", quality: "frontier" }));
    expect(r.reason).toMatch(/GPT-4o mini is below the quality you chose/);
    expect(r.reason).toContain(getModel(r.options[0]?.modelId ?? "").name);
    expect(r.reason).not.toMatch(/good fit/);
    expect(r.routedModelId).toBeNull();
  });
  it("takes the better model when two cost about the same, first by group, then by score", () => {
    // GPT-6 Luna and Claude Haiku 5.5 have the same prices. Haiku is one group higher.
    expect(analyseLine(line({ modelId: "claude-opus-5-6", quality: "cheapest" })).recommendedModelId).toBe("claude-haiku-5-5");
    // Same prices, both tier 2 for coding. FrontierCode: Haiku 34.9%, Luna 25.2%
    expect(analyseLine(line({ modelId: "claude-opus-5-6", task: "code" })).recommendedModelId).toBe("claude-haiku-5-5");
    // Same price, both frontier. Index: Helium 55, Hydrogen 50
    const r = analyseLine(line({ modelId: "claude-opus-5-6", quality: "frontier", prefixShare: 0 }));
    expect(r.options.slice(0, 2).map((o) => o.modelId)).toEqual(["gemini-helium", "gemini-4-hydrogen"]);
  });
  it("does not pay 5.6% more for a better score", () => {
    // Helium $270, Sonnet 5.6 (Index 59 against 55) $285
    const r = analyseLine(line({ modelId: "claude-opus-5-6", quality: "frontier", inputTokens: 2_000, outputTokens: 500, prefixShare: 0.5 }));
    expect(r.recommendedModelId).toBe("gemini-helium");
  });
  it("never pays more than 5% for that, never passes over a better model within 5%, and keeps a model only for a reason", () => {
    const limit = { frontier: 1, "good-enough": 2, cheapest: 3 } as const;
    for (const m of MODELS) for (const task of TASKS) for (const quality of QUALITIES) for (const prefixShare of [0, 0.8]) {
      const l = line({ modelId: m.id, task, quality, prefixShare });
      const r = analyseLine(l);
      const cost = (id: string): number => monthlyCost(getModel(id), l, { requests: l.requestsPerMonth, caching: true, batching: true });
      const cheapest = Math.min(...MODELS.filter((o) => o.status === "current" && tierFor(o.id, task).tier <= limit[quality]).map((o) => cost(o.id)));
      if (r.recommendedModelId === m.id) {
        // Too weak: kept only if everything better costs more than today. Good enough: kept only if a switch saves under 5% or $1.
        if (tierFor(m.id, task).tier > limit[quality]) expect(cheapest).toBeGreaterThan(r.currentCost);
        else expect(cheapest > r.currentCost || cost(m.id) - cheapest < Math.max(1, cost(m.id) * 0.05)).toBe(true);
        continue;
      }
      expect(r.options[0]?.modelId).toBe(r.recommendedModelId);
      expect(cost(r.recommendedModelId)).toBeLessThanOrEqual(cheapest * 1.05 + 1e-9);
      const mine = tierFor(r.recommendedModelId, task).tier;
      for (const o of MODELS) {
        const saves = cost(m.id) - cost(o.id);
        if (o.status === "current" && cost(o.id) <= cheapest * 1.05 && saves >= Math.max(1, cost(m.id) * 0.05)) expect(tierFor(o.id, task).tier).toBeGreaterThanOrEqual(mine);
      }
    }
  });
  it("offers no model whose published limit is shorter than the answers you need", () => {
    const l = line({ modelId: "claude-opus-5-6", quality: "cheapest", outputTokens: 60_000 });
    const names = (r: ReturnType<typeof analyseLine>): string[] => [...r.options.map((o) => o.modelId), r.recommendedModelId, r.routedModelId ?? ""];
    expect(names(analyseLine(l))).toContain("groq/gpt-oss-20b");
    expect(names(analyseLine({ ...l, outputTokens: 80_000 }))).not.toContain("groq/gpt-oss-20b");
    for (const m of MODELS) for (const task of TASKS) for (const quality of QUALITIES) {
      const r = analyseLine({ ...l, modelId: m.id, task, quality, outputTokens: 80_000 });
      for (const id of names(r)) if (id && id !== m.id) expect(getModel(id).maxOutput ?? Infinity).toBeGreaterThanOrEqual(80_000);
    }
  });
  it("puts both scores in the advice, so a drop in quality is visible", () => {
    const r = analyseLine(line({ modelId: "claude-opus-5-6" }));
    expect(r.reason).toMatch(/Claude Haiku 5\.5 is in the strong group for this task \(Intelligence Index 34, Claude Opus 5\.6: Intelligence Index 65\)/);
  });
  it("says when the recommended model reaches its group only at the highest effort setting", () => {
    const r = analyseLine(line({ modelId: "claude-opus-5-6" }));
    expect(r.recommendedModelId).toBe("claude-haiku-5-5");
    expect(r.reason).toMatch(/only at its highest effort setting/);
    // Index 54 and 48, 59 and 57, 24 and 16, with the lines at 50 and 30
    expect([tierFor("gpt-6.2-sol", "chat"), tierFor("gemini-4-neon", "chat"), tierFor("gpt-6-luna", "chat")].map((p) => p.lowerAtDefault)).toEqual([true, false, false]);
    // Classification has no line at 30, and code has its own benchmark
    expect([tierFor("claude-haiku-5-5", "classification"), tierFor("gpt-6.2-sol", "code")].map((p) => p.lowerAtDefault)).toEqual([false, false]);
    // A document score is capped by general ability, so that cap moves too
    expect(tierFor("claude-haiku-5-5", "rag").lowerAtDefault).toBe(true);
  });
  it("places Qwen 3.8 27B for coding by its public score, not as untested", () => {
    expect(tierFor("groq/qwen3.8-27b", "code")).toMatchObject({ tier: 3, judged: false });
  });
  it("never lets a document score lift a model above its general ability", () => {
    for (const m of MODELS) for (const task of ["rag", "summarisation"] as const) {
      expect(tierFor(m.id, task).tier).toBeGreaterThanOrEqual(tierFor(m.id, "chat").tier);
    }
  });
  it("needs frontier general ability, not one good benchmark, for frontier document work", () => {
    for (const m of MODELS) for (const task of ["rag", "summarisation"] as const) {
      if (tierFor(m.id, task).tier === 1) expect(tierFor(m.id, "chat").tier).toBe(1);
    }
  });
  it("invents no savings for a setup that is already efficient", () => {
    const report = analyse([line({ modelId: "claude-haiku-5-5", requestsPerMonth: 5_000, alreadyCaching: true })]);
    expect(report.monthlySavings).toBeLessThan(1);
  });
  it("calls a setup lean only when the saving is small in money and in share", () => {
    const small = analyse([line({ modelId: "claude-opus-5-6", requestsPerMonth: 2_000 })]);
    expect(small.monthlySavings).toBeLessThan(EFFICIENT_BELOW);
    expect(isLean(small)).toBe(false);
    expect(isLean(analyse([line({ modelId: "claude-haiku-5-5", requestsPerMonth: 5_000, alreadyCaching: true })]))).toBe(true);
  });
  it("keeps the 20% commitment out of the headline", () => {
    const r = analyse([line()]);
    expect(r.monthlySavings).toBeCloseTo(r.currentMonthly - r.optimisedMonthly, 9);
    expect(r.commitmentExtra).toBeCloseTo(r.optimisedMonthly * 0.2, 9);
    expect(r.commitmentInstead).toBeCloseTo(r.currentMonthly * 0.2, 9);
  });
});

describe("commitment offer", () => {
  // Today's bill is $20,000 a month and our advice brings it to $7,500, so both are large enough for the offer.
  const steady = line({ modelId: "claude-opus-5-6", quality: "frontier", requestsPerMonth: 1_000_000, prefixShare: 0, alreadyCaching: true });
  const offer = (...lines: WorkloadLine[]) => commitmentOffer(analyse(lines));

  it("offers 20% off a large, steady bill", () => {
    const r = analyse([steady]);
    expect(commitmentOffer(r).instead).toBeCloseTo(r.currentMonthly * 0.2, 6);
  });
  it("offers nothing on a small bill", () => {
    const perRequest = analyse([steady]).currentMonthly / steady.requestsPerMonth;
    const atLimit = Math.ceil(COMMITMENT_MIN_USD / perRequest);
    expect(offer({ ...steady, requestsPerMonth: atLimit + 1 }).instead).not.toBeNull();
    expect(offer({ ...steady, requestsPerMonth: atLimit - 1 })).toEqual({ instead: null, extra: null });
  });
  it("offers nothing when more than a fifth of the bill is work that can wait", () => {
    expect(offer({ ...steady, batchShare: 0.19 }).instead).not.toBeNull();
    expect(offer({ ...steady, batchShare: 0.21 })).toEqual({ instead: null, extra: null });
  });
  it("offers nothing when a large bill comes from a few heavy requests", () => {
    const heavy = { ...steady, inputTokens: 100_000, outputTokens: 50_000 };
    const rare = analyse([{ ...heavy, requestsPerMonth: STEADY_FROM - 1 }]);
    expect(rare.currentMonthly).toBeGreaterThan(COMMITMENT_MIN_USD);
    expect(commitmentOffer(rare)).toEqual({ instead: null, extra: null });
    expect(offer({ ...heavy, requestsPerMonth: STEADY_FROM }).instead).not.toBeNull();
  });
  it("weighs workloads by their cost, so a small uneven one does not block a large steady one", () => {
    expect(offer(steady, { ...steady, id: "b", requestsPerMonth: 1_000, batchShare: 1 }).instead).not.toBeNull();
    expect(offer(steady, { ...steady, id: "b", batchShare: 1 }).instead).toBeNull();
  });
  it("offers nothing on what is left when our own advice makes the bill small", () => {
    const r = analyse([line({ modelId: "claude-opus-5-6", quality: "cheapest", requestsPerMonth: 300_000 })]);
    expect(r.optimisedMonthly).toBeLessThan(COMMITMENT_MIN_USD);
    expect(commitmentOffer(r).instead).not.toBeNull();
    expect(commitmentOffer(r).extra).toBeNull();
  });
});

describe("price data", () => {
  it("covers seven providers, each with an https source and a check date", () => {
    expect(new Set(MODELS.map((m) => m.provider)).size).toBe(7);
    for (const m of MODELS) {
      expect(m.source).toMatch(/^https:\/\//);
      expect(m.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (m.cache) expect(m.cache.read).toBeLessThan(m.input);
    }
  });
  it("prices DeepSeek over a whole week, because we assume even traffic and only 35 of 168 hours cost the peak price", () => {
    // Peak: 100,000 x (3,000 x $1.32 + 400 x $3.96) / 1M = $554.40. Average: x (35 + 133 / 2) / 168 = $334.95
    expect(analyseLine(line({ modelId: "deepseek-v4-pro", requestsPerMonth: 100_000, prefixShare: 0 })).currentCost).toBeCloseTo(334.95, 2);
  });
  it("tells releases with different prices apart by name", () => {
    // Together sells plain V4.1 Flash for $0.30 and the 1214 release, the one the scores belong to, for $0.24
    expect(getModel("together/deepseek-v4.1-flash")).toMatchObject({ name: "DeepSeek V4.1 Flash 1214 (open weights)", input: 0.24 });
    expect(getModel("gemini-helium")).toMatchObject({ input: 1.5, output: 7.5, cache: { read: 0.075 } });
    expect(tierFor("gemini-helium", "chat")).toMatchObject({ tier: 1, lowerAtDefault: false });
  });
});

describe("rules date", () => {
  it("changes whenever a price or a result changes, because stored reports are compared with it", () => {
    const results = MODELS.flatMap((m) => TASKS.flatMap((task) => QUALITIES.map((quality) => {
      const r = analyseLine(line({ modelId: m.id, task, quality, prefixShare: 0.6, batchShare: 0.3 }));
      return [m.id, r.currentCost.toFixed(2), r.optimisedCost.toFixed(2), r.recommendedModelId, r.routedModelId];
    })));
    const print = createHash("sha256").update(JSON.stringify(results)).digest("hex").slice(0, 12);
    // Red? Set RULES in src/engine/cost.ts to today's date, then put both new values here.
    expect([RULES, print]).toEqual(["2026-12-24", "95cb234abf52"]);
  });
});
