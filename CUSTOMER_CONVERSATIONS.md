* Talk 1 — Backend & AI Lead (Seed-Stage B2B Agent Startup) · ~15:30 IST (27 Dec 2026)
   * Sentence: "We thought trimming old tool outputs would save money, and it actually raised our bill because it kept busting our prefix cache."
* Talk 2 — Solo Founder (Document-Processing Micro-SaaS) · ~16:00 IST (27 Dec 2026)
   * Three sentences:
      1. "Routing to the smaller model quietly broke my prompt cache because the minimum token length jumped to 4,096—and the API never threw an error."
      2. "I honestly respect that your tool told me not to commit to a 20% discount at $650 a month. Most calculators just push the upsell."
      3. "Before I touch a cheaper model, I need to see 20 of my own messy PDFs side by side, not a public leaderboard score."
   * What surprised them: Routing a ~3,000-token prompt from a mid-tier model (1,024-token cache floor) to a smaller model (4,096-token floor) silently turned off caching with no error, and they had assumed Batch API and prompt caching stacked across every provider.
* Talk 3 — Engineering Manager (15-Person Compliance & Workflow Platform) · ~18:30 IST (27 Dec 2026)
   * Sentence: "We can't use batch APIs even for overnight jobs because our enterprise contracts don't allow 29-day batch retention."
