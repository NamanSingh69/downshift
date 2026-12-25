import { inflateSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RULES, analyse } from "../src/engine/cost";
import type { Report, WorkloadLine } from "../src/engine/types";
import { exampleLines } from "../src/shared/storage";
import { LEADS_PER_IP } from "../worker/config";
import { app } from "../worker/index";
import { network } from "../worker/limits";
import { compactUsd } from "../worker/og";
import { post, testEnv } from "./helpers";

const big = (): WorkloadLine[] => exampleLines().map((l) => ({ ...l, modelId: "gpt-6.3-astra", label: "Acme Corp secret bot" }));
type TestEnv = ReturnType<typeof testEnv>;
async function create(env: TestEnv, lines = big()): Promise<string> {
  const res = await app.request("/api/reports", post({ lines }), env);
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}
const lead = (reportId: string, extra = {}) => ({ reportId, kind: "report", email: "ada@acme.example", company: "Acme Corp", ...extra });

afterEach(() => vi.unstubAllGlobals());

describe("reports", () => {
  it("calculates on the server and returns the same numbers as the engine", async () => {
    const env = testEnv();
    const id = await create(env);
    const got = (await (await app.request(`/api/reports/${id}`, {}, env)).json()) as Report;
    expect(got.annualSavings).toBeCloseTo(analyse(big()).annualSavings, 6);
  });
  it("tells when a stored report was made and by which rules", async () => {
    const env = testEnv();
    const got = (await (await app.request(`/api/reports/${await create(env)}`, {}, env)).json()) as { createdAt: number; rules: string };
    expect(Math.abs(Date.now() - got.createdAt)).toBeLessThan(60_000);
    expect(got.rules).toBe(RULES);
  });
  it("keeps which values were our guesses, so a shared report can say so", async () => {
    const env = testEnv();
    const id = await create(env, big().map((l) => ({ ...l, inferred: ["modelId"] })));
    const got = (await (await app.request(`/api/reports/${id}`, {}, env)).json()) as Report;
    expect(got.lines[0]?.line.inferred).toEqual(["modelId"]);
    for (const inferred of [["Acme Corp"], Array(9).fill("modelId")]) {
      expect((await app.request("/api/reports", post({ lines: big().map((l) => ({ ...l, inferred })) }), env)).status).toBe(400);
    }
  });
  it("shows no email, company or workload name anywhere in public", async () => {
    const env = testEnv();
    const id = await create(env);
    expect((await app.request("/api/leads", post(lead(id)), env)).status).toBe(201);
    const wrong = await app.request("/api/leads", post({ ...lead(id), spendBand: null }), env);
    expect(wrong.status).toBe(400);
    expect(((await wrong.json()) as { error: string }).error).not.toMatch(/email/i);
    const mail = await app.request("/api/leads", post({ ...lead(id), email: "nobody" }), env);
    expect(((await mail.json()) as { error: string }).error).toMatch(/email/i);
    for (const path of [`/api/reports/${id}`, `/r/${id}`]) {
      const body = await (await app.request(path, {}, env)).text();
      expect(body).not.toMatch(/acme|ada@/i);
    }
  });
  it("answers 404 for unknown reports", async () => {
    const env = testEnv();
    expect((await app.request("/api/reports/AAAAAAAAAAAA", {}, env)).status).toBe(404);
    expect((await app.request("/r/AAAAAAAAAAAA", {}, env)).status).toBe(404);
    expect((await app.request("/og/AAAAAAAAAAAA.png", {}, env)).status).toBe(404);
  });
  it("rejects an invalid workload", async () => {
    const res = await app.request("/api/reports", post({ lines: [{ ...big()[0], requestsPerMonth: -1 }] }), testEnv());
    expect(res.status).toBe(400);
  });
});

