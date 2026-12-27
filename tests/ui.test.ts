import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RULES, analyse } from "../src/engine/cost";
import type { WorkloadLine } from "../src/engine/types";
import { exampleLines } from "../src/shared/storage";
import type { DraftLine } from "../src/shared/schema";
import { LineForm } from "../src/ui/LineForm";
import { postText } from "../src/ui/post";
import { Results } from "../src/ui/Results";
import { Save } from "../src/ui/Save";
import { SharedPage } from "../src/ui/SharedReport";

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
  it("talks about quality, not about a lean setup, when a better model costs about the same as a weak one", () => {
    // Today $40 on Sol, $30 on Gemini Helium, which meets the quality
    const swap: Partial<WorkloadLine> = { task: "agentic", quality: "frontier", requestsPerMonth: 4_000, alreadyCaching: true, prefixShare: 0 };
    const html = page(swap);
    expect(analyse(exampleLines().map((l) => ({ ...l, ...swap }))).lines[0]?.recommendedModelId).not.toBe("gpt-6.2-sol");
    expect(html).toMatch(/You can get the quality you chose at no extra cost/);
    expect(html).not.toMatch(/lean|suggest changing nothing/);
  });
  it("shows the score at default effort next to the one we rank by", () => {
    const html = page({ modelId: "claude-opus-5-6" });
    expect(html).toMatch(/only at its highest effort setting \(at the default its Intelligence Index is 22\)/);
    // Said once. The hint is for models that stay in their group
    expect(html.match(/highest effort setting/g)).toHaveLength(2); // the second one is in the list of assumptions
    expect(page({ modelId: "claude-opus-5-6", quality: "frontier", prefixShare: 0 })).toMatch(/Gemini Helium: We rank it by its Intelligence Index .*: 55, against 50 at the default/);
  });
  it("names the benchmark it really ranks by", () => {
    const code = page({ modelId: "claude-opus-5-6", task: "code" });
    expect(code).toMatch(/Claude Haiku 5\.5: For this task we rank it by FrontierCode-AA 34\.9%/);
    expect(page({ modelId: "claude-opus-5-6", task: "agentic" })).toMatch(/For this task we rank it by AutomationBench-AA/);
    expect(code).not.toMatch(/We rank it by its Intelligence Index/);
  });
  it("does not call a price that starts in January what you pay now", () => {
    expect(page({ modelId: "gemini-3.8-flash" })).toMatch(/You pay from 1 January 2027/);
    expect(page({})).toMatch(/You pay now/);
  });
  it("warns that GPT-4o mini is about to be shut down", () => {
    expect(page(weak)).toMatch(/14 January 2027/);
  });
});

describe("Meterline on a large saving", () => {
  const save = (over: Partial<DraftLine>): string => {
    const lines = exampleLines().map((l) => ({ ...l, ...over }));
    return renderToStaticMarkup(createElement(Save, { report: analyse(lines), lines }));
  };
  it("offers the gateway, not the discount, when the saving is over $1,000 but the bill is mostly work that can wait", () => {
    const html = save({ requestsPerMonth: 400_000, batchShare: 0.9 });
    expect(html).toMatch(/Talk to Meterline/);
    expect(html).toMatch(/sends each request to the cheapest model that can handle it/);
    expect(html).toMatch(/do not offer you its 20% discount/);
    expect(html).not.toMatch(/a month anyway/);
  });
  it("shows no such box below $1,000", () => {
    expect(save({ requestsPerMonth: 40_000, batchShare: 0.9 })).not.toMatch(/Talk to Meterline/);
  });
  it("shows only the discount box on a large, steady bill", () => {
    const html = save({ requestsPerMonth: 400_000, batchShare: 0 });
    expect(html.match(/Talk to Meterline/g)).toHaveLength(1);
    expect(html).toMatch(/a month anyway/);
  });
});

