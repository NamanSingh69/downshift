export const TASKS = ["chat", "classification", "summarisation", "code", "rag", "agentic"] as const;
export type Task = (typeof TASKS)[number];

export const QUALITIES = ["frontier", "good-enough", "cheapest"] as const;
export type Quality = (typeof QUALITIES)[number];

/** 1 = frontier, 2 = strong, 3 = basic, 4 = not suitable for this task. */
export type Tier = 1 | 2 | 3 | 4;

/** All prices are USD per 1M tokens, copied from the page in `source` on `checked`. DeepSeek is the exception: the average of its peak and off-peak price. */
export interface Model {
  id: string;
  name: string;
  provider: string;
  size: "flagship" | "mid" | "small";
  status: "current" | "legacy" | "preview";
  input: number;
  output: number;
  /** Longest answer in tokens. Set only where the provider publishes less than the 100,000 the form accepts. */
  maxOutput?: number;
  /** automatic: the provider reuses a repeated start of the prompt without being asked, so today's bill already has it. */
  cache: { read: number; write: number; minTokens: number; ttlMinutes: number; automatic: boolean } | null;
  /** onCached is the discount on cached tokens inside a batch, null where the provider does not combine the two or does not say. */
  batch: { discount: number; onCached: number | null } | null;
  source: string;
  checked: string;
  /** Set when the price above is published but not yet charged. */
  priceFrom?: string;
  note?: string;
}

/** Fields the AI intake may have guessed. The form marks them until the user edits them. */
export const INFERABLE = ["modelId", "requestsPerMonth", "inputTokens", "outputTokens", "task", "quality", "prefixShare", "batchShare"] as const;
export type Inferable = (typeof INFERABLE)[number];

export interface WorkloadLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number;
  inputTokens: number;
  outputTokens: number;
  task: Task;
  quality: Quality;
  /** Share (0 to 1) of input tokens that is the same in every request. */
  prefixShare: number;
  /** Share (0 to 1) of requests that can wait up to 24 hours. */
  batchShare: number;
  alreadyCaching: boolean;
  alreadyBatching: boolean;
  /** Fields we guessed and the visitor has not changed. It has no effect on any price. */
  inferred?: Inferable[] | undefined;
}

export const LEVERS = ["downgrade", "routing", "caching", "batch"] as const;
export type Lever = (typeof LEVERS)[number];

export interface Option {
  modelId: string;
  tier: Tier;
  monthlyCost: number;
}

export interface LineResult {
  line: WorkloadLine;
  currentCost: number;
  optimisedCost: number;
  /** Always adds up to currentCost - optimisedCost. */
  savings: Record<Lever, number>;
  recommendedModelId: string;
  routedModelId: string | null;
  options: Option[];
  reason: string;
}

export interface Report {
  lines: LineResult[];
  currentMonthly: number;
  optimisedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  savings: Record<Lever, number>;
  /** Extra saving from a 20% commitment on what is left. Never part of the headline. */
  commitmentExtra: number;
  /** What the same commitment saves someone who changes nothing. An alternative to the headline, not an addition. */
  commitmentInstead: number;
  /** Which version of the prices and rules made it. Reports stored before 24 December 2026 have none. */
  rules?: string;
}
/** As the server returns it. The time is in milliseconds. */
export type StoredReport = Report & { createdAt: number };
