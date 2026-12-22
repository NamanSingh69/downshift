import type { WorkloadLine } from "../engine/types";
import { workloadSchema } from "./schema";

const KEY = "downshift:workload:v1";

export const exampleLines = (): WorkloadLine[] => [
  { id: "example-1", label: "Support assistant", modelId: "gpt-6.2-sol", requestsPerMonth: 40_000, inputTokens: 3_000, outputTokens: 400,
    task: "chat", quality: "good-enough", prefixShare: 0.7, batchShare: 0, alreadyCaching: false, alreadyBatching: false },
];

/** Saved work comes from outside this version of the app, so it is validated like any other input. */
export function loadLines(store: Pick<Storage, "getItem">): WorkloadLine[] {
  try {
    const parsed = workloadSchema.safeParse(JSON.parse(store.getItem(KEY) ?? "null"));
    if (parsed.success) return parsed.data;
  } catch { /* unreadable or blocked storage: start from the example */ }
  return exampleLines();
}

export function saveLines(store: Pick<Storage, "setItem">, lines: WorkloadLine[]): void {
  try { store.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode or full storage: the form still works */ }
}
