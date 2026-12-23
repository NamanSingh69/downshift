import { afterEach, describe, expect, it, vi } from "vitest";
import { intakeResponse } from "../src/shared/api";
import { DAILY_INTAKE_CAP, INTAKE_PER_IP } from "../worker/config";
import { app } from "../worker/index";
import { parseIntake } from "../worker/intake";
import { post, testEnv } from "./helpers";

const line = {
  label: "Support bot", modelId: "gpt-6.2-sol", requestsPerMonth: 40000, inputTokens: 3000, outputTokens: 300, task: "chat", quality: "good-enough",
  prefixPercent: 70, batchPercent: 0, alreadyCaching: false, alreadyBatching: false, inferred: ["modelId"],
};
const text = "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt.";
const reply = (content: unknown, status = 200): Response =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof content === "string" ? content : JSON.stringify(content) }] } }] }), { status });

afterEach(() => vi.unstubAllGlobals());

describe("checking what the model returns", () => {
  it("accepts a valid answer and converts percentages to shares", () => {
    const [l] = parseIntake(JSON.stringify({ lines: [line] }), text) ?? [];
    expect(l).toMatchObject({ prefixShare: 0.7, batchShare: 0, modelId: "gpt-6.2-sol" });
  });
  it.each([
    ["text that is not JSON", "Sure! Here are your lines"],
    ["a model we do not know", { lines: [{ ...line, modelId: "gpt-99" }] }],
    ["negative requests", { lines: [{ ...line, requestsPerMonth: -5 }] }],
    ["a share above 100%", { lines: [{ ...line, prefixPercent: 140 }] }],
    ["a missing field", { lines: [{ ...line, task: undefined }] }],
    ["no workload at all", { lines: [] }],
    ["too many lines", { lines: Array.from({ length: 9 }, () => line) }],
  ])("rejects %s", (_name, answer) => {
    expect(parseIntake(typeof answer === "string" ? answer : JSON.stringify(answer), text)).toBeNull();
  });
  it("marks token counts as guessed when the user never mentioned tokens, even if the model claims otherwise", () => {
    expect(parseIntake(JSON.stringify({ lines: [line] }), text)?.[0]?.inferred).toEqual(expect.arrayContaining(["modelId", "inputTokens", "outputTokens"]));
    expect(parseIntake(JSON.stringify({ lines: [line] }), `${text} 3000 input tokens`)?.[0]?.inferred).toEqual(["modelId", "prefixShare"]);
  });
  it("marks a volume as guessed when that number is not in the text", () => {
    const guessed = (requestsPerMonth: number, words: string) =>
      parseIntake(JSON.stringify({ lines: [{ ...line, requestsPerMonth }] }), words)?.[0]?.inferred?.includes("requestsPerMonth");
    expect(guessed(200_000, "about 40k chats a month")).toBe(true);
    expect(guessed(40_000, "about 40k calls a month")).toBe(false);
    expect(guessed(120_000, "120,000 requests per month")).toBe(false);
    expect(guessed(1_500_000, "1.5 million calls monthly")).toBe(false);
    expect(guessed(150_000, "5000 documents a night")).toBe(true);
  });
  it("marks the repeated share as guessed unless the user gave a percentage", () => {
    expect(parseIntake(JSON.stringify({ lines: [line] }), text)?.[0]?.inferred).toContain("prefixShare");
    expect(parseIntake(JSON.stringify({ lines: [line] }), "70% of my tokens repeat")?.[0]?.inferred).not.toContain("prefixShare");
  });
});

