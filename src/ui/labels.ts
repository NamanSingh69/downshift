import type { Inferable, Lever, Quality, Task, Tier } from "../engine/types";

export const TASK_LABEL: Record<Task, string> = {
  chat: "Chat", classification: "Classification or extraction", summarisation: "Summarisation",
  code: "Code generation", rag: "Questions over documents (RAG)", agentic: "Agentic, many steps",
};
/** Fields we may guess, as they read in a sentence. */
export const FIELD_LABEL: Record<Inferable, string> = {
  modelId: "model", requestsPerMonth: "requests per month", inputTokens: "input tokens", outputTokens: "output tokens",
  task: "task", quality: "quality", prefixShare: "input that repeats", batchShare: "requests that can wait",
};
export const QUALITY_LABEL: Record<Quality, string> = {
  frontier: "Must stay frontier", "good-enough": "Good enough is fine", cheapest: "Cheapest that works",
};
export const LEVER_LABEL: Record<Lever, string> = {
  downgrade: "Cheaper model", routing: "Routing easy requests", caching: "Prompt caching", batch: "Batch pricing",
};
export const TIER_LABEL: Record<Tier, string> = { 1: "Frontier", 2: "Strong", 3: "Basic", 4: "Not suitable" };

const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

/** Cents matter for small bills and are noise on large ones. */
export const usd = (n: number): string => (Math.abs(n) < 100 ? cents : whole).format(Math.abs(n) < 0.005 ? 0 : n);
export function percent(part: number, of: number): string {
  const p = of > 0 ? (part / of) * 100 : 0;
  if (p > 0 && p < 1) return "<1%";
  if (p > 99 && p < 100) return ">99%";
  return `${Math.round(p)}%`;
}
