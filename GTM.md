# Go-to-market

## The exact user

The founding engineer or first engineering lead at a seed to Series A software company (5 to 40 people) that shipped an LLM feature 6 to 18 months ago. They chose the model themselves, they own the API key, and nobody has looked at the choice since. The API bill is $2,000 to $30,000 a month: big enough to be asked about, too small for a FinOps hire.

## The moment they need this

The monthly invoice went up again and a founder or finance person asked "why is this so high, and what happens at 10x users?" That evening they search "reduce OpenAI API costs", "GPT vs Claude vs Gemini price", "is prompt caching worth it", or ask the same thing in a group chat. They need a number to reply with tomorrow, not a six-week project.

## Where they are online

- Hacker News, above all threads about model launches and price changes
- Reddit: r/LLMDevs, r/LocalLLaMA, r/SaaS
- Discord and Slack: the LangChain and Hugging Face Discords, MLOps Community Slack
- Newsletters: TLDR AI, Latent Space, Ben's Bites
- X: replies under price announcements by the providers and by independent benchmark accounts

## First 100 users in 30 days, no paid budget

| Days | Action | Expected reports |
|---|---|---|
| 1 to 5 | Message 40 engineers I can reach directly or through one introduction. Offer to fill in the form with them on a call. | 15 |
| 6 to 8 | Show HN: "I priced the same workload on 29 models". Lead with the method and the price-source file, because that crowd checks the maths first. Answer every comment for a day. | 40 |
| 9 to 20 | Each time someone posts their real bill or usage in a community above, reply with their numbers worked out and the public report link. Two good replies a day, never the bare link. | 25 |
| 21 to 25 | Publish "What a $10,000 LLM bill looks like on each provider", built from the public price file. Offer the table to three newsletters. | 15 |
| any | On each provider price change, post the before and after for five common workloads the same day. | 10 |

This adds up to 105, and Show HN is the part most likely to miss. If it does, I double the direct messages rather than post again.

## The loop

A report has its own link, with the saving in the preview picture. The natural next step is to send it to a co-founder or finance, and that person opens a page with one button: check my own bill. Saving and sharing never need an email address, because a wall there would cut the loop.

## The channel only Meterline has

Meterline's gateway sees which prompts really succeed on cheaper models. It can publish an anonymous monthly table: "of the requests customers moved from model A to model B, this share kept their quality score". No calculator, blogger or single provider can publish that. Every row links to the calculator with that switch filled in.

## Good numbers after day 8

The first two rows of the table above, with the rates from [METRICS.md](METRICS.md) and [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md):

- 220 visitors, 55 finished reports (25%)
- 8 reports with savings above $1,000 a month, or with the commitment offer
- 5 reports opened by a second person through a shared link
- 6 emails left, 1 call asked for

If visitors come but fewer than 10% finish a report, the form is the problem and I fix that before looking for more traffic.
