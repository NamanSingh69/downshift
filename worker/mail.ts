import type { Env } from "./env";

/** Sends the report link. The text contains nothing the visitor typed, so the form cannot be used to send someone a message. */
export async function sendReportMail(env: Env, to: string, link: string): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.RESEND_API_KEY}` },
      signal: AbortSignal.timeout(8_000),
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [to],
        subject: "Your LLM cost report",
        text: `Here is the report you saved on Downshift:\n\n${link}\n\nAnyone with this link can see the numbers. It does not show your email or company.\n\nIf you did not ask for this, you can ignore it.`,
      }),
    });
    if (!res.ok) console.error("mail: provider answered", res.status);
    return res.ok;
  } catch (e) {
    console.error("mail: call failed", e instanceof Error ? e.name : "unknown");
    return false;
  }
}
