# Tests

113 automated tests. Run them all with `npm test`, or one file with `npx vitest run tests/cost.test.ts`. They need no network, no key and no Cloudflare account: the server tests use an in-memory SQLite database with the real migration, and every call to Gemini or Resend is faked.

`npm run ci` runs lint, type-check, tests and the build, the same as the GitHub workflow.

## tests/cost.test.ts

The cost engine: prices, each saving, no double counting, what may be recommended, and the price data itself.

- current cost: multiplies tokens by the published price
- current cost: counts caching in today's bill where the provider does it without being asked
- current cost: does not assume that GPT-6 reuses a fixed start in front of a changing end, because by default it does not
- current cost: counts caching and batching the user already has, so they are not sold back as savings
- caching: does nothing when the repeated prefix is under the provider's minimum
- caching: never makes the bill higher, even when traffic is too thin to keep the cache warm
- caching that is on but does not pay: puts the paid cache writes in today's bill
- caching that is on but does not pay: puts them in the batch part of today's bill as well
- caching that is on but does not pay: advises to leave it off, and does not advise to cache
- batch: halves the waiting share where the provider sells batch
- batch: does not stack batch with caching on Groq, whose docs say the discounts do not combine
- published rules for caching and batch together: halves cached tokens in a Mistral batch, as its price table does
- published rules for caching and batch together: keeps the cached price of Gemini 2.5 Flash-Lite in a batch, as its price table does
- published rules for caching and batch together: keeps the cache of GPT-5.4 warm for 30 minutes, the time OpenAI calls typical
- no double counting: makes the levers add up to exactly the total saving, for every model, task and quality
- no double counting: values caching on the replacement model, not on the model it just replaced
- recommendations: does not keep a model when the table beside it shows a clearly cheaper one
- recommendations: never moves work to a model below the tier the user asked for, or to a preview model
- recommendations: moves no request below frontier when the user says it must stay frontier
- recommendations: routes easy requests only for good enough, at most one level down, and says which level
- recommendations: replaces a model below the chosen quality whenever one that meets it costs no more than today's bill
- recommendations: names the discounts a dearer model needs, even when the saving that is left is small
- recommendations: says so when the current model is below the chosen quality, and names one that meets it
- recommendations: takes the better model when two cost about the same, first by group, then by score
- recommendations: does not pay 5.6% more for a better score
- recommendations: never pays more than 5% for that, never passes over a better model within 5%, and keeps a model only for a reason
- recommendations: offers no model whose published limit is shorter than the answers you need
- recommendations: puts both scores in the advice, so a drop in quality is visible
- recommendations: says when the recommended model reaches its group only at the highest effort setting
- recommendations: places Qwen 3.8 27B for coding by its public score, not as untested
- recommendations: never lets a document score lift a model above its general ability
- recommendations: needs frontier general ability, not one good benchmark, for frontier document work
- recommendations: invents no savings for a setup that is already efficient
- recommendations: calls a setup lean only when the saving is small in money and in share
- recommendations: keeps the 20% commitment out of the headline
- commitment offer: offers 20% off a large, steady bill
- commitment offer: offers nothing on a small bill
- commitment offer: offers nothing when more than a fifth of the bill is work that can wait
- commitment offer: offers nothing when a large bill comes from a few heavy requests
- commitment offer: weighs workloads by their cost, so a small uneven one does not block a large steady one
- commitment offer: offers nothing on what is left when our own advice makes the bill small
- price data: covers seven providers, each with an https source and a check date
- price data: prices DeepSeek over a whole week, because we assume even traffic and only 35 of 168 hours cost the peak price
- price data: tells releases with different prices apart by name
- rules date: changes whenever a price or a result changes, because stored reports are compared with it

## tests/docs.test.ts

PRICING_SOURCES.md matches the prices in the code.

- PRICING_SOURCES.md matches the prices the engine uses
- the price document states the rules as the providers published them on 26 December 2026
- the DeepSeek note on the page names the same peak hours as the price document

## tests/intake.test.ts

Turning a sentence into workloads: checking the AI answer, marking guesses, limits, and the way back to the form.

