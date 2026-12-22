/** npm run docs:prices : writes PRICING_SOURCES.md from the same data the engine uses, so the two cannot drift apart. */
import { writeFileSync } from "node:fs";
import { pricingMarkdown } from "../src/engine/pricingDoc";

writeFileSync("PRICING_SOURCES.md", pricingMarkdown());
