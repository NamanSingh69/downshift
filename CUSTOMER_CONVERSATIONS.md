# Customer conversations

**No customer conversations have taken place yet.** Nothing here has been tested on a real buyer. What follows instead are three public accounts from people paying for LLM APIs. Each is summarised from its linked source, with what it means for the product. These are published accounts, not live interviews, and the figures are the authors' own.

An AI assistant helped find and summarise them. All six accounts, and one rejected, are in [PUBLIC_EVIDENCE.md](PUBLIC_EVIDENCE.md).

## 1. Steven Acreman, ThaiPo

- **Source:** [his blog post](https://thaipo.ai/blog/boring-knobs-that-cut-our-llm-bill), July 2026
- **Role and stage:** the one developer who designs, builds and runs the product; live, with free chats
- **Spend:** from about $8.50 a day to under $3 a day on Anthropic, by his account
- **What he says:** caching, batch pricing and a model per task made the difference. Background jobs were a quarter of the bill before he noticed. Prompts below the minimum length got no cache discount, and no error said so.
- **Most surprising:** his cache was switched on and hitting about 0.1% of the time.
- **Effect on the product:** none needed for caching. The engine already ignores a caching saving when the repeated text is below the model's minimum. The background-job point is an open idea, below.

## 2. mmaunder, Hacker News

- **Source:** [comment](https://news.ycombinator.com/item?id=51004338), December 2026
- **Role and stage:** builds signal-processing software and its interfaces; company stage not stated
- **Spend:** two $200 subscriptions plus around $5,000 a month
- **What they say:** the work needed the strongest model, so the price was accepted. They now use GPT-6.3 Astra, call the results spectacular, and put the cost at a tenth or less. Fewer refused requests were a relief as well.
- **Most surprising:** the price is not the first thing they praise. The results are, and then that the model refuses less.
- **Effect on the product:** supports keeping the "must stay frontier" setting. No change made.

## 3. bob1029, Hacker News

- **Source:** [comment](https://news.ycombinator.com/item?id=50017312), October 2026
- **Role and stage:** developer with personal projects and two clients
- **Spend:** usually under $50 a month, about $400 in a rare month
- **What they say:** prepaid tokens suit uneven use, and being blocked by a limit would cost more than the tokens.
- **Most surprising:** they value never being blocked above a lower price.
- **Effect on the product:** a commitment discount is wrong for this person. Since 24 December 2026 Downshift offers none on a bill that is small, or that mostly comes from rare requests or work that can wait. The rule is in [ARCHITECTURE.md](ARCHITECTURE.md). It cannot see month-to-month swings, because the form does not ask for them.

## What I would ask next, in a live conversation

1. Does anything call the API on a schedule, and do you know its share of the bill?
2. How would you know a cheaper model is good enough?
3. Would you send this report to anyone, and what would they ask first?
