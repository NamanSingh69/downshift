# Architecture

```mermaid
flowchart LR
  V[Visitor's browser<br/>React form and cost engine] -->|description| I["/api/intake"]
  V -->|workload| R["/api/reports"]
  V -->|email| L["/api/leads"]
  S[Someone with a link] --> P["/r/:id page and /og/:id.png"]
  subgraph W[Cloudflare Worker]
    I --> C{limits}
    R --> C
    L --> C
    P
  end
  I -->|one call, 12 s limit| G[Gemini 3.5 Flash-Lite]
  L -->|link only| M[Resend]
  C --> D[(D1: counters)]
  R --> E[(D1: reports)]
  L --> F[(D1: leads)]
  P --> E
```

## From a sentence to a report

1. The visitor writes a sentence. The Worker checks its length and the limits, then asks Gemini for workload lines.
2. Code checks the answer against a Zod schema. Anything invalid, late or missing becomes one message: fill in the form.
3. The lines fill the form, with guessed values marked. No cost is shown until the visitor presses the button. The results then say beside the headline how many values are still our guesses, or that the numbers are our example. The shared page says the same, because a saved report keeps the names of the guessed fields.
4. `src/engine/cost.ts` calculates in the browser. No request is needed, so results are instant and work offline.
5. If the visitor saves or shares, the browser sends only the workload. The Worker validates it, **runs the same engine again** and stores its own result. A visitor cannot publish made-up savings.
6. `/r/:id` serves the page with the saving in its preview tags. `/og/:id.png` draws the picture.

## Cost engine

One running total per workload. Each lever is priced on what the previous one left, so the four savings always add up to the total and nothing is counted twice.

| Order | Lever | Why here |
|---|---|---|
| 1 | Cheaper model | It changes every price that follows |
| 2 | Routing | It decides which models carry the traffic |
| 3 | Prompt caching | It needs the final model's cache price and minimum length |
| 4 | Batch | It is a discount on the final token bill |
| shown apart | Meterline commitment | 20% off what is left. It is a sales offer, so it is never in the headline, and only a large, steady bill sees it |

- **Choosing a model.** Among current models that meet the quality choice, take the one with the lowest bill after all discounts, the same figure the table on the page shows. Prices within 5% count as equal, and then the better group wins, then the better score on the same benchmark. We advise it only if it is below today's bill and saves at least 5% and $1. If the new model pays off only with its discounts on, the page says so. Otherwise we say to keep the current one. A current model that is below the chosen quality gets no such protection: we replace it as soon as one that meets the quality costs no more than today's bill. Only when all of those cost more do we keep it, and then the headline says that the quality is not met.
- **Routing: 30% to a model one level down.** This is our assumption. RouteLLM (https://arxiv.org/abs/2406.18665) reports cost cuts of more than two times in some cases, which needs a larger share, so 30% is on the careful side. We never do it for work that must stay frontier, and skip it when the visitor accepts the cheapest group, since everything already goes there.
- **Caching depends on traffic.** A cache expires after minutes. With requests spread randomly over the month, the chance that the cache is still warm is `1 - e^(-requests per minute x lifetime)`. Rare requests pay the write price and save nothing, and then we do not suggest caching. If caching is already on, that extra is part of today's bill and the advice is to switch it off.
- **Caching that is already on.** Google, DeepSeek, Groq, Together and OpenAI's older models reuse a repeated start of the prompt without being asked. That discount is part of today's bill, not a saving we claim. Anthropic, Mistral and GPT-6 need a change in the request, so there it is a lever. GPT-6 does cache by default, but up to the newest message, so a fixed start with a changing end usually does not match. That is the default, not a guarantee, and we could not test it with a real key.
- **Batch and cache together** only where the provider publishes a price for that. Groq says they do not combine, so each waiting request gets the cheaper of the two.
- **DeepSeek at its average hour.** It charges double in 35 of the 168 hours of a week. The engine assumes even traffic everywhere, so it uses the average, 60.4% of the peak price.
- **No commitment for a small or uneven bill.** Someone who commits and then uses less than 80% of it pays more than list price. So `commitmentOffer` in `cost.ts` gives the 20% only when the bill is at least $2,000 a month and at least 80% of it is steady. Steady work is the share of requests that cannot wait, in workloads with at least 4,380 requests a month, about one every ten minutes. The 80% follows from the discount. The $2,000 and the 4,380 are our own choices; $2,000 is the smallest bill of the buyer in [GTM.md](GTM.md). The bill after our advice is checked again, because good advice can leave too little to commit to. The weak point: the form does not ask how use changes from month to month, so someone with large swings can still pass. The page tells them not to commit. When the saving is over $1,000 a month but the discount does not fit, the page offers a call about Meterline's routing gateway instead and says why there is no discount.

## Why this stack

- **React and Vite.** The form has repeating rows, live validation and shared state, which React handles well. There is one page and one shared-report page, so a full framework would add more than it gives.
- **Cloudflare Workers with D1.** The page, API and database are one deployment with a free tier, and local development runs the same runtime without an account.
- **Hono** for routing, **Zod** for one schema used by the form, the API and the AI check.
- **TypeScript everywhere**, so the browser and the server share one engine.

## Keeping AI cost and delay bounded

| Limit | Value | When it is reached |
|---|---|---|
| Text length | 2,000 characters | Refused before any call |
| Per visitor | 10 an hour | "Fill in the form below instead" |
| Everyone together | 300 a day | The same message; the calculator keeps working |
| Output | 2,048 tokens | The answer fails validation and the form is used |
| Time | 12 seconds | The same |

Worst case at paid prices: 300 x (about 3,500 input tokens x $0.30 + 2,048 output tokens x $2.50) per million = **$1.85 a day**, under the $5 limit. The key runs on Google's free tier without billing, so today the real cost is zero. The counter goes up before the call, in one database statement, so many requests at once cannot pass the cap.

## Abuse and privacy

- Sign-ups: 5 an hour per visitor. Email: 3 a day per address and 90 a day in total, so the form cannot flood someone's inbox. The email contains nothing the sender typed.
- Counters store a salted hash of the IP address, with a salt that changes daily, and for the email limit a salted hash of the email address. They are deleted after two days.
- A report is stored as it was calculated, with the date of the rules (`RULES` in `src/engine/cost.ts`). The shared page always shows when it was made. If the rules have changed since, it leaves out today's scores, notes and assumptions, because the report was not made with them.
- Public pages read only the `reports` table. Email and company are in `leads`. Workload names are dropped before saving, because people type client names there.
- If a limit is reached or email fails, the visitor is told so. We never say "sent" to a person when it was not. The one exception is meant for bots: whoever fills the hidden field is told "sent", and nothing is stored.

## The preview picture

The free Workers plan allows about 10 ms of CPU per request, which is too little for the usual tools that draw a page as an image. So `scripts/og_sprites.py` draws the words and digits once, and the Worker copies them into a 16-colour PNG. Pictures never change, so they are cached for a year.

## What would change at 10,000 reports a day

1. The free tier allows 100,000 D1 row writes a day. Each report writes a counter twice and one row, plus sign-ups, so 10,000 reports fit. The 5,000-a-day report cap in `worker/config.ts` has to be raised.
2. The 300-a-day AI cap would be too low. I would move to a paid key with a budget alarm, and store answers for repeated descriptions.
3. The two shared counters become hot rows. I would move them to a Durable Object.
4. Sending email inside the request would become slow. I would put it on a queue with retries.
5. Prices are typed in by hand. At that size I would add a daily job that compares the official pages with `models.ts` and opens an issue when they differ.
