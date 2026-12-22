/** npm run docs:prompt : puts the live prompt and schema into PROMPTS.md. */
import { readFileSync, writeFileSync } from "node:fs";
import { RESPONSE_SCHEMA, SYSTEM_PROMPT } from "../worker/prompt";

const short = JSON.stringify(RESPONSE_SCHEMA, (key, value: unknown) => (key === "enum" && Array.isArray(value) && value.length > 10 ? ["every id in the model list"] : value), 2);
const fill = (text: string, tag: string, body: string): string => text.replace(new RegExp(`(\`\`\`${tag}\\n)[\\s\\S]*?(\\n\`\`\`)`), (_all, open: string, close: string) => open + body + close);
const doc = readFileSync("PROMPTS.md", "utf8").replaceAll("\r\n", "\n");
writeFileSync("PROMPTS.md", fill(fill(doc, "text", SYSTEM_PROMPT), "json", short));
