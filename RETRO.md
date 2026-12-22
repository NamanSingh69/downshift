# Retro

DRAFT. The facts below are from the build. NAMAN TO FILL: rewrite each answer in your own words after day 6 (150 to 400 words each) and add what you saw yourself.

## 1. The hardest bug

Facts so far: people who asked for "must stay frontier" on document questions were offered a very small model for $15 a month instead of $2,560. All tests passed. It showed up only when printing recommendations for 30 combinations of model, task and quality and reading them. First suspect was the price table; the prices were right. The cause was the tier rule: one high score on a long-document benchmark was enough for tier 1. The fix needs tier 1 in general ability too, and a test now checks that for every model.

## 2. A decision I reversed

Facts so far: the Meterline offer first showed what 20% off would add after all other savings. On a real example that read "take another $2.13 a month off", which is honest and useless. The box now leads with what a commitment saves people who cannot switch models ($320 a month in the same example), and still shows the small number.

## 3. How the intake prompt evolved

Facts so far: the input "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets" gave a calculated volume and a 60% repeated share. The model did not always mark them as guesses. Asking it more firmly was not reliable, so code now checks whether the number, the word "token" or a percentage is in the text. See PROMPTS.md.

## 4. How I used AI coding tools

Facts so far: Claude Code (Opus 5.6) wrote most of the code, tests and first drafts of these documents. Sonnet helpers read price and benchmark pages, and a separate reviewer looked for faults. Prices were checked again with a script against the official pages. The customer conversations, hours, learnings and ratings are not AI-written. One time it was wrong: it treated prompt caching as a saving for OpenAI users, although OpenAI caches by default. The default example showed $400 a month where the real bill is about $240. The reviewer found it by comparing the app with the provider's documentation.

## 5. Self-rating

NAMAN TO FILL: discipline, code quality, design sense, problem-solving and product thinking, 1 to 10, one sentence each.