describe("POST /api/intake", () => {
  const ask = (env: ReturnType<typeof testEnv>, ip?: string) => app.request("/api/intake", post({ text }, ip), env);

  it("returns lines the form can use", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply({ lines: [line] })));
    const res = await ask(testEnv({ GEMINI_API_KEY: "k" }));
    expect(res.status).toBe(200);
    expect(intakeResponse.parse(await res.json()).lines).toHaveLength(1);
  });
  it.each([
    ["the provider fails", async () => reply("{}", 500)],
    ["the call times out", async () => { throw new DOMException("timed out", "TimeoutError"); }],
    ["the answer is invalid", async () => reply({ lines: [{ nope: 1 }] })],
  ])("sends the user to the form when %s", async (_name, fetcher) => {
    vi.stubGlobal("fetch", vi.fn(fetcher));
    const res = await ask(testEnv({ GEMINI_API_KEY: "k" }));
    expect(res.status).toBeGreaterThanOrEqual(422);
    expect(((await res.json()) as { error: string }).error).toMatch(/form below/);
  });
  it("tries once more when the provider is overloaded, and never more than that", async () => {
    const fetcher = vi.fn(async () => reply("{}", 503));
    fetcher.mockImplementationOnce(async () => reply("{}", 503)).mockImplementationOnce(async () => reply({ lines: [line] }));
    vi.stubGlobal("fetch", fetcher);
    expect((await ask(testEnv({ GEMINI_API_KEY: "k" }))).status).toBe(200);
    fetcher.mockClear();
    expect((await ask(testEnv({ GEMINI_API_KEY: "k" }))).status).toBe(422);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it.each([
    ["GenerateRequestsPerDayPerProjectPerModel-FreeTier", /limit for today/],
    ["GenerateRequestsPerMinutePerProjectPerModel-FreeTier", /busy.*minute/],
  ])("names the reason when the provider refuses for its quota %s", async (quotaId, message) => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: { code: 429, details: [{ violations: [{ quotaId }] }] } }), { status: 429 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await ask(testEnv({ GEMINI_API_KEY: "k" }));
    expect(res.status).toBe(503);
    const { error } = (await res.json()) as { error: string };
    expect(error).toMatch(message);
    expect(error).toMatch(/form below/);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("works without a key: says so and calls nobody", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await ask(testEnv())).status).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("stops one address after its hourly limit, and everyone at the daily cap", async () => {
    const fetcher = vi.fn(async () => reply({ lines: [line] }));
    vi.stubGlobal("fetch", fetcher);
    const env = testEnv({ GEMINI_API_KEY: "k" });
    for (let i = 0; i < INTAKE_PER_IP; i++) expect((await ask(env)).status).toBe(200);
    expect((await ask(env)).status).toBe(429);
    for (let i = INTAKE_PER_IP; i < DAILY_INTAKE_CAP; i++) await ask(env, `10.0.${i >> 8}.${i & 255}`);
    expect((await ask(env, "9.9.9.9")).status).toBe(503);
    expect(fetcher).toHaveBeenCalledTimes(DAILY_INTAKE_CAP);
  });
  it("refuses very long text before it reaches the model", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await app.request("/api/intake", post({ text: "a".repeat(2001) }), testEnv({ GEMINI_API_KEY: "k" }))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("marks the volume as a guess when the number in the text was money or a daily figure", () => {
    const guessed = (requestsPerMonth: number, words: string) =>
      parseIntake(JSON.stringify({ lines: [{ ...line, requestsPerMonth }] }), words)?.[0]?.inferred?.includes("requestsPerMonth");
    expect(guessed(40_000, "We spend $40,000 a month on GPT support chats")).toBe(true);
    expect(guessed(40_000, "We spend USD 40k a month on support chats")).toBe(true);
    expect(guessed(40_000, "We pay 40,000 dollars for support chats")).toBe(true);
    expect(guessed(40_000, "We make 40000 requests a day on GPT-6.2 Sol")).toBe(true);
    expect(guessed(40_000, "40k requests/day")).toBe(true);
    expect(guessed(40_000, "40k weekly chats")).toBe(true);
    expect(guessed(40_000, "We spend $900 on 40,000 chats a month")).toBe(false);
  });
});
