import { MODELS } from "./models";

const RULES: Record<string, string[]> = {
  OpenAI: [
    "Caching guide: https://developers.openai.com/api/docs/guides/prompt-caching.md (checked 2026-12-24).",
    "GPT-6: lifetime 30 minutes, minimum 1,024 tokens, write price 1.25x input. By default a fixed start with a changing end does not match an earlier request; it needs a breakpoint after the fixed part (section \"A shared prefix is not always a cached prefix\"). So the current bill has no caching unless the visitor says so. The same guide also says implicit mode \"can reuse the prefix ending at the initial developer messages\", so this is the default, not a guarantee.",
    "GPT-5.4 and GPT-4o mini: caching happens by itself at fixed intervals and writes cost nothing extra, so the current bill already includes it. GPT-5.4 keeps entries \"typically\" around 30 minutes; for GPT-4o mini we use 5. Their minimum is not published as one number, so we assume 1,024.",
    "GPT-4o mini is shut down on 2027-01-14: https://developers.openai.com/api/docs/deprecations (checked 2026-12-24).",
  ],
  Anthropic: [
    "Minimum cacheable prompt 512 tokens (4,096 for Haiku 4.5), 5-minute lifetime: https://platform.claude.com/docs/en/build-with-claude/prompt-caching (checked 2026-12-22).",
    "Haiku 5.5 costs 5x for prompts over 100,000 tokens. The form does not accept longer prompts.",
  ],
  Google: [
    "Minimum prefix 4,096 tokens on Gemini 3 and 4, 2,048 on 2.5: https://ai.google.dev/gemini-api/docs/caching (checked 2026-12-26). Automatic caching is on by default. Today Google promises no lifetime for it, only best effort up to 24 hours; for Gemini 4 a minimum lifetime of 5 minutes starts on 2027-01-12. We count 5 minutes for every Gemini model, which is an assumption for the older ones.",
    "Gemini 4 cache writes cost 1.25x input from 2027-01-12. We already use that price. A request can opt out of cache writes with `cache_control` set to mode \"off\" (https://aistudio.google.com/docs/caching, checked 2026-12-24), so our advice counts a cache only where it saves money. Google says batch jobs keep free cache writes for now (checked 2026-12-26). We charge them there too, so batch work on Gemini 4 can cost slightly less than we show.",
    "Gemini 4 models and Gemini Helium stop at 65,536 tokens by default, and a request can raise that to 1,048,576 (https://ai.google.dev/gemini-api/docs/models, checked 2026-12-26). So we set no limit for them.",
    "Gemini 3.8 Flash doubles on 2027-01-01 (from $0.75 / $3.75). We already use the new price.",
  ],
  Mistral: [
    "Batch is 50% off: https://docs.mistral.ai/inference/batch-processing. Minimum 64 tokens for a cache hit: https://docs.mistral.ai/inference/conversations/advanced/prompt-caching (both checked 2026-12-22). Mistral publishes no cache lifetime, so we assume 5 minutes.",
    "The marketing page https://mistral.ai/pricing mentions $0.5 / $1.5 for \"Mistral Large\" in its FAQ. We use the documentation table, which matches the model's own page.",
    "Batch also halves the price of cached tokens: the Batch view of the price table (checked 2026-12-24).",
  ],
  DeepSeek: ["Caching is on by default and lasts \"a few hours to a few days\": https://api-docs.deepseek.com/guides/kv_cache (checked 2026-12-22). We use 2 hours. The minimum length is not published, so we assume 1,024 tokens.", "The prices above are averages over a week. List prices per 1M tokens at peak: V4 Pro input $1.32, cached $0.044, output $3.96; V4.1 Flash $0.30, $0.006, $1.20. Peak is 01:00 to 04:00 and 06:00 to 10:00 UTC, Monday to Friday except Chinese public holidays (checked 2026-12-24). All other hours cost half, so the average is (35 + 133 / 2) / 168 = 60.4% of peak.", "No batch discount is published. DeepSeek offers two text models, so there is no separate mid-tier one."],
  Groq: [
    "Caching is automatic and expires after 2 hours without use: https://console.groq.com/docs/prompt-caching (checked 2026-12-22). The minimum length is not published, so we assume 1,024 tokens.",
    "Batch is 50% off and does not combine with caching: https://console.groq.com/docs/batch (checked 2026-12-22).",
    "Cached prices are on the model pages: https://console.groq.com/docs/model/openai/gpt-oss-120b and https://console.groq.com/docs/model/openai/gpt-oss-20b (checked 2026-12-22).",
    "Groq shut down Llama 3.3 70B and 3.1 8B for self-serve plans on 2026-08-16 (https://console.groq.com/docs/deprecations), so the open-weight models here are GPT-OSS and Qwen.",
  ],
  "Together AI": ["Caching is automatic and entries last about an hour: https://docs.together.ai/docs/prompt-caching (checked 2026-12-22). The minimum length is not published, so we assume 1,024 tokens.", "DeepSeek V4.1 Flash 1214 is the release we list. Together also sells the older V4.1 Flash, for $0.30 / $1.20 (checked 2026-12-24).", "Batch discounts cover only speech models: https://docs.together.ai/docs/batch-inference (checked 2026-12-22)."],
};

export function pricingMarkdown(): string {
  const out = ["# Pricing sources", "", "USD per 1M tokens. Every price in the engine is listed here. This file is generated from `src/engine/models.ts` by `npm run docs:prices`, and a test fails if they differ. A limit on the length of an answer is listed for models we may recommend, where we found one below the 100,000 tokens the form accepts. We found none for Mistral Large 4 and the Together models.", ""];
  for (const provider of new Set(MODELS.map((m) => m.provider))) {
    out.push(`## ${provider}`, "");
    for (const m of MODELS.filter((x) => x.provider === provider)) {
      out.push(`- ${m.name} (${m.size}${m.status === "current" ? "" : `, ${m.status}`}): input $${m.input} / output $${m.output} per 1M tokens${m.maxOutput ? `, answers up to ${m.maxOutput.toLocaleString("en-US")} tokens` : ""} — ${m.source} — checked ${m.checked}`);
      out.push(m.cache
        ? `  - Prompt caching: write $${m.cache.write} / read $${m.cache.read} per 1M tokens — ${m.source} — checked ${m.checked}`
        : "  - Prompt caching: no cached price published");
      out.push(m.batch ? `  - Batch: ${m.batch.discount * 100}% off${m.batch.onCached === null ? ", not combined with caching" : m.batch.onCached ? ", also on cached tokens" : ", but cached tokens keep their price"}` : "  - Batch: no discount published");
    }
    out.push("", ...(RULES[provider] ?? []).map((r) => `> ${r}`).join("\n>\n").split("\n"), "");
  }
  return `${out.join("\n").trimEnd()}\n`;
}
