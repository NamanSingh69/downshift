import { z } from "zod";
import { INFERABLE, type Inferable } from "../src/engine/types";
import { MAX_LINES, draftSchema, lineSchema, type DraftLine } from "../src/shared/schema";
import { INTAKE_TIMEOUT_MS } from "./config";
import { INTAKE_MODEL, RESPONSE_SCHEMA, SYSTEM_PROMPT } from "./prompt";

const percent = z.number().min(0).max(100);
const answerSchema = z.object({
  lines: z
    .array(lineSchema.omit({ id: true, prefixShare: true, batchShare: true }).extend({ prefixPercent: percent, batchPercent: percent, inferred: z.array(z.string()) }))
    .min(1)
    .max(MAX_LINES),
});

const UNITS: Record<string, number> = { k: 1e3, thousand: 1e3, lakh: 1e5, m: 1e6, mn: 1e6, million: 1e6, crore: 1e7, b: 1e9, bn: 1e9, billion: 1e9 };

const MONEY = /(?:[$€£₹]|\b(?:usd|eur|gbp|inr|rs\.?))\s*\d[\d,]*(?:\.\d+)?\s*(?:[a-z]+\b)?|\d[\d,]*(?:\.\d+)?\s*(?:k|thousand|lakh|mn|million|m|crore|bn|billion|b)?\s*(?:dollars?|euros?|pounds?|rupees?|usd|eur|gbp|inr)\b/g;
/** The text gives a figure for some other period, so the volume for a month was worked out, or copied by mistake. */
const OTHER_PERIOD = /\b(?:daily|nightly|hourly|weekly|yearly|annual(?:ly)?)\b|(?:\/|\b(?:per|an?|each|every)\s)\s*(?:day|night|hour|hr|minute|min|second|sec|week|quarter|year)\b/i;

/** Every number written in the text except sums of money, with "40k" and "1.5 million" read as people mean them. */
function numbersIn(text: string): Set<number> {
  const found = text.toLowerCase().replace(MONEY, " ").matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakh|mn|million|m|crore|bn|billion|b)?\b/g);
  return new Set([...found].map(([, digits = "", unit]) => Math.round(Number(digits.replaceAll(",", "")) * (UNITS[unit ?? ""] ?? 1))));
}

/** Checks the model's answer. Returns null when any part of it is not usable: we never repair or half-accept it. */
export function parseIntake(raw: string, userText: string): DraftLine[] | null {
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return null; }
  const answer = answerSchema.safeParse(json);
  if (!answer.success) return null;
  const stated = numbersIn(userText);
  return answer.data.lines.map(({ prefixPercent, batchPercent, inferred, ...line }) => {
    const named = new Set(inferred.map((f) => f.replace("Percent", "Share")));
    // Do not rely on the model's own claim here: nobody states a token count or a share without these words.
    if (!/token/i.test(userText)) named.add("inputTokens").add("outputTokens");
    if (!stated.has(line.requestsPerMonth) || OTHER_PERIOD.test(userText)) named.add("requestsPerMonth");
    if (!/%|percent/i.test(userText)) named.add("prefixShare");
    return draftSchema.parse({
      ...line, id: crypto.randomUUID(), prefixShare: prefixPercent / 100, batchShare: batchPercent / 100,
      inferred: INFERABLE.filter((f: Inferable) => named.has(f)),
    });
  });
}

const geminiReply = z.object({
  candidates: z.array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }) })).min(1),
});

/** The provider refused because of its own quota: until tomorrow, or only for this minute. */
export type Refused = "day" | "minute";

/** One answered call per visitor action. Only a 503 (overloaded, not billed) is tried once more, inside the same time limit. */
export async function readWorkload(text: string, apiKey: string): Promise<DraftLine[] | Refused | null> {
  try {
    const deadline = AbortSignal.timeout(INTAKE_TIMEOUT_MS);
    const call = (): Promise<Response> => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${INTAKE_MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      signal: deadline,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 2_048, responseMimeType: "application/json", responseJsonSchema: RESPONSE_SCHEMA },
      }),
    });
    let res = await call();
    if (res.status === 503) {
      await new Promise((done) => setTimeout(done, 700));
      res = await call();
    }
    if (!res.ok) {
      console.error("intake: provider answered", res.status);
      if (res.status === 429) return (await res.text()).includes("PerDay") ? "day" : "minute";
      return null;
    }
    const reply = geminiReply.safeParse(await res.json());
    const raw = reply.success ? (reply.data.candidates[0]?.content.parts ?? []).map((p) => p.text ?? "").join("") : "";
    const lines = parseIntake(raw, text);
    if (!lines) console.error("intake: answer failed validation");
    return lines;
  } catch (e) {
    console.error("intake: call failed", e instanceof Error ? e.name : "unknown");
    return null;
  }
}
