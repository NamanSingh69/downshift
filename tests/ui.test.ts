import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { analyse } from "../src/engine/cost";
import type { WorkloadLine } from "../src/engine/types";
import { exampleLines } from "../src/shared/storage";
import { Results } from "../src/ui/Results";

const page = (over: Partial<WorkloadLine>): string =>
  renderToStaticMarkup(createElement(Results, { report: analyse(exampleLines().map((l) => ({ ...l, ...over }))) }));
/** Bill of $794 that caching and batch bring to about $630, on a model that is not frontier. */
const weak: Partial<WorkloadLine> = { modelId: "gpt-4o-mini", task: "code", quality: "frontier", requestsPerMonth: 219_030, inputTokens: 363, outputTokens: 5_950, prefixShare: 0.98, batchShare: 0.41 };

describe("results page", () => {
  it("leads with the quality problem, not with a saving, when the model we keep is too weak", () => {
    const html = page(weak);
    expect(html).toMatch(/Your model does not meet the quality you chose/);
    expect(html).not.toMatch(/could save/);
    expect(page({})).toMatch(/You could save \$[\d,]+ a year/);
  });
  it("warns that GPT-4o mini is about to be shut down", () => {
    expect(page(weak)).toMatch(/14 January 2027/);
  });
});
