import { describe, expect, it } from "vitest";
import { workloadSchema } from "../src/shared/schema";
import { exampleLines, loadLines, saveLines } from "../src/shared/storage";

const memory = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
};

describe("saved form", () => {
  it("survives a reload", () => {
    const s = memory();
    const lines = exampleLines().map((l) => ({ ...l, requestsPerMonth: 123 }));
    saveLines(s, lines);
    expect(loadLines(s)).toEqual(lines);
  });
  it("falls back to the example when saved data is broken or names a model we dropped", () => {
    const s = memory();
    saveLines(s, exampleLines().map((l) => ({ ...l, modelId: "retired-model" })));
    expect(loadLines(s)).toEqual(exampleLines());
    expect(loadLines({ getItem: () => "{not json" })).toEqual(exampleLines());
  });
  it("rejects shares above 100% and token counts outside the priced range", () => {
    const [l] = exampleLines();
    expect(workloadSchema.safeParse([{ ...l, prefixShare: 1.2 }]).success).toBe(false);
    expect(workloadSchema.safeParse([{ ...l, inputTokens: 200_000 }]).success).toBe(false);
  });
});