describe("link preview", () => {
  it("puts the saving in the page title and points to its own image", async () => {
    const env = testEnv();
    const id = await create(env);
    const html = await (await app.request(`https://x.test/r/${id}`, {}, env)).text();
    expect(html).toMatch(/<meta property="og:title" content="[^"]*\$[\d,]+[^"]*"/);
    expect(html).toContain(`<meta property="og:image" content="https://x.test/og/${id}.png"`);
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/name="description"/g)).toHaveLength(1);
  });
  it("promises no saving in the title when the model is below the quality that was asked for", async () => {
    const env = testEnv();
    const id = await create(env, big().map((l) => ({ ...l, modelId: "claude-haiku-5-5", quality: "frontier" as const })));
    const html = await (await app.request(`https://x.test/r/${id}`, {}, env)).text();
    expect(html).toMatch(/<title>This LLM setup misses its quality goal<\/title>/);
    expect(html).not.toMatch(/could drop by/);
  });
  it("says in the title when the numbers are guesses or our example", async () => {
    const env = testEnv();
    const title = async (lines: WorkloadLine[]): Promise<string | undefined> => /<title>(.*?)<\/title>/.exec(await (await app.request(`https://x.test/r/${await create(env, lines)}`, {}, env)).text())?.[1];
    expect(await title(big().map((l) => ({ ...l, inferred: ["modelId" as const] })))).toMatch(/^By a rough estimate, this LLM bill could drop by \$[\d,]+ a year$/);
    expect(await title(exampleLines())).toBe("What an LLM setup costs on other models");
    expect(await title(big())).toMatch(/^This LLM bill could drop by/);
  });
  it("sends a link with a slash at the end to the report", async () => {
    const env = testEnv();
    const id = await create(env);
    const res = await app.request(`/r/${id}/`, {}, env);
    expect([res.status, res.headers.get("location")]).toEqual([301, `/r/${id}`]);
  });
  it("draws a valid 1200 by 630 PNG that differs with the figure", async () => {
    const env = testEnv();
    const pngs = [];
    for (const lines of [big(), big().map((l) => ({ ...l, requestsPerMonth: 90_000 }))]) {
      const res = await app.request(`/og/${await create(env, lines)}.png`, {}, env);
      expect(res.headers.get("content-type")).toBe("image/png");
      pngs.push(Buffer.from(await res.arrayBuffer()));
    }
    const [a, b] = pngs as [Buffer, Buffer];
    expect(a.subarray(1, 4).toString()).toBe("PNG");
    expect([a.readUInt32BE(16), a.readUInt32BE(20)]).toEqual([1200, 630]);
    const at = a.indexOf("IDAT");
    expect(inflateSync(a.subarray(at + 4, at + 4 + a.readUInt32BE(at - 4)))).toHaveLength(630 * 601);
    expect(a.equals(b)).toBe(false);
  });
  it("keeps huge figures short enough for the picture", () => {
    expect([19072.4, 103_221.6, 999_999.4, 999_999.9, 1_250_000, 3.2e9, 999_950_000, 999.96e9].map(compactUsd)).toEqual(["$19,072", "$103,222", "$999,999", "$1.0M", "$1.3M", "$3.2B", "$1.0B", "$1.0T"]);
  });
});

describe("sign-up", () => {
  it("stores the lead and sends one email with the link, even if the button is pressed twice", async () => {
    const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetcher);
    const env = testEnv({ RESEND_API_KEY: "k", MAIL_FROM: "Downshift <hi@x.test>" });
    const id = await create(env);
    for (let i = 0; i < 2; i++) expect((await app.request("https://x.test/api/leads", post(lead(id)), env)).status).toBe(201);
    expect(env.DB.all("SELECT * FROM leads")).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const sent = String(fetcher.mock.calls[0]?.[1].body);
    expect(sent).toContain(`https://x.test/r/${id}`);
    expect(sent).not.toContain("Acme");
  });
  it("keeps the lead and tells the truth when email is off or fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
    for (const extra of [{}, { RESEND_API_KEY: "k", MAIL_FROM: "x@x.test" }]) {
      const env = testEnv(extra);
      const res = await app.request("/api/leads", post(lead(await create(env))), env);
      expect(await res.json()).toEqual({ emailed: false });
      const again = await app.request("/api/leads", post(lead(String(env.DB.all("SELECT id FROM reports")[0]?.id))), env);
      expect(await again.json()).toEqual({ emailed: false });
      expect(env.DB.all("SELECT * FROM leads")).toHaveLength(1);
    }
  });
  it("tries the email again on a second sign-up if the first one failed", async () => {
    const env = testEnv({ RESEND_API_KEY: "k", MAIL_FROM: "x@x.test" });
    const id = await create(env);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
    await app.request("/api/leads", post(lead(id)), env);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    expect(await (await app.request("/api/leads", post(lead(id)), env)).json()).toEqual({ emailed: true });
  });
  it("counts one home network as one visitor, also on IPv6", () => {
    expect(network("1.2.3.4")).toBe("1.2.3.4");
    expect(network("2001:db8:1:2:aaaa::1")).toBe(network("2001:0db8:1:2:ffff:1:2:3"));
    expect(network("2001:db8:1:2::1")).not.toBe(network("2001:db8:1:3::1"));
    expect(network("2001:db8::1")).toBe(network("2001:db8:0:0:5::"));
  });
  it("ignores bots that fill the hidden field", async () => {
    const env = testEnv();
    const res = await app.request("/api/leads", post(lead(await create(env), { website: "spam.example" })), env);
    expect(res.status).toBe(201);
    expect(env.DB.all("SELECT * FROM leads")).toHaveLength(0);
  });
  it("limits sign-ups per address and never stores the raw IP", async () => {
    const env = testEnv();
    const id = await create(env);
    for (let i = 0; i < LEADS_PER_IP; i++) await app.request("/api/leads", post(lead(id, { email: `a${i}@x.example` })), env);
    expect((await app.request("/api/leads", post(lead(id, { email: "z@x.example" })), env)).status).toBe(429);
    expect(JSON.stringify(env.DB.all("SELECT * FROM counters"))).not.toContain("1.2.3.4");
  });
});
