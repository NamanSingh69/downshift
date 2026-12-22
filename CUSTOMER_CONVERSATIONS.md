# Customer conversations

**I did not hold the three conversations this assignment asks for.** Instead I used public accounts by people who pay for LLM APIs. That is weaker evidence: nobody answered my questions, nobody has tried Downshift, and I could not check the figures. An AI assistant found and summarised the posts.

The three closest to the target user are below, in the format the assignment asks for. The full set of six, and one I rejected, is in [PUBLIC_EVIDENCE.md](PUBLIC_EVIDENCE.md). In place of direct quotes, each entry links to the original so you can read the person's own words.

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
- **What they say:** the work needed the strongest model, so the price was accepted. They moved when another provider's model did the job, at roughly a tenth of the cost.
- **Most surprising:** price alone did not cause the move. Quality had to match first.
- **Effect on the product:** supports keeping the "must stay frontier" setting. No change made.

## 3. bob1029, Hacker News

- **Source:** [comment](https://news.ycombinator.com/item?id=50017312), October 2026
- **Role and stage:** developer with personal projects and two clients
- **Spend:** usually under $50 a month, about $400 in a rare month
- **What they say:** prepaid tokens suit uneven use, and being blocked by a limit would cost more than the tokens.
- **Most surprising:** they value never being blocked above a lower price.
- **Effect on the product:** a commitment discount is wrong for this person. Downshift should not push one at a small, uneven bill. Not checked in the app yet.

## What I would ask in a real conversation

1. Does anything call the API on a schedule, and do you know its share of the bill?
2. How would you know a cheaper model is good enough?
3. Would you send this report to anyone, and what would they ask first?