- checking what the model returns: accepts a valid answer and converts percentages to shares
- checking what the model returns: rejects text that is not JSON
- checking what the model returns: rejects a model we do not know
- checking what the model returns: rejects negative requests
- checking what the model returns: rejects a share above 100%
- checking what the model returns: rejects a missing field
- checking what the model returns: rejects no workload at all
- checking what the model returns: rejects too many lines
- checking what the model returns: marks token counts as guessed when the user never mentioned tokens, even if the model claims otherwise
- checking what the model returns: marks a volume as guessed when that number is not in the text
- checking what the model returns: marks the repeated share as guessed unless the user gave a percentage
- POST /api/intake: returns lines the form can use
- POST /api/intake: sends the user to the form when the provider fails
- POST /api/intake: sends the user to the form when the call times out
- POST /api/intake: sends the user to the form when the answer is invalid
- POST /api/intake: tries once more when the provider is overloaded, and never more than that
- POST /api/intake: names the reason when the provider refuses for its quota GenerateRequestsPerDayPerProjectPerModel-FreeTier
- POST /api/intake: names the reason when the provider refuses for its quota GenerateRequestsPerMinutePerProjectPerModel-FreeTier
- POST /api/intake: works without a key: says so and calls nobody
- POST /api/intake: stops one address after its hourly limit, and everyone at the daily cap
- POST /api/intake: refuses very long text before it reaches the model
- POST /api/intake: marks the volume as a guess when the number in the text was money or a daily figure

## tests/reports.test.ts

Saved reports, public pages, the preview picture, sign-ups, email, limits and privacy.

- reports: calculates on the server and returns the same numbers as the engine
- reports: tells when a stored report was made and by which rules
- reports: keeps which values were our guesses, so a shared report can say so
- reports: shows no email, company or workload name anywhere in public
- reports: answers 404 for unknown reports
- reports: rejects an invalid workload
- link preview: puts the saving in the page title and points to its own image
- link preview: promises no saving in the title when the model is below the quality that was asked for
- link preview: says in the title when the numbers are guesses or our example
- link preview: sends a link with a slash at the end to the report
- link preview: draws a valid 1200 by 630 PNG that differs with the figure
- link preview: keeps huge figures short enough for the picture
- sign-up: stores the lead and sends one email with the link, even if the button is pressed twice
- sign-up: keeps the lead and tells the truth when email is off or fails
- sign-up: tries the email again on a second sign-up if the first one failed
- sign-up: counts one home network as one visitor, also on IPv6
- sign-up: ignores bots that fill the hidden field
- sign-up: limits sign-ups per address and never stores the raw IP

## tests/storage.test.ts

The form survives a reload and copes with broken or blocked browser storage.

- saved form: survives a reload
- saved form: falls back to the example when saved data is broken or names a model we dropped
- saved form: keeps the other workloads when one name is empty
- saved form: starts with the example when the browser blocks site data
- saved form: rejects shares above 100% and token counts outside the priced range

## tests/ui.test.ts

What the page says for a given report.

- results page: leads with the quality problem, not with a saving, when the model we keep is too weak
- results page: talks about quality, not about a lean setup, when a better model costs about the same as a weak one
- results page: shows the score at default effort next to the one we rank by
- results page: names the benchmark it really ranks by
- results page: does not call a price that starts in January what you pay now
- results page: warns that GPT-4o mini is about to be shut down
- Meterline on a large saving: offers the gateway, not the discount, when the saving is over $1,000 but the bill is mostly work that can wait
- Meterline on a large saving: shows no such box below $1,000
- Meterline on a large saving: shows only the discount box on a large, steady bill
- numbers that are not the visitor's own: says beside the headline that the untouched example is not the visitor's bill
- numbers that are not the visitor's own: counts and names our guesses beside the headline, for the visitor and in a shared report
- numbers that are not the visitor's own: adds nothing when every value is the visitor's own
- numbers that are not the visitor's own: marks the example in the form until a value is changed
- shared report: shows its date and that prices and rules may have changed
- shared report: shows no assumptions, model notes or scores that an older report was not made with
- shared numbers: lets a reader of a shared report see the volumes behind it, as the page promises
- shared numbers: does not let a post on X present a guess or our example as a real bill
- shared numbers: tells phone users that the options table goes on to the right
- save and offer: shows the discount and the call to a team that must stay on its model and has nothing else to save
- save and offer: shows neither on a small bill with nothing to save

## Checked by hand or by script, not in this suite

- `npm run try:intake` sends eight sample descriptions to the live model.
- Before each release: a walk through the whole flow in a real browser on a computer and a 390 px phone screen, text contrast in light and dark mode, and Lighthouse on mobile.
