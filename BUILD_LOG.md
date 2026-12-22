# Build log

## Day 1 — 2026-12-22

**Hours worked:** 1.5. This is the length of the build session, about 20:55 to 22:15, in which Claude Code wrote the code from the brief.

**Shipped today:** Cost engine with 28 models from seven providers, each price linked to its official page. Quality tiers per task from public benchmarks. Workload form that survives a reload. Results page with headline numbers, a chart per lever, the three best options per workload and a list of assumptions. Then the server side in the evening: a sentence turned into workloads by Gemini with schema checks and marked guesses, saved reports with public pages and a preview picture, sign-up with limits, and first drafts of the documents. 57 tests, lint, type-check and a CI workflow. Late in the evening, after the build session, it went live at downshift.namsingh419.workers.dev. PageSpeed Insights gives the live page 100 for performance, accessibility and best practices on a phone.

**Learned:** Groq shut its Llama models for self-serve plans in August 2026, so the open-weight models are GPT-OSS, GLM and Qwen. Gemini 3.8 Flash doubles in price on 1 January 2027, so the engine already uses the new price. Five of the seven providers cache repeated input by themselves. Groq says batch and caching discounts do not combine.

**Stuck on:** Two results looked wrong in testing. Small models were offered for "must stay frontier" document work because one benchmark was high; tier 1 now also needs frontier general ability. The Meterline offer read "take another $2.13 off" after a big saving, so it now leads with what a commitment saves people who cannot switch models. An independent review then found the biggest mistake: the app charged OpenAI users for uncached prompts and sold them the caching they already have. That is fixed. The free Gemini limit of 500 calls a day ran out while testing, which showed that the way back to the form works.

**Tomorrow:** Test the text box on the live site again when the free Gemini limit resets, and say "limit reached" when that is the reason it fails. First customer conversations, and change the product based on what people say.
