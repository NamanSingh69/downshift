import { z } from "zod";
import { isModelId } from "../engine/models";
import { QUALITIES, TASKS, type WorkloadLine } from "../engine/types";

// Zod otherwise tests whether it may build code from strings, which our security policy blocks.
z.config({ jitless: true });

export const MAX_LINES = 8;
/** Longer prompts move some models onto a surcharge we do not model. */
export const MAX_TOKENS = 100_000;
export const MAX_REQUESTS = 1_000_000_000;

const share = z.number().min(0).max(1);

export const lineSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(60),
  modelId: z.string().refine(isModelId, "Unknown model"),
  requestsPerMonth: z.number().int().min(1).max(MAX_REQUESTS),
  inputTokens: z.number().int().min(1).max(MAX_TOKENS),
  outputTokens: z.number().int().min(0).max(MAX_TOKENS),
  task: z.enum(TASKS),
  quality: z.enum(QUALITIES),
  prefixShare: share,
  batchShare: share,
  alreadyCaching: z.boolean(),
  alreadyBatching: z.boolean(),
}) satisfies z.ZodType<WorkloadLine>;

export const workloadSchema = z.array(lineSchema).min(1).max(MAX_LINES);

/** Fields the AI intake may have guessed. The form marks them until the user edits them. */
export const INFERABLE = ["modelId", "requestsPerMonth", "inputTokens", "outputTokens", "task", "quality", "prefixShare", "batchShare"] as const;
export type Inferable = (typeof INFERABLE)[number];

export const draftSchema = lineSchema.extend({ inferred: z.array(z.enum(INFERABLE)).optional() });
export type DraftLine = z.infer<typeof draftSchema>;
