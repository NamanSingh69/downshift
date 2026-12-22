import type { ZodType } from "zod";
import { apiError } from "../shared/api";

export type Result<T> = { ok: true; data: T } | { ok: false; message: string; status: number };

const OFFLINE = "We could not reach the server. Check your connection and try again.";

/** Every failure comes back as a sentence the page can show. */
export async function call<T>(path: string, schema: ZodType<T> | null, body?: unknown, timeoutMs = 15_000): Promise<Result<T>> {
  try {
    const res = await fetch(path, {
      ...(body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json: unknown = await res.json();
    if (!res.ok) {
      const e = apiError.safeParse(json);
      return { ok: false, status: res.status, message: e.success ? e.data.error : OFFLINE };
    }
    if (!schema) return { ok: true, data: json as T };
    const parsed = schema.safeParse(json);
    return parsed.success ? { ok: true, data: parsed.data } : { ok: false, status: 0, message: OFFLINE };
  } catch {
    return { ok: false, status: 0, message: OFFLINE };
  }
}
