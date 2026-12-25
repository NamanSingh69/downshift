import type { Model } from "./types";

const checked = "2026-12-26";
const OPENAI = "https://developers.openai.com/api/docs/pricing";
const ANTHROPIC = "https://platform.claude.com/docs/en/about-claude/pricing";
const GOOGLE = "https://ai.google.dev/gemini-api/docs/pricing";
const MISTRAL = "https://docs.mistral.ai/inference/pricing";
const DEEPSEEK = "https://api-docs.deepseek.com/quick_start/pricing";
const GROQ = "https://console.groq.com/docs/models";
const TOGETHER = "https://docs.together.ai/docs/serverless-models";

/** Where a provider does not publish how long a cache lives, assume a short 5 minutes. */
const TTL_UNKNOWN = 5;
/** Where a provider does not publish the shortest prefix it caches, assume 1,024 tokens. */
const MIN_UNKNOWN = 1024;

const half = { discount: 0.5, onCached: 0.5 };
const halfNoStack = { discount: 0.5, onCached: null };

/** GPT-6. By default the whole prompt up to the newest message is cached, so a fixed start with a changing end does not match. Hence not automatic. */
const openai = (id: string, name: string, size: Model["size"], input: number, output: number, read: number, write: number): Model => ({
  id, name, provider: "OpenAI", size, status: "current", input, output,
  cache: { read, write, minTokens: 1024, ttlMinutes: 30, automatic: false }, batch: half, source: OPENAI, checked,
});
const claude = (id: string, name: string, size: Model["size"], input: number, output: number, read: number, write: number): Model => ({
  id, name, provider: "Anthropic", size, status: "current", input, output,
  cache: { read, write, minTokens: 512, ttlMinutes: 5, automatic: false }, batch: half, source: ANTHROPIC, checked,
});
const gemini4 = (id: string, name: string, size: Model["size"], input: number, output: number, read: number): Model => ({
  id, name, provider: "Google", size, status: "current", input, output,
  cache: { read, write: input * 1.25, minTokens: 4096, ttlMinutes: TTL_UNKNOWN, automatic: true }, batch: half, source: GOOGLE, checked,
  note: "Cache writes are priced at 1.25x input, which Google starts charging on 12 January 2027.",
});

/** DeepSeek charges the peak price in 35 of the 168 hours of a week and half of it in the rest. We assume even traffic, so we use the average. */
const PEAK_AVERAGE = (35 + (168 - 35) / 2) / 168;
const deepseek = (id: string, name: string, size: Model["size"], input: number, output: number, read: number, note = ""): Model => {
  const average = (peak: number): number => Number((peak * PEAK_AVERAGE).toFixed(6));
  return {
    id, name, provider: "DeepSeek", size, status: "current", input: average(input), output: average(output),
    cache: { read: average(read), write: average(input), minTokens: MIN_UNKNOWN, ttlMinutes: 120, automatic: true }, batch: null, source: DEEPSEEK, checked,
    note: `Average price for requests spread evenly over the week. Peak hours (01:00 to 04:00 and 06:00 to 10:00 UTC, Monday to Friday except Chinese public holidays) cost $${input} / $${output} per million tokens, all other hours half.${note}`,
  };
};

