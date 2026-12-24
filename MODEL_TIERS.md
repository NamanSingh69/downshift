# Model tiers

Each model gets a tier per task: 1 frontier, 2 strong, 3 basic, 4 not suitable. The rules are code (`src/engine/tiers.ts`), so the same score always gives the same tier. All scores were read on 2026-12-22, the Intelligence Index again on 2026-12-24.

"Must stay frontier" accepts tier 1. "Good enough is fine" accepts 1 and 2. "Cheapest that works" accepts 1 to 3. One exception: with "good enough", routing may send 30% of requests, the easy ones, to a tier 3 model if that is at least 5% cheaper. The page names the model and its group. Preview and legacy models can be chosen as your current model but are never recommended.

## Sources

| Short name | What it measures | Source |
|---|---|---|
| Intelligence Index | General ability, v5.1.1 | https://artificialanalysis.ai/leaderboards/models |
| FrontierCode-AA 2.0 | Coding | model pages, `https://artificialanalysis.ai/models/<model>` |
| AutomationBench-AA v1.5 | Multi-step tool use | same model pages |
| AA-LCR v1.1 | Reasoning over long documents | same model pages |
| Vectara hallucination rate | Made-up facts in summaries, lower is better | https://github.com/vectara/hallucination-leaderboard (updated 2026-11-30) |

## Rules per task

| Task | Score used | Tier 1 | Tier 2 | Tier 3 | Tier 4 |
|---|---|---|---|---|---|
| Chat | Intelligence Index | 50+ | 30+ | below 30 | - |
| Classification or extraction | Intelligence Index, easier below frontier | 50+ | the rest | - | - |
| Code | FrontierCode-AA | 38%+ | 20%+ | over 5% | 5% or less |
| Agentic | AutomationBench-AA | 80%+ | 45%+ | over 5% | 5% or less |
| Summarisation | Vectara, else Intelligence Index | 5% or less | 10% or less | above 10% | - |
| Questions over documents | AA-LCR, else Intelligence Index | 80%+ | 70%+ | below 70% | - |

For summarisation and document questions, a model is never placed above its chat tier. Without that rule a small model with one good document score was offered to people who asked for frontier quality.

## Scores used

| Model | Intelligence | at default effort | FrontierCode | AutomationBench | AA-LCR | Vectara |
|---|---|---|---|---|---|---|
| GPT-6.3 Astra | 61 | 54 | 48.4 | 82.4 | - | - |
| GPT-6.2 Sol | 54 | 48 | 44.4 | 68.9 | - | - |
| GPT-6.1 Terra | 47 | 34 | 42.1 | 64.0 | 82.7 | - |
| GPT-6 Luna | 24 | 16 | 25.2 | 45.9 | 83.3 | - |
| GPT-5.4 | - | - | - | - | 82.0 | 7.0 |
| Claude Fable 5.2 | 62 | 58 | 48.8 | 81.3 | 83.3 | - |
| Claude Opus 5.6 | 65 | 59 | 50.9 | 91.8 | - | - |
| Claude Sonnet 5.6 | 59 | 49 | 48.9 | 83.4 | - | - |
| Claude Haiku 5.5 | 34 | 22 | 34.9 | 45.9 | 82.7 | - |
| Claude Haiku 4.5 | - | - | 0.4 | - | 74.3 | 9.8 |
| Gemini 4 Carbon | 55 | 53 | 40.6 | 77.5 | - | - |
| Gemini 4 Neon | 59 | 57 | 44.4 | 89.3 | - | - |
| Gemini Helium | 55 | 50 | 40.2 | 85.2 | - | - |
| Gemini 4 Hydrogen | 51 | 47 | 39.0 | 85.4 | - | - |
| Gemini 3.8 Flash | - | - | 18.7 | - | 81.3 | - |
| Gemini 3.5 Flash-Lite | - | - | 6.0 | 34.1 | 76.0 | - |
| Gemini 2.5 Flash-Lite | - | - | - | - | 55.7 | 3.3 |
| Mistral Large 4 | 24 | - | 15.0 | 58.8 | - | - |
| Mistral 5 Flash | 37 | - | 24.9 | 79.3 | - | - |
| Mistral 5 Nano | 34 | - | 28.2 | 75.2 | - | - |
| DeepSeek V4 Pro | - | - | 17.1 | 52.7 | 80.3 | 8.6 |
| DeepSeek V4.1 Flash | 40 | 37 | 28.4 | 75.8 | - | 4.2 |
| GPT-OSS 120B | - | - | 0.0 | 0.0 | 52.0 | 14.2 |
| Qwen 3.8 27B | - | - | 14.9 | - | 82.0 | - |
| GPT-OSS 20B | - | - | - | - | 34.7 | - |
| GLM-5.3 | - | - | 21.6 | - | 79.7 | - |
| Qwen 3.5 9B | - | - | - | - | 70.0 | - |

GPT-4o mini has none of these scores.

## Where we used judgement

- **The cut-offs.** The scores are public; where to draw the lines is our call. A score just under a line is not much worse than one just above it.
- **No Intelligence Index score.** GPT-5.4, Gemini 3.8 Flash, DeepSeek V4 Pro and GLM-5.3 are placed in tier 2 for chat. Gemini 3.8 Flash scores 1,497 and DeepSeek V4 Pro 1,459 on Text Arena (https://arena.ai/leaderboard/chat/text), and all four score 78% or more on the older Terminal-Bench 2.1 (Artificial Analysis model pages). The other unscored models are tier 3.
- **No agentic score.** GPT-5.4, Gemini 3.8 Flash and GLM-5.3 are tier 2 on the same Terminal-Bench 2.1 evidence. Any other model without a score is tier 4, because we will not suggest an untested model for work that acts on its own.
- **No coding score.** GPT-5.4 is tier 2 on the same evidence. GPT-4o mini, Gemini 2.5 Flash-Lite, GPT-OSS 20B and Qwen 3.5 9B are tier 4, because we will not suggest an untested model for code.
- **Classification.** We found no current public benchmark for it, so we use general ability. Every model counts as strong or better, but tier 1 still needs a frontier score.

## What these scores do not tell you

- We rank by the score at each model's highest effort setting. At the default setting GPT-6.2 Sol, Claude Sonnet 5.6 and Gemini 4 Hydrogen would be strong instead of frontier, and Claude Haiku 5.5 basic instead of strong. The advice says so when it recommends one of them.
- Thinking tokens are billed as output, and the calculator keeps the output tokens you typed. So the quality shown and the price shown may not come together: at highest effort the bill is higher.
- The table shows the default-effort Index where we found it. We did not use it for the groups, because the other benchmarks are published only for the highest setting.
- Benchmarks are not your prompts. Test on 50 real examples before switching.
