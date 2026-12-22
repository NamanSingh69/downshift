import type { Db } from "./env";
import { DAY } from "./config";

/** Counts one use of `key` in the current time window. False once more than `limit` were used. */
export async function allow(db: Db, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const slot = Math.floor(Date.now() / 1000 / windowSeconds) * windowSeconds;
  const row = await db
    .prepare("INSERT INTO counters (key, slot, n) VALUES (?, ?, 1) ON CONFLICT (key, slot) DO UPDATE SET n = n + 1 RETURNING n")
    .bind(key, slot)
    .first<{ n: number }>();
  return row !== null && row.n <= limit;
}

/** One visitor per network: a home connection owns a whole /64 of IPv6 addresses, so only that part counts. */
export function network(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head = "", tail = ""] = ip.split("::");
  const first = head.split(":").filter(Boolean);
  const last = tail.split(":").filter(Boolean);
  const zeros = Array<string>(Math.max(0, 8 - first.length - last.length)).fill("0");
  return [...first, ...zeros, ...last].slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":");
}

/** Salted hash, so counters never hold an IP or email address. */
export async function fingerprint(value: string, salt: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${value}`));
  return [...new Uint8Array(bytes)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function deleteOldCounters(db: Db): Promise<void> {
  await db.prepare("DELETE FROM counters WHERE slot < ?").bind(Math.floor(Date.now() / 1000) - 2 * DAY).run();
}
