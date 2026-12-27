# Downshift

Downshift tells engineers what their LLM API bill should be. Describe what you run in a sentence or fill in a short form, and it prices the work on 29 models from seven providers (22 of them can be recommended, the rest are previews or older models people still use) and shows which change to make first. It is a free lead tool for Meterline, a fictional company that sells committed API capacity.

**Live site:** https://downshift.namsingh419.workers.dev ([a shared report](https://downshift.namsingh419.workers.dev/r/r4r6scNIVZE2))
**Speed:** PageSpeed Insights on 22 December 2026, phone: performance 100, accessibility 100, best practices 100
**Demo video:** https://downshift.namsingh419.workers.dev/demo.mp4 (76 seconds, captions, no sound)

| | |
|---|---|
| ![The form with the built-in example, and the box for a sentence](docs/screens/form.png) | ![Results with the saving split by cause](docs/screens/results-light.png) |
| ![A shared report on a phone](docs/screens/shared-phone.png) | ![The preview picture of a shared link](docs/screens/preview.png) |

## Quick start

You need Node 22.19 or newer.

```bash
npm install
npm run dev     # http://localhost:8787, with a local database
npm run ci      # lint, type-check, tests, build
```

`python scripts/screens.py <address>` takes the pictures above again. It needs Playwright for Python and saves one report on that site.

Everything works without keys except reading a sentence and sending email. For those, create a file `.dev.vars` (it is ignored by git):

| Variable | Needed for | Without it |
|---|---|---|
| `GEMINI_API_KEY` | Reading a description | The page asks you to use the form |
| `RESEND_API_KEY`, `MAIL_FROM` | Emailing the report link | The sign-up is saved and the page says no email was sent |
| `IP_SALT` | Any long random text. Makes the stored visitor hashes hard to reverse | Hashes are weaker |

## Deploy

```bash
npx wrangler login
npx wrangler d1 create downshift          # copy the id into wrangler.jsonc
npx wrangler d1 migrations apply DB --remote
npx wrangler secret put GEMINI_API_KEY    # repeat for the others you use
npm run build && npx wrangler deploy
```

## Decisions

1. **The language model only fills in the form. It never touches a price.** One call turns a sentence into fields; ordinary code calculates everything. The cost is that the text box cannot answer questions. The gain is that the same input always gives the same bill, and guessed values are marked before any number appears. The marks are not complete: the two "I already use" boxes never get one, so check those yourself.
2. **Four separate levers on one running total, not one blended "savings score".** Each lever is priced on what the last one left, so the parts add up and nothing is sold twice. The cost is that the order matters, so caching looks small after a big model change. The order and the reasons are in [ARCHITECTURE.md](ARCHITECTURE.md).
3. **Meterline's 20% discount is kept out of the headline.** Adding it would make every result look better. But this page only works if engineers trust it, and a hidden sales discount is the fastest way to lose them.
4. **Quality comes from public benchmarks with fixed cut-offs, not from the seller's opinion.** The cost is false precision near a cut-off, and some models have no score. [MODEL_TIERS.md](MODEL_TIERS.md) lists every score and every place where we used our own judgement.
5. **Cloudflare Workers with a small Vite app, not a full framework.** One free deployment holds the page, the API and the database. The cost is a 10 ms processor limit per request, which is why the preview picture is put together from ready-made letters instead of being rendered from a page.

## What it does not do yet

- **The live site does not send the report by email.** The code is written and tested ([worker/mail.ts](worker/mail.ts), Resend), but Resend only writes to strangers from a verified domain, and this project has none. A sign-up is saved, and the page says that no email was sent and to copy the link. To switch it on: verify a domain, then set `RESEND_API_KEY` and `MAIL_FROM`.
- The price news list only stores addresses. No news is sent yet.
- Prices are updated by hand. Each one has a source and a date in [PRICING_SOURCES.md](PRICING_SOURCES.md).
- Usage events for [METRICS.md](METRICS.md) are planned, not built.

## More

[Architecture](ARCHITECTURE.md) · [Prompts](PROMPTS.md) · [Tests](TESTS.md) · [Go-to-market](GTM.md) · [Unit economics](UNIT_ECONOMICS.md) · [Landing copy](LANDING_COPY.md) · [Customer conversations](CUSTOMER_CONVERSATIONS.md) · [Public evidence](PUBLIC_EVIDENCE.md) · [Build log](BUILD_LOG.md) · [Retro](RETRO.md)
