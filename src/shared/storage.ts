import { z } from "zod";
import { MAX_LINES, draftSchema, type DraftLine } from "./schema";

const KEY = "downshift:workload:v1";
/** A name can be empty for a moment while someone retypes it. That must not cost them the other workloads. */
const savedSchema = z.array(draftSchema.extend({ label: z.string().max(60) })).min(1).max(MAX_LINES);

export const exampleLines = (): DraftLine[] => [
  { id: "example-1", label: "Support assistant", modelId: "gpt-6.2-sol", requestsPerMonth: 40_000, inputTokens: 3_000, outputTokens: 400,
    task: "chat", quality: "good-enough", prefixShare: 0.7, batchShare: 0, alreadyCaching: false, alreadyBatching: false },
];

/** `store` is a function because browsers that block site data throw as soon as localStorage is read.
 * Saved work comes from outside this version of the app, so it is validated like any other input. */
export function loadLines(store: () => Pick<Storage, "getItem">): DraftLine[] {
  try {
    const parsed = savedSchema.safeParse(JSON.parse(store().getItem(KEY) ?? "null"));
    if (parsed.success) return parsed.data.map((l, i) => ({ ...l, label: l.label.trim() || `Workload ${i + 1}` }));
  } catch { /* unreadable or blocked storage: start from the example */ }
  return exampleLines();
}

export function saveLines(store: () => Pick<Storage, "setItem">, lines: DraftLine[]): void {
  try { store().setItem(KEY, JSON.stringify(lines)); } catch { /* private mode or full storage: the form still works */ }
}