describe("numbers that are not the visitor's own", () => {
  const draft = (over: Partial<DraftLine>): DraftLine => ({ ...(exampleLines()[0] as DraftLine), ...over });
  const results = (lines: DraftLine[], voice: "you" | "they" = "you"): string => renderToStaticMarkup(createElement(Results, { report: analyse(lines), voice }));
  const own = draft({ id: "a", label: "Own", requestsPerMonth: 60_000 });
  const guessed = draft({ id: "b", label: "Bot", requestsPerMonth: 300_000, inferred: ["modelId", "requestsPerMonth"] });

  it("says beside the headline that the untouched example is not the visitor's bill", () => {
    expect(results([draft({})])).toMatch(/<\/h2><p class="basis">This is our built-in example, not your bill/);
    expect(results([draft({ id: "1", label: "Workload 1" })], "they")).toMatch(/<\/h1><p class="basis">This is our built-in example, not a real bill/);
    expect(results([own, draft({ label: "New workload" })])).toMatch(/New workload still has our example numbers/);
  });
  it("counts and names our guesses beside the headline, for the visitor and in a shared report", () => {
    const html = results([guessed, { ...guessed, id: "c" }]);
    expect(html).toMatch(/<p class="basis">This is a rough estimate\. 4 of the values behind it are our guesses: model, requests per month\./);
    expect(html).toMatch(/Correct the ones marked “our guess”/);
    expect(results([guessed], "they")).toMatch(/2 of the values behind it are our guesses/);
    expect(results([guessed], "they")).not.toMatch(/Correct the ones/);
  });
  it("adds nothing when every value is the visitor's own", () => {
    expect(results([own, { ...own, id: "d", inferred: [] }])).not.toMatch(/class="basis"/);
  });
  it("marks the example in the form until a value is changed", () => {
    const form = (line: DraftLine): string => renderToStaticMarkup(createElement(LineForm, { line, index: 0, canRemove: false, onChange: () => undefined, onRemove: () => undefined }));
    expect(form(draft({}))).toMatch(/These are example numbers/);
    expect(form(own)).not.toMatch(/These are example numbers/);
  });
});

describe("shared report", () => {
  const shared = (rules: string | undefined): string => {
    const report = { ...analyse(exampleLines().map((l) => ({ ...l, modelId: "deepseek-flash" }))), rules, createdAt: Date.UTC(2026, 11, 22, 23, 30) };
    return renderToStaticMarkup(createElement(SharedPage, { report }));
  };
  it("shows its date and that prices and rules may have changed", () => {
    for (const rules of [RULES, undefined]) expect(shared(rules)).toMatch(/made on 22 December 2026\. Prices and our rules may have changed since/);
  });
  it("shows no assumptions, model notes or scores that an older report was not made with", () => {
    const today = /What these numbers assume|GPT-6 is priced without caching|average for|Average price for|Intelligence Index|within 5%/;
    expect(shared(RULES)).toMatch(today);
    for (const rules of [undefined, "2026-12-01"]) {
      const html = shared(rules).replace(/<p class="reason">.*?<\/p>/g, ""); // the stored text of the report itself
      expect(html).not.toMatch(today);
      expect(html).toMatch(/made with earlier rules/);
    }
  });
});

describe("shared numbers", () => {
  const draft = (over: Partial<DraftLine>): DraftLine => ({ ...(exampleLines()[0] as DraftLine), ...over });
  const own = draft({ requestsPerMonth: 60_000, batchShare: 0.25 });
  it("lets a reader of a shared report see the volumes behind it, as the page promises", () => {
    const they = renderToStaticMarkup(createElement(Results, { report: analyse([own]), voice: "they" }));
    expect(they).toMatch(/60,000 requests a month, each with 3,000 tokens in and 400 out\. 70% of the input repeats and 25% of the requests can wait\./);
    expect(renderToStaticMarkup(createElement(Results, { report: analyse([own]) }))).not.toMatch(/60,000 requests a month/);
  });
  it("does not let a post on X present a guess or our example as a real bill", () => {
    expect(postText(analyse([own]))).toMatch(/^Our LLM bill could drop by \$[\d,]+ a year\. Check yours:$/);
    expect(postText(analyse([draft({ requestsPerMonth: 60_000, inferred: ["modelId"] })]))).toMatch(/^By a rough estimate, our LLM bill could drop by \$[\d,]+ a year\. Check yours:$/);
    expect(postText(analyse([draft({})]))).toBe("This shows what an LLM setup costs on other models. Check yours:");
  });
  it("tells phone users that the options table goes on to the right", () => {
    expect(page({})).toMatch(/<p class="hint swipe">Swipe the table sideways to see the trade-offs\.<\/p>/);
  });
});

describe("save and offer", () => {
  const save = (over: Partial<WorkloadLine>): string => {
    const lines = exampleLines().map((l) => ({ ...l, ...over }));
    return renderToStaticMarkup(createElement(Save, { report: analyse(lines), lines }));
  };
  it("shows the discount and the call to a team that must stay on its model and has nothing else to save", () => {
    const stuck: Partial<WorkloadLine> = { modelId: "gemini-4-hydrogen", quality: "frontier", requestsPerMonth: 1_000_000, prefixShare: 0 };
    expect(analyse(exampleLines().map((l) => ({ ...l, ...stuck }))).monthlySavings).toBeLessThan(50);
    const html = save(stuck);
    expect(html).toMatch(/switch models\? Save \$1,500 a month anyway/);
    expect(html).toMatch(/I would like a call with Meterline/);
  });
  it("shows neither on a small bill with nothing to save", () => {
    const html = save({ modelId: "claude-haiku-5-5", requestsPerMonth: 5_000, alreadyCaching: true });
    expect(html).not.toMatch(/a month anyway|I would like a call/);
    expect(html).toMatch(/Join the price news list/);
  });
});
