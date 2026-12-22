import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { pricingMarkdown } from "../src/engine/pricingDoc";

it("PRICING_SOURCES.md matches the prices the engine uses", () => {
  expect(readFileSync("PRICING_SOURCES.md", "utf8").replaceAll("\r\n", "\n")).toBe(pricingMarkdown());
});