export const MODELS: readonly Model[] = [
  openai("gpt-6.3-astra", "GPT-6.3 Astra", "flagship", 8, 40, 0.4, 10),
  openai("gpt-6.2-sol", "GPT-6.2 Sol", "mid", 2, 10, 0.1, 2.5),
  openai("gpt-6.1-terra", "GPT-6.1 Terra", "mid", 1, 5, 0.05, 1.25),
  openai("gpt-6-luna", "GPT-6 Luna", "small", 0.1, 0.5, 0.01, 0.125),
  { id: "gpt-5.4", name: "GPT-5.4", provider: "OpenAI", size: "mid", status: "legacy", input: 2.5, output: 15,
    cache: { read: 0.25, write: 2.5, minTokens: MIN_UNKNOWN, ttlMinutes: 30, automatic: true }, batch: half, source: OPENAI, checked },
  { id: "gpt-4o-mini", name: "GPT-4o mini", provider: "OpenAI", size: "small", status: "legacy", input: 0.15, output: 0.6,
    cache: { read: 0.075, write: 0.15, minTokens: MIN_UNKNOWN, ttlMinutes: TTL_UNKNOWN, automatic: true }, batch: halfNoStack, source: OPENAI, checked,
    note: "OpenAI shuts this model down on 14 January 2027 and names GPT-6 Luna as the replacement." },

  claude("claude-fable-5-2", "Claude Fable 5.2", "flagship", 8, 40, 0.2, 10),
  claude("claude-opus-5-6", "Claude Opus 5.6", "flagship", 4, 20, 0.2, 5),
  claude("claude-sonnet-5-6", "Claude Sonnet 5.6", "mid", 2, 10, 0.1, 2.5),
  claude("claude-haiku-5-5", "Claude Haiku 5.5", "small", 0.1, 0.5, 0.01, 0.125),
  { id: "claude-haiku-4-5", name: "Claude Haiku 4.5", provider: "Anthropic", size: "small", status: "legacy", input: 1, output: 5,
    cache: { read: 0.1, write: 1.25, minTokens: 4096, ttlMinutes: 5, automatic: false }, batch: half, source: ANTHROPIC, checked },

  gemini4("gemini-4-carbon", "Gemini 4 Carbon", "flagship", 4, 20, 0.2),
  gemini4("gemini-4-neon", "Gemini 4 Neon", "flagship", 3, 15, 0.15),
  gemini4("gemini-helium", "Gemini Helium", "mid", 1.5, 7.5, 0.075),
  gemini4("gemini-4-hydrogen", "Gemini 4 Hydrogen", "mid", 1.5, 7.5, 0.075),
  { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", provider: "Google", size: "mid", status: "current", input: 1.5, output: 7.5, maxOutput: 65_536,
    cache: { read: 0.15, write: 1.5, minTokens: 4096, ttlMinutes: TTL_UNKNOWN, automatic: true }, batch: half, source: GOOGLE, checked,
    priceFrom: "1 January 2027", note: "Uses the price that starts on 1 January 2027. Until then it is half of this." },
  { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite", provider: "Google", size: "small", status: "current", input: 0.3, output: 2.5, maxOutput: 65_536,
    cache: { read: 0.03, write: 0.3, minTokens: 4096, ttlMinutes: TTL_UNKNOWN, automatic: true }, batch: half, source: GOOGLE, checked },
  { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash-Lite", provider: "Google", size: "small", status: "legacy", input: 0.1, output: 0.4,
    cache: { read: 0.01, write: 0.1, minTokens: 2048, ttlMinutes: TTL_UNKNOWN, automatic: true }, batch: { discount: 0.5, onCached: 0 }, source: GOOGLE, checked },

  { id: "mistral-large-4-0", name: "Mistral Large 4", provider: "Mistral", size: "flagship", status: "current", input: 0.7, output: 2.1,
    cache: { read: 0.07, write: 0.7, minTokens: 64, ttlMinutes: TTL_UNKNOWN, automatic: false }, batch: half, source: MISTRAL, checked },
  { id: "mistral-5-flash", name: "Mistral 5 Flash", provider: "Mistral", size: "mid", status: "preview", input: 0.21, output: 0.6,
    cache: { read: 0.025, write: 0.21, minTokens: 64, ttlMinutes: TTL_UNKNOWN, automatic: false }, batch: half, source: MISTRAL, checked },
  { id: "mistral-5-nano", name: "Mistral 5 Nano", provider: "Mistral", size: "small", status: "preview", input: 0.105, output: 0.3,
    cache: { read: 0.0125, write: 0.105, minTokens: 64, ttlMinutes: TTL_UNKNOWN, automatic: false }, batch: half, source: MISTRAL, checked },

  deepseek("deepseek-v4-pro", "DeepSeek V4 Pro", "flagship", 1.32, 3.96, 0.044),
  deepseek("deepseek-flash", "DeepSeek V4.1 Flash", "small", 0.3, 1.2, 0.006, " DeepSeek offers two text models, so this is both its mid and its small one."),

  { id: "groq/gpt-oss-120b", name: "GPT-OSS 120B (open weights)", provider: "Groq", size: "flagship", status: "current", input: 0.33, output: 0.71, maxOutput: 65_536,
    cache: { read: 0.17, write: 0.33, minTokens: MIN_UNKNOWN, ttlMinutes: 120, automatic: true }, batch: halfNoStack, source: GROQ, checked },
  { id: "groq/qwen3.8-27b", name: "Qwen 3.8 27B (open weights)", provider: "Groq", size: "mid", status: "preview", input: 0.8, output: 4,
    cache: null, batch: null, source: GROQ, checked },
  { id: "groq/gpt-oss-20b", name: "GPT-OSS 20B (open weights)", provider: "Groq", size: "small", status: "current", input: 0.17, output: 0.36, maxOutput: 65_536,
    cache: { read: 0.09, write: 0.17, minTokens: MIN_UNKNOWN, ttlMinutes: 120, automatic: true }, batch: halfNoStack, source: GROQ, checked },

  { id: "together/glm-5.3", name: "GLM-5.3 (open weights)", provider: "Together AI", size: "flagship", status: "current", input: 1.26, output: 3.96,
    cache: { read: 0.234, write: 1.26, minTokens: MIN_UNKNOWN, ttlMinutes: 60, automatic: true }, batch: null, source: TOGETHER, checked },
  { id: "together/deepseek-v4.1-flash", name: "DeepSeek V4.1 Flash 1214 (open weights)", provider: "Together AI", size: "mid", status: "current",
    input: 0.24, output: 0.96, cache: { read: 0.0048, write: 0.24, minTokens: MIN_UNKNOWN, ttlMinutes: 60, automatic: true }, batch: null, source: TOGETHER, checked },
  { id: "together/qwen3.5-9b", name: "Qwen 3.5 9B (open weights)", provider: "Together AI", size: "small", status: "current", input: 0.17, output: 0.25,
    cache: null, batch: null, source: TOGETHER, checked },
];

const byId = new Map(MODELS.map((m) => [m.id, m]));

export const isModelId = (id: string): boolean => byId.has(id);

export function getModel(id: string): Model {
  const m = byId.get(id);
  if (!m) throw new Error(`Unknown model: ${id}`);
  return m;
}
