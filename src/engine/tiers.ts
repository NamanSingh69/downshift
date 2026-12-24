import type { Task, Tier } from "./types";

/**
 * Public scores read on 2026-12-22, the Intelligence Index again on 2026-12-24. Sources and the reasoning are in MODEL_TIERS.md.
 * ii: Artificial Analysis Intelligence Index v5.1.1 at the highest effort setting, low: the same at the default one
 * (read 2026-12-24, only where we found it). fc: FrontierCode-AA 2.0 (%). auto: AutomationBench-AA v1.5 (%).
 * lcr: AA-LCR v1.1 long-context reasoning (%). halluc: Vectara summary hallucination rate (%, lower is better).
 */
interface Scores { ii?: number; low?: number; fc?: number; auto?: number; lcr?: number; halluc?: number }

const DEEPSEEK_FLASH: Scores = { ii: 40, low: 37, fc: 28.4, auto: 75.8, halluc: 4.2 };

export const SCORES: Record<string, Scores> = {
  "gpt-6.3-astra": { ii: 61, low: 54, fc: 48.4, auto: 82.4 },
  "gpt-6.2-sol": { ii: 54, low: 48, fc: 44.4, auto: 68.9 },
  "gpt-6.1-terra": { ii: 47, low: 34, fc: 42.1, auto: 64.0, lcr: 82.7 },
  "gpt-6-luna": { ii: 24, low: 16, fc: 25.2, auto: 45.9, lcr: 83.3 },
  "gpt-5.4": { lcr: 82.0, halluc: 7.0 },
  "gpt-4o-mini": {},
  "claude-fable-5-2": { ii: 62, low: 58, fc: 48.8, auto: 81.3, lcr: 83.3 },
  "claude-opus-5-6": { ii: 65, low: 59, fc: 50.9, auto: 91.8 },
  "claude-sonnet-5-6": { ii: 59, low: 49, fc: 48.9, auto: 83.4 },
  "claude-haiku-5-5": { ii: 34, low: 22, fc: 34.9, auto: 45.9, lcr: 82.7 },
  "claude-haiku-4-5": { fc: 0.4, lcr: 74.3, halluc: 9.8 },
  "gemini-4-carbon": { ii: 55, low: 53, fc: 40.6, auto: 77.5 },
  "gemini-4-neon": { ii: 59, low: 57, fc: 44.4, auto: 89.3 },
  "gemini-helium": { ii: 55, low: 50, fc: 40.2, auto: 85.2 },
  "gemini-4-hydrogen": { ii: 51, low: 47, fc: 39.0, auto: 85.4 },
  "gemini-3.8-flash": { fc: 18.7, lcr: 81.3 },
  "gemini-3.5-flash-lite": { fc: 6.0, auto: 34.1, lcr: 76.0 },
  "gemini-2.5-flash-lite": { lcr: 55.7, halluc: 3.3 },
  "mistral-large-4-0": { ii: 24, fc: 15.0, auto: 58.8 },
  "mistral-5-flash": { ii: 37, fc: 24.9, auto: 79.3 },
  "mistral-5-nano": { ii: 34, fc: 28.2, auto: 75.2 },
  "deepseek-v4-pro": { fc: 17.1, auto: 52.7, lcr: 80.3, halluc: 8.6 },
  "deepseek-flash": DEEPSEEK_FLASH,
  "groq/gpt-oss-120b": { fc: 0, auto: 0, lcr: 52.0, halluc: 14.2 },
  "groq/qwen3.8-27b": { fc: 14.9, lcr: 82.0 },
  "groq/gpt-oss-20b": { lcr: 34.7 },
  "together/glm-5.3": { fc: 21.6, lcr: 79.7 },
  "together/deepseek-v4.1-flash": DEEPSEEK_FLASH,
  "together/qwen3.5-9b": { lcr: 70.0 },
};

/** Our own call where a model has no Intelligence Index score. Reasons are in MODEL_TIERS.md. */
const JUDGED_GENERAL: Record<string, Tier> = {
  "gpt-5.4": 2, "gemini-3.8-flash": 2, "deepseek-v4-pro": 2, "together/glm-5.3": 2,
  "gpt-4o-mini": 3, "claude-haiku-4-5": 3, "gemini-3.5-flash-lite": 3, "gemini-2.5-flash-lite": 3,
  "groq/gpt-oss-120b": 3, "groq/qwen3.8-27b": 3, "groq/gpt-oss-20b": 3, "together/qwen3.5-9b": 3,
};
/** Our own call for agentic work where AutomationBench has no score. */
const JUDGED_AGENTIC: Record<string, Tier> = { "gpt-5.4": 2, "gemini-3.8-flash": 2, "together/glm-5.3": 2 };
const JUDGED_CODE: Record<string, Tier> = { "gpt-5.4": 2 };

