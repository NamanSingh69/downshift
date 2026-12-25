import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { ZodType } from "zod";
import { analyse } from "../src/engine/cost";
import type { Report, StoredReport } from "../src/engine/types";
import { intakeRequest, leadRequest, reportRequest } from "../src/shared/api";
import { notTheirOwn } from "../src/shared/basis";
import { isLean, qualityFirst } from "../src/shared/thresholds";
import * as cfg from "./config";
import type { Env } from "./env";
import { readWorkload } from "./intake";
import { allow, deleteOldCounters, fingerprint, network } from "./limits";
import { sendReportMail } from "./mail";
import { compactUsd, previewImage } from "./og";

type Ctx = Context<{ Bindings: Env }>;
export const app = new Hono<{ Bindings: Env }>();

const FORM_BELOW = "Please fill in the form below instead. Everything else works.";
const LIMIT_TODAY = `Reading text has reached its limit for today. ${FORM_BELOW}`;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const ID = "[A-Za-z0-9]{12}";

function newId(): string {
  let id = "";
  while (id.length < 12) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && id.length < 12) id += ALPHABET[b % 62];
  }
  return id;
}

/** The salt changes daily, so a stored counter cannot be linked to the same visitor tomorrow. */
const visitor = (c: Ctx): Promise<string> =>
  fingerprint(network(c.req.header("cf-connecting-ip") ?? "local"), `${c.env.IP_SALT ?? ""}${new Date().toISOString().slice(0, 10)}`);

async function read<T>(c: Ctx, schema: ZodType<T>): Promise<T | null> {
  // Requiring JSON stops other sites from posting to us with a plain HTML form.
  if (!c.req.header("content-type")?.startsWith("application/json")) return null;
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  return parsed.success ? parsed.data : null;
}

async function loadReport(c: Ctx, id: string): Promise<StoredReport | null> {
  const row = await c.env.DB.prepare("SELECT data, created_at FROM reports WHERE id = ?").bind(id).first<{ data: string; created_at: number }>();
  return row ? { ...(JSON.parse(row.data) as Report), createdAt: row.created_at } : null;
}

