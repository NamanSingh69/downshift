/** The part of Cloudflare's D1 interface this app uses. Keeping it small lets the tests run on plain SQLite. */
export interface Db {
  prepare(sql: string): {
    bind(...args: (string | number | null)[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<{ meta: { changes: number } }>;
    };
  };
}

export interface Env {
  DB: Db;
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Without this the text box says it is off and the form still works. */
  GEMINI_API_KEY?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  IP_SALT?: string;
}
