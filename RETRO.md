# Retro

Claude Code drafted sections 1 to 4 from the commits, tests and review notes, on 22 December 2026, and corrected them on 24 December. Section 5 is Naman's own.

## 1. The hardest bug

People who chose "must stay frontier" for questions over documents were offered a very small model: $15 a month instead of $2,560. All tests were green, because they checked the arithmetic, and the arithmetic was right.

It showed up only when Claude Code printed the recommendation for 30 combinations of model, task and quality. Naman and Claude Code both found it in those results. A saving of more than 99% for someone who had asked for frontier quality could not be right.

The first suspect was the price table. A price per thousand tokens stored as a price per million would give exactly this kind of result. The prices matched the provider's page, so that was not it.

The cause was the tier rule. A model's tier for document questions came from one long-document benchmark, and this small model scores high there. One good score was enough for tier 1, although the model is far from frontier at general work.

The fix: tier 1 now also needs a frontier score for general ability. A test checks that rule for every model in the list, so a new model cannot bring the bug back. The lesson is that a test of the maths does not test whether the advice makes sense.

## 2. A decision that was reversed

The page has a box for Meterline's offer, a discount for committing to capacity. The first version showed what 20% off would add after every other saving. That follows the rule against counting a saving twice: the discount applies only to what is left of the bill.

On a real example the box then read "take another $2.13 a month off". The number was correct, and nobody would act on it. Once a workload has moved to a cheap model, there is almost nothing left to discount.

What changed the decision was asking who a commitment is really for. It is not for someone who can switch to a small model. It is for a team that has to stay on its current model, because of quality, contracts or the cost of testing again. For them the same example saves $320 a month.

So the box now leads with that figure and says who it applies to. The small number is still shown next to it where what is left is large enough to commit to. Where it is not, the page says not to commit, which is more honest than any number. The total at the top did not change, and the savings still add up without overlap.

## 3. How the intake prompt evolved

The input that broke the early version was: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."

The answer passed the schema check and looked fine. It was still misleading. The model multiplied 40,000 chats by five replies and returned the product as the request count. It said 60% of the input repeats, a number that is nowhere in the text, and did not mark it as a guess. In one run it marked the 200,000 tickets as a guess, in another run it did not.

Asking more firmly in the prompt was not reliable. The fix was to stop leaving this to the model. After the answer comes back, code looks at the text itself. If the request count is not written there, it is marked as a guess. If the word "token" never appears, the token counts are marked. If there is no percentage, the repeated share is marked.

A second input, "We use OpenAI for our app and the bill is too high", came back with 10,000 requests that nobody had mentioned. The prompt now states the default to use, so the guess is the same for everyone and can be read in PROMPTS.md.

## 4. How AI coding tools were used

Claude Code, running Opus 5.6, wrote most of the code, the tests and the first drafts of these documents, this one included. Naman also used Gemini. Smaller Sonnet helpers read the price and benchmark pages. A separate Opus reviewer, which had not written the code, was told to look for faults and found 12. The app itself uses Gemini 3.5 Flash-Lite, and only to read the description.

They were not trusted with three things. Prices were checked again by a script against the official pages, because a model can remember an old price with full confidence. The money calculation contains no AI at all. Customer evidence comes from linked public accounts, labelled as such, not from live interviews.

One time the tool was wrong, and then the correction was wrong too. The first version showed the default example (GPT-6.2 Sol) at $400 a month and offered prompt caching as a saving. The reviewer read that OpenAI caches by default, and called this the biggest mistake in the app. The bill was "fixed" to $240, and an earlier version of this page told that as a success.

It was the wrong way round. Two days later a second, separate AI review checked every price and rule again and read the rest of the same guide. On GPT-6 the default cache covers everything up to the newest message. A fixed system prompt followed by a new question does not match, unless the request sets a breakpoint after the fixed part. So $400 was right for that example, and $240 is what it costs after making that change. The app had hidden a saving of about $160 a month that costs no quality.

No test caught it either time, because each test repeated what its author believed about OpenAI. The lesson is to read the whole page before calling something a bug, and to settle a question about a provider with one real request. We have not made that request yet, so the page says "by default, not a guarantee". It takes two calls with the same start and a different end, and a look at `cached_tokens` in the second answer.

## 5. Self-rating

- **Discipline: 6/10** — Worked across all 6 days, mostly in short late-night sessions (~4.2 hours of active build sessions plus review). Kept CI green and logged every mistake openly, but let live customer conversations slip to the final day.
- **Code quality: 8/10** — Clean split between LLM intake (schema-validated with deterministic fallback) and pure-code pricing math, backed by 113 passing tests, lint, and type-check. Docked 2 points because the two worst logic bugs (tier rule and GPT-6 caching) slipped past unit tests that only asserted the author's assumptions.
- **Design sense: 6/10** — Fast, readable layout (PageSpeed 100 on mobile for performance, accessibility, and best practices) with clear guess/example warnings beside the headline. Docked 4 points because no real user has tested the interface yet and the shared preview image still omits the guess warning.
- **Problem-solving: 7/10** — Caught the 99%-savings tier bug together with Claude Code in 30 model/task/quality outputs, and moved guess-marking from prompt wording into deterministic post-processing code. Docked 3 points because the GPT-6 caching rule was "fixed" backwards first after reading only half the provider guide, and still needs two live API calls to verify.
- **Product thinking: 8/10** — Kept Meterline's 20% discount out of the headline to preserve engineer trust, reversed the commitment CTA when it showed "$2.13/month" so it only offers commitment on large, steady bills (and routes non-fitting high-savings teams to a gateway call instead), and flagged assumptions visibly. Docked 2 points for relying on public accounts instead of live buyer interviews.