app.use("*", async (c, next) => {
  await next();
  // Static files get the same policy from public/_headers, which does not cover answers made here.
  c.header("content-security-policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  c.header("x-content-type-options", "nosniff");
  c.header("referrer-policy", "strict-origin-when-cross-origin");
});
app.use("/api/*", bodyLimit({ maxSize: cfg.MAX_BODY_BYTES, onError: (c) => c.json({ error: "That is too much data." }, 413) }));
app.onError((e, c) => {
  console.error("unhandled", e.name, e.message);
  return c.json({ error: "Something broke on our side. Please try again." }, 500);
});

app.post("/api/intake", async (c) => {
  const body = await read(c, intakeRequest);
  if (!body) return c.json({ error: "Please write between 10 and 2,000 characters." }, 400);
  if (!c.env.GEMINI_API_KEY) return c.json({ error: `Reading text is switched off right now. ${FORM_BELOW}` }, 503);
  // Per visitor first, so a blocked visitor cannot use up the shared daily allowance.
  if (!(await allow(c.env.DB, `intake:${await visitor(c)}`, cfg.INTAKE_PER_IP, cfg.HOUR))) {
    return c.json({ error: `You have used this ${cfg.INTAKE_PER_IP} times this hour. ${FORM_BELOW}` }, 429);
  }
  if (!(await allow(c.env.DB, "intake:all", cfg.DAILY_INTAKE_CAP, cfg.DAY))) {
    return c.json({ error: LIMIT_TODAY }, 503);
  }
  const lines = await readWorkload(body.text, c.env.GEMINI_API_KEY);
  if (lines === "day") return c.json({ error: LIMIT_TODAY }, 503);
  if (lines === "minute") return c.json({ error: `Reading text is busy. Try again in a minute. ${FORM_BELOW}` }, 503);
  return lines ? c.json({ lines }) : c.json({ error: `We could not turn that into numbers. ${FORM_BELOW}` }, 422);
});

app.post("/api/reports", async (c) => {
  const body = await read(c, reportRequest);
  if (!body) return c.json({ error: "Some workload values are not valid." }, 400);
  if (!(await allow(c.env.DB, `report:${await visitor(c)}`, cfg.REPORTS_PER_IP, cfg.HOUR))) return c.json({ error: "Too many reports from you this hour. Please try later." }, 429);
  if (!(await allow(c.env.DB, "report:all", cfg.DAILY_REPORT_CAP, cfg.DAY))) return c.json({ error: "We cannot save more reports today." }, 503);
  // Workload names are free text and may hold a company or client name, so they are dropped before saving.
  const report = analyse(body.lines.map((l, i) => ({ ...l, id: String(i + 1), label: `Workload ${i + 1}` })));
  const id = newId();
  await c.env.DB.prepare("INSERT INTO reports (id, created_at, data) VALUES (?, ?, ?)").bind(id, Date.now(), JSON.stringify(report)).run();
  return c.json({ id }, 201);
});

app.get(`/api/reports/:id{${ID}}`, async (c) => {
  const report = await loadReport(c, c.req.param("id"));
  return report ? c.json(report) : c.json({ error: "We have no report at this address." }, 404);
});

app.post("/api/leads", async (c) => {
  const body = await read(c, leadRequest);
  if (!body) {
    const mail = leadRequest.pick({ email: true }).safeParse(await c.req.json().catch(() => null));
    return c.json({ error: mail.success ? "Some details are not valid. Please check the form." : "Please check the email address." }, 400);
  }
  if (body.website) return c.json({ emailed: true }, 201);
  if (!(await allow(c.env.DB, `lead:${await visitor(c)}`, cfg.LEADS_PER_IP, cfg.HOUR))) return c.json({ error: "Too many sign-ups from you this hour. Your link still works." }, 429);
  if (!(await loadReport(c, body.reportId))) return c.json({ error: "We have no report at this address." }, 404);
  const email = body.email.toLowerCase();
  const { meta } = await c.env.DB
    .prepare("INSERT INTO leads (report_id, kind, email, company, role, spend_band, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(body.reportId, body.kind, email, body.company || null, body.role || null, body.spendBand ?? null, Date.now())
    .run();
  if (meta.changes === 0) {
    const known = await c.env.DB.prepare("SELECT emailed FROM leads WHERE report_id = ? AND kind = ? AND email = ?").bind(body.reportId, body.kind, email).first<{ emailed: number }>();
    if (known?.emailed === 1) return c.json({ emailed: true }, 201);
  }
  const mayMail =
    (await allow(c.env.DB, `mail:${await fingerprint(email, c.env.IP_SALT ?? "")}`, cfg.MAILS_PER_RECIPIENT, cfg.DAY)) &&
    (await allow(c.env.DB, "mail:all", cfg.DAILY_MAIL_CAP, cfg.DAY));
  const emailed = mayMail && (await sendReportMail(c.env, email, `${new URL(c.req.url).origin}/r/${body.reportId}`));
  if (emailed) await c.env.DB.prepare("UPDATE leads SET emailed = 1 WHERE report_id = ? AND kind = ? AND email = ?").bind(body.reportId, body.kind, email).run();
  return c.json({ emailed }, 201);
});

app.get(`/og/:file{${ID}\\.png}`, async (c) => {
  const report = await loadReport(c, c.req.param("file").slice(0, 12));
  if (!report) return c.notFound();
  return c.body(await previewImage(isLean(report) ? "lean" : qualityFirst(report) ? "weak" : report.annualSavings), 200, { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" });
});

app.get("/r/:id/", (c) => c.redirect(`/r/${encodeURIComponent(c.req.param("id"))}`, 301));
app.get("/r/:id", async (c) => {
  const id = c.req.param("id");
  const origin = new URL(c.req.url).origin;
  const page = await (await c.env.ASSETS.fetch(new Request(`${origin}/`))).text();
  const report = new RegExp(`^${ID}$`).test(id) ? await loadReport(c, id) : null;
  if (!report) return c.html(page, 404);
  // Only numbers go into the page, so there is nothing to escape.
  const { examples, guesses } = notTheirOwn(report);
  const title = examples.length > 0 ? "What an LLM setup costs on other models" : isLean(report) ? "This LLM setup is already lean" : qualityFirst(report) ? "This LLM setup misses its quality goal"
    : `${guesses.length > 0 ? "By a rough estimate, this" : "This"} LLM bill could drop by ${compactUsd(report.annualSavings)} a year`;
  const description = `Now ${compactUsd(report.currentMonthly)} a month, could be ${compactUsd(report.optimisedMonthly)}. See which changes get there, then check your own bill.`;
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="noindex" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Downshift" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${origin}/r/${id}" />`,
    `<meta property="og:image" content="${origin}/og/${id}.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${title}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${origin}/og/${id}.png" />`,
  ].join("\n    ");
  const html = page.replace(/\s*<meta (?:name="description" content="Describe|property="og:|name="twitter:)[^>]*>/g, "").replace(/<title>.*?<\/title>/s, () => tags);
  return c.html(html, 200, { "cache-control": "public, max-age=300" });
});

app.all("/api/*", (c) => c.json({ error: "Not found." }, 404));

export default { fetch: app.fetch, scheduled: (_event: unknown, env: Env): Promise<void> => deleteOldCounters(env.DB) };
