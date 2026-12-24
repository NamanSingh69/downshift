/** npm run docs:tests : writes TESTS.md from the tests themselves, so the list is never out of date. */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const ABOUT: Record<string, string> = {
  "cost.test.ts": "The cost engine: prices, each saving, no double counting, what may be recommended, and the price data itself.",
  "docs.test.ts": "PRICING_SOURCES.md matches the prices in the code.",
  "intake.test.ts": "Turning a sentence into workloads: checking the AI answer, marking guesses, limits, and the way back to the form.",
  "reports.test.ts": "Saved reports, public pages, the preview picture, sign-ups, email, limits and privacy.",
  "ui.test.ts": "What the page says for a given report.",
  "storage.test.ts": "The form survives a reload and copes with broken or blocked browser storage.",
};
interface Run { testResults: { name: string; assertionResults: { ancestorTitles: string[]; title: string }[] }[] }
// A real run, because `vitest list` leaves out tests that are made from a table.
execSync("npx vitest run --reporter=json --outputFile=.vitest/tests.json", { stdio: "ignore" });
const run = JSON.parse(readFileSync(".vitest/tests.json", "utf8")) as Run;
const found = run.testResults
  .flatMap((f) => f.assertionResults.map((t) => ({ file: f.name, name: [...t.ancestorTitles, t.title].join(": ") })))
  .sort((a, b) => a.file.localeCompare(b.file));
const out = ["# Tests", "", `${found.length} automated tests. Run them all with \`npm test\`, or one file with \`npx vitest run tests/cost.test.ts\`. They need no network, no key and no Cloudflare account: the server tests use an in-memory SQLite database with the real migration, and every call to Gemini or Resend is faked.`, "", "`npm run ci` runs lint, type-check, tests and the build, the same as the GitHub workflow.", ""];
for (const file of new Set(found.map((t) => t.file))) {
  const name = file.split(/[\\/]/).pop() ?? file;
  out.push(`## tests/${name}`, "", ABOUT[name] ?? "", "", ...found.filter((t) => t.file === file).map((t) => `- ${t.name}`), "");
}
out.push("## Checked by hand or by script, not in this suite", "",
  "- `npm run try:intake` sends eight sample descriptions to the live model.",
  "- Before each release: a walk through the whole flow in a real browser on a computer and a 390 px phone screen, text contrast in light and dark mode, and Lighthouse on mobile.");
writeFileSync("TESTS.md", `${out.join("\n")}\n`);