/** score: the public score behind the tier, higher is better. Two are comparable only when `by` is the same. */
export interface Score { by: "ii" | "fc" | "auto" | "lcr" | "halluc"; value: number }
/** lowerAtDefault: the model would fall into a weaker group at its default effort setting. */
export interface Placement { tier: Tier; basis: string; judged: boolean; lowerAtDefault: boolean; score: Score | null }

const band = (score: number, frontier: number, strong: number, floor = -1): Tier =>
  score >= frontier ? 1 : score >= strong ? 2 : score > floor ? 3 : 4;

const scored = (tier: Tier, basis: string, by: Score["by"], value: number): Placement => ({ tier, basis, judged: false, lowerAtDefault: false, score: { by, value } });
const judged = (tier: Tier, basis: string): Placement => ({ tier, basis, judged: true, lowerAtDefault: false, score: null });

function general(id: string, s: Scores): Placement {
  if (s.ii !== undefined) {
    const tier = band(s.ii, 50, 30);
    return { ...scored(tier, `Intelligence Index ${s.ii}`, "ii", s.ii), lowerAtDefault: s.low !== undefined && band(s.low, 50, 30) > tier };
  }
  return judged(JUDGED_GENERAL[id] ?? 3, "No Intelligence Index score, placed by our judgement");
}

/** One good document score never lifts a model above its general ability. */
const capped = (own: Placement, g: Placement): Placement =>
  ({ ...own, tier: Math.max(own.tier, g.tier) as Tier, lowerAtDefault: g.lowerAtDefault && own.tier <= g.tier });

/** Shown beside a recommended model, because we rank by the score at its highest effort but price the tokens you typed. */
export function effortNote(id: string, task: Task): string | null {
  const { ii, low } = SCORES[id] ?? {};
  const place = tierFor(id, task);
  // The advice itself already says it for a model that would fall into a weaker group.
  if (low === undefined || place.lowerAtDefault) return null;
  const tokens = "High effort also writes more output tokens, and those are not in the price above.";
  if (place.score?.by === "ii") return `We rank it by its Intelligence Index at the highest effort setting: ${ii}, against ${low} at the default. ${tokens}`;
  return `For this task we rank it by ${place.basis}. We have no such score for the default effort setting, where its general Intelligence Index is ${low} instead of ${ii}. ${tokens}`;
}

export function isBetter(a: string, b: string, task: Task): boolean {
  const x = tierFor(a, task), y = tierFor(b, task);
  if (x.tier !== y.tier) return x.tier < y.tier;
  return x.score !== null && x.score.by === y.score?.by && x.score.value > y.score.value;
}

export function tierFor(id: string, task: Task): Placement {
  const s = SCORES[id];
  if (!s) throw new Error(`No tier data for ${id}`);
  switch (task) {
    case "chat":
      return general(id, s);
    case "classification": {
      // Labelling and field extraction need less than open conversation, so everything below frontier counts as strong.
      const g = general(id, s);
      return g.tier === 1 ? g : { ...g, tier: 2, lowerAtDefault: false };
    }
    case "code":
      if (s.fc !== undefined) return scored(band(s.fc, 38, 20, 5), `FrontierCode-AA ${s.fc}%`, "fc", s.fc);
      return judged(JUDGED_CODE[id] ?? 4, "No FrontierCode-AA score, placed by our judgement");
    case "agentic":
      if (s.auto !== undefined) return scored(band(s.auto, 80, 45, 5), `AutomationBench-AA ${s.auto}%`, "auto", s.auto);
      return judged(JUDGED_AGENTIC[id] ?? 4, "No AutomationBench-AA score, placed by our judgement");
    case "summarisation":
      if (s.halluc !== undefined) {
        const faithful: Tier = s.halluc <= 5 ? 1 : s.halluc <= 10 ? 2 : 3;
        return capped(scored(faithful, `Vectara hallucination rate ${s.halluc}%`, "halluc", -s.halluc), general(id, s));
      }
      return general(id, s);
    case "rag":
      if (s.lcr !== undefined) return capped(scored(band(s.lcr, 80, 70), `AA-LCR ${s.lcr}%`, "lcr", s.lcr), general(id, s));
      return general(id, s);
  }
}
