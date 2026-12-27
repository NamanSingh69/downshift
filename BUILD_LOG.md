# Build log

## Day 1 — 2026-12-22

**Hours worked:** 1.3. This is the length of the build session, about 20:55 to 22:15, in which Claude Code wrote the code from the brief.

**Shipped today:** Cost engine with 28 models from seven providers, each price linked to its official page. Quality tiers per task from public benchmarks. Workload form that survives a reload. Results page with headline numbers, a chart per lever, the three best options per workload and a list of assumptions. Then the server side in the evening: a sentence turned into workloads by Gemini with schema checks and marked guesses, saved reports with public pages and a preview picture, sign-up with limits, and first drafts of the documents. 57 tests, lint, type-check and a CI workflow. Late in the evening, after the build session, it went live at downshift.namsingh419.workers.dev. PageSpeed Insights gives the live page 100 for performance, accessibility and best practices on a phone.

**Learned:** Groq shut its Llama models for self-serve plans in August 2026, so the open-weight models are GPT-OSS, GLM and Qwen. Gemini 3.8 Flash doubles in price on 1 January 2027, so the engine already uses the new price. Five of the seven providers cache repeated input by themselves. Groq says batch and caching discounts do not combine.

**Stuck on:** Two results looked wrong in testing. Small models were offered for "must stay frontier" document work because one benchmark was high; tier 1 now also needs frontier general ability. The Meterline offer read "take another $2.13 off" after a big saving, so it now leads with what a commitment saves people who cannot switch models. An independent review then found the biggest mistake: the app charged OpenAI users for uncached prompts and sold them the caching they already have. That was changed. (Correction on 24 December: for GPT-6 the first version was right, see [RETRO.md](RETRO.md).) The free Gemini limit of 500 calls a day ran out while testing, which showed that the way back to the form works.

**Tomorrow:** Test the text box on the live site again when the free Gemini limit resets, and say "limit reached" when that is the reason it fails. First customer conversations, and change the product based on what people say.

## Day 2 — 2026-12-23

**Hours worked:** About 1.3, in two night sessions, about 01:10 to 02:20 and 03:30 to 03:40. This is the length of the Claude Code sessions, as on day 1.

**Shipped today:** The text box now says why it could not read a description. When Google's daily free limit is used up it says so, and when only the limit for this minute is reached it asks the visitor to try again in a minute. Before this, both cases said "We could not turn that into numbers", which blamed the visitor's text. Two new tests cover it, 59 in total. The customer document now uses public accounts from people with large LLM bills, with links, and says plainly that they are not conversations.

**Learned:** Gemini answers 429 for both limits. The name of the limit inside the answer is what tells the day apart from the minute.

**Stuck on:** No live customer conversations took place, so nothing here has been tested on a real buyer.

**Tomorrow:** Read the public accounts again for the one thing the calculator misses most, and change the product for it.

## Day 3 — 2026-12-24

**Hours worked:** Git shows about half an hour, in two evening sessions with Claude Code: commits at 18:44 and 18:45, and code changes from 22:35 to 23:01. The work before the first commit of each session, the price review before the second one, and a night session committed at 05:21 come on top. I did not write down how long those took.

**Shipped today:** Meterline's 20% commitment is no longer offered on a small or uneven bill, because someone who uses less than 80% of what they committed to pays more than list price. The bill must be at least $2,000 a month, and at least 80% of it must come from requests that cannot wait, in workloads with at least 4,380 requests a month. If our own advice makes the bill too small, the page says not to commit after making the changes. The rule is in the list of assumptions on the results page and in ARCHITECTURE.md. Six new tests, 67 in total. The night session fixed the advice so that it agrees with the table beside it, and stopped the text box from reading money or daily figures as a monthly volume.

In the late session Claude Code worked through a separate AI review of every price and rule. The largest change: GPT-6 users no longer get a cached price they probably do not have, so the front example starts at $400 instead of $240. A model that is too weak for the chosen quality no longer gets a savings headline. Teams that cannot switch now see the commitment offer. DeepSeek is priced at its average hour. Within 5% on price the better model wins, and the advice names both scores. Gemini Helium is new, which makes 29 models.

Another AI review of that work found more, fixed from 22:56 on. If the present model is too weak, the app now recommends one that meets the quality as soon as it costs no more than today's bill. Before, it could keep the weak one to save two dollars. A shared report shows the day it was made, and if the rules have changed since, it no longer shows today's assumptions beside old numbers. For code and agent work the page names the benchmark it really ranks by. 99 tests in total.

Checks: On 23 December at 15:32 the text box was tested again on the live site. It answered in 2.7 seconds with two workloads.

**Learned:** The size of the bill has to be checked twice. On one example a $6,000 bill is large enough to commit to, but after our advice it is $93, and a buyer who had committed first would be stuck with the difference.

**Stuck on:** The form does not ask how use changes from month to month. The rule judges that from the request volume and the share that can wait, so someone with large swings can still see the offer. The page tells them not to commit. The $2,000 and 4,380 limits are our own choices, not measured.

**Tomorrow:** Go through the live site as a first-time buyer, on a phone and on a computer, and fix the worst problem.

