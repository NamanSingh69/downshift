import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { getModel } from "../src/engine/models";
import { pricingMarkdown } from "../src/engine/pricingDoc";

it("PRICING_SOURCES.md matches the prices the engine uses", () => {
  expect(readFileSync("PRICING_SOURCES.md", "utf8").replaceAll("\r\n", "\n")).toBe(pricingMarkdown());
});

it("the price document states the rules as the providers published them on 26 December 2026", () => {
  const doc = pricingMarkdown();
  // Google: until 12 January 2027 automatic caching is best effort, the 5-minute minimum starts that day
  expect(doc).toContain("minimum lifetime of 5 minutes starts on 2027-01-12");
  expect(doc).not.toContain("with a minimum lifetime of 5 minutes on Gemini 4");
  // Gemini 4 answers stop at 65,536 tokens unless the request asks for more
  expect(doc).toContain("Gemini 4 models and Gemini Helium stop at 65,536 tokens by default");
  // What we assume has to be labelled as an assumption
  expect(doc).toContain("Mistral publishes no cache lifetime, so we assume 5 minutes");
  expect(doc.match(/minimum length is not published, so we assume 1,024 tokens/gi)).toHaveLength(3);
});

it("the DeepSeek note on the page names the same peak hours as the price document", () => {
  expect(getModel("deepseek-v4-pro").note).toContain("Monday to Friday except Chinese public holidays");
});
