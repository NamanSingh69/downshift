# Public evidence

Collected on 23 December 2026 from public posts, with an AI assistant doing the search. **These are not customer conversations.** I did not speak to these people, they have not seen Downshift, and I could not check their figures. No customer conversations have taken place so far. [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) looks at three of the same posts more closely.

Everything below is a summary in my words. Follow the link for the original.

| Who and when | What they say they spend | What they did, or what bothers them |
|---|---|---|
| Steven Acreman, who builds [ThaiPo](https://thaipo.ai/blog/boring-knobs-that-cut-our-llm-bill), Jul 2026 | From about $8.50 a day to under $3 a day on Anthropic | Reworked prompt caching, moved background work to the batch API, and chose a model per task. His cache was hitting about 0.1% of the time at first: prompts under the model's minimum length were billed in full with no error. Background jobs were a quarter of the bill and nobody had noticed. The post also promotes his product. |
| [mmaunder](https://news.ycombinator.com/item?id=51004338), Hacker News, Dec 2026 | Two $200 subscriptions, plus around $5,000 a month | Paid it because the work needed the strongest model. Moved to GPT-6.3 Astra, praises the results, puts the cost at a tenth or less, and is relieved about fewer refusals. |
| [afarah1](https://news.ycombinator.com/item?id=51005059), Hacker News, Dec 2026 | About $2.50 to $40 a month, paid per token | Uses a cheap model for simple tasks and a stronger one for hard tasks. A flat subscription makes no sense at that usage. |
| [bob1029](https://news.ycombinator.com/item?id=50017312), Hacker News, Oct 2026 | Usually under $50 a month, about $400 in a rare month | Prepays for tokens, for personal projects and two clients. Being blocked by a limit would cost more than the tokens do. |
| [jgmedr](https://news.ycombinator.com/item?id=49320369), Hacker News, Aug 2026 | Employer now caps each engineer at $150 a month | Engineers moved to a smaller model. The cap itself costs time, because people tune their setups instead of working. |
| [abuani](https://news.ycombinator.com/item?id=47976869), Hacker News, May 2026 | $200 to $400 a month personally; some colleagues pass $1,000 | Looks at the company's spend about once a month and cannot tell what the biggest users get for it. |

## What it suggests

1. **Caching can fail silently.** Downshift only counts a caching saving when the repeated text is longer than that model's minimum. That rule was in the engine before I read this.
2. **People already mix a cheap and a strong model.** That supports pricing each workload separately, which Downshift does.
3. **Quality comes before price for some.** One person paid thousands because nothing else was good enough. The "must stay frontier" setting is for them.
4. **Background jobs hide.** A question such as "do you run anything on a schedule?" could find spend that people forget. Downshift does not ask this yet. It is an idea to test in a conversation, not a decision.

## Limits

- Six posts are not a sample. People with a dramatic bill post more often.
- Five of the six mostly describe coding tools, or do not say what they build. Downshift is for companies with an LLM feature in their product, and only ThaiPo clearly fits that.
- One popular post about cutting a bill from $420 to $28 is left out: it promotes a reseller and shows no invoice.