## Day 4 — 2026-12-25

**Hours worked:** 0.2. One Claude Code session, about 18:40 to 18:50.

**Shipped today:** Claude Code went through the live site as a first-time buyer, at 390 px and 1440 px wide, from the form to the shared report, and fixed the worst problem. The results said "You pay now $6,450" and "You could save $76,097 a year" after a three-sentence description, although 13 of the 16 values that can be a guess were our guesses, one of them a model the buyer had never named. The untouched example was presented as the visitor's own bill in the same way. Now a note directly under the headline counts and names the guessed values, or says that this is our example. The shared report says it too, and the form marks the example until a value is changed. Five new tests, 104 in total. No price or rule changed.

Checks: After the release the whole path was walked again on the live site at both widths, with the real text box. In the first seconds after the release one visit still got the old page without its styles. Shortly afterwards eight requests in a row and a second walk got the new version.

**Learned:** The guesses were marked in the form, but the headline is what people read, copy and share. A warning has to stand next to the number it is about.

**Stuck on:** These smaller problems are written down, not fixed. On a phone the "Trade-off" column of the table is cut off and nothing says that it scrolls. The page says a shared report shows volumes, but a reader cannot see them there. The suggested post on X and the preview picture of a shared link do not mention guesses or the example. The example note goes away after the first changed value, although the other values are still ours. The button that undoes the filled-in form is red, like a warning. This was a walk by an AI, not a test with a real buyer.

**Tomorrow:** Check every price against its official page, then read all documents once for wrong or old statements.

## Day 5 — 2026-12-26

**Hours worked:** About 0.8, in two Claude Code sessions: about 03:08 to 04:00, with other work in between, and about 22:00 to 22:04.

**Shipped today:** A separate AI helper compared every price and rule with the official pages again. 107 of 109 lines were right and no price had changed. The other two were rules, not prices: we said that Google keeps automatic cache entries for at least 5 minutes, but that promise starts on 12 January 2027, and one cached batch price is rounded by OpenAI. PRICING_SOURCES.md now says so, and it names four more things we assume because the provider publishes nothing. Then three of yesterday's open problems were fixed. A shared report now shows the volumes behind it, as the page had promised. The suggested post on X and the title of a shared link say when the numbers are guesses or our example. On a phone a line says that the table goes on to the side. The undo button is no longer red. A 76-second captioned demo video, recorded by a script on the live site, is linked in the README. Six new tests, 110 in total. No result changed.

Checks: All 110 tests, and after the release the live site at 390 px and 1200 px wide: the example, a shared report and no errors in the browser.

In the evening: Claude Code read every document once against the code, which was the open part of the plan for today. The sums in the unit economics and go-to-market documents are right. Three descriptions were incomplete and are corrected. PROMPTS.md left out the rule of 24 December that marks a volume as a guess when the text gives money or a daily figure. ARCHITECTURE.md did not say that the email limit stores a hash of the email address. The privacy answer in LANDING_COPY.md left out the role, the monthly spend and the form that the browser remembers. Only documents changed, so there was no new release.

Checks in the evening: Lint, type-check, all 110 tests and the build. The three generated documents (prices, prompt, tests) match the code. The live site serves the same files as this build, and the shared report and the demo video load. The prices were not checked a second time today.

**Learned:** A price list has two kinds of lines: what the provider publishes and what we assume where it publishes nothing. The second kind was the one that was missing or wrong. In the evening: the parts of a document made by a script were all current. The three mistakes were in sentences written by hand.

**Stuck on:** No customer conversation has taken place yet. The preview picture of a shared link still shows a figure without saying when it is a guess, because it is put together from ready-made words. Nobody has made the two real requests to OpenAI that would settle how GPT-6 caches a fixed start with a changing end.

**Tomorrow:** Naman's own parts: RETRO.md in his words, the five self-ratings, a decision on the demo video (the captioned one exists) and the form.

## Day 6 — 2026-12-27

**Hours worked:** About 0.2 so far, one Claude Code session in the evening, about 18:57 to 19:10.

**Shipped today:** Claude Code read the brief again and compared it with the live site, line by line. One rule was only half met: for a saving over $1,000 a month the brief wants Meterline shown prominently, but a visitor whose bill is too uneven for the 20% discount saw only a small tick box. They now see a box about Meterline's routing gateway, which also says why there is no discount. Three new tests, 113 in total. The README now says openly that the live site sends no email, because that needs an own domain. This log now has one entry per day in the format of the brief: the second entry for day 5 was joined with the first, and the "Checked" lines are now part of "Shipped today". Their content did not change.

Checks: All 113 tests. The live site at 390 px and 1280 px wide: the text box answered with two workloads, the form survived a reload, and there were no errors in the browser. Lighthouse with phone settings, run on this computer: 100 for performance, accessibility and best practices.

**Learned:** Tests and reviews compared the app with our own documents. This fault only showed when the app was held against the text of the brief again.

**Stuck on:** No customer conversation has taken place yet.

**Tomorrow:** Nothing more is planned before the deadline tonight. Section 5 self-rating in RETRO.md is now filled in; remaining items are notes from any conversation that still happens, and submitting the form.
