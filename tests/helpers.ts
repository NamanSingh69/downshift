import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { Db, Env } from "../worker/env";

/** Real SQLite with the real migration, behind the small part of the D1 interface we use. */
export function testDb(): Db & { all: (sql: string) => Record<string, unknown>[] } {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0001_init.sql", "utf8"));
  return {
    prepare: (sql) => ({
      bind: (...args) => {
        const values = args as SQLInputValue[];
        return {
          first: async <T>() => (db.prepare(sql).get(...values) ?? null) as T | null,
          run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
        };
      },
    }),
    all: (sql) => db.prepare(sql).all() as Record<string, unknown>[],
  };
}

export const INDEX_HTML = readFileSync("index.html", "utf8");

export function testEnv(extra: Partial<Env> = {}): Env & { DB: ReturnType<typeof testDb> } {
  return { DB: testDb(), ASSETS: { fetch: async () => new Response(INDEX_HTML, { headers: { "content-type": "text/html" } }) }, IP_SALT: "test", ...extra } as Env & { DB: ReturnType<typeof testDb> };
}

export const post = (body: unknown, ip = "1.2.3.4"): RequestInit => ({
  method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify(body),
});
