import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { COMMITMENT_DISCOUNT, commitmentOffer } from "../engine/cost";
import type { Report } from "../engine/types";
import { SPEND_BANDS, leadResponse, reportCreated, type LeadRequest } from "../shared/api";
import type { DraftLine } from "../shared/schema";
import { EFFICIENT_BELOW, LARGE_FROM } from "../shared/thresholds";
import { call } from "./api";
import { usd } from "./labels";
import { postText } from "./post";

type Kind = LeadRequest["kind"];

export function Save({ report, lines }: { report: Report; lines: DraftLine[] }) {
  const id = useId();
  const offer = commitmentOffer(report);
  /** Nothing to save and no offer. A team that cannot switch has little to save, and is the one the offer is for. */
  const small = report.monthlySavings < EFFICIENT_BELOW && offer.instead === null;
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [wantsCall, setWantsCall] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const saved = useRef<string | null>(null);
  const outcome = useRef<HTMLParagraphElement>(null);
  // The form disappears after a sign-up, so the keyboard moves to the message that replaces it.
  useEffect(() => { if (done) outcome.current?.focus(); }, [done]);

  /** Saves once per report, however many buttons need the link. */
  async function ensureSaved(): Promise<string | null> {
    if (saved.current) return saved.current;
    const res = await call("/api/reports", reportCreated, { lines });
    if (!res.ok) { setError(res.message); return null; }
    saved.current = res.data.id;
    setLink(`${window.location.origin}/r/${res.data.id}`);
    return res.data.id;
  }

  async function run(action: () => Promise<void>): Promise<void> {
    if (busy) return;
    setBusy(true);
    setError(null);
    await action();
    setBusy(false);
  }

  const share = () => run(async () => {
    const reportId = await ensureSaved();
    if (!reportId) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/r/${reportId}`);
      setCopied(true);
    } catch { /* clipboard blocked: the link is shown for copying by hand */ }
  });

  const signUp = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string): string | undefined => String(form.get(name) ?? "").trim() || undefined;
    void run(async () => {
      const reportId = await ensureSaved();
      if (!reportId) return;
      const kind: Kind = small ? "alert" : wantsCall ? "call" : "report";
      const res = await call("/api/leads", leadResponse, { reportId, kind, email: text("email"), company: text("company"), role: text("role"), spendBand: text("spendBand"), website: text("website") });
      if (!res.ok) return setError(res.message);
      const next = { alert: "Your address is on the price news list. We have not started sending that news yet.", call: "Meterline will write to you to find a time.", report: "" }[kind];
      setDone([res.data.emailed ? "Sent. Check your inbox for the link." : "Saved. We could not send an email right now, so please copy the link above.", next].filter(Boolean).join(" "));
    });
  };

  const post = link && `https://x.com/intent/post?${new URLSearchParams({ text: postText(report), url: link })}`;

  return (
    <>
      {offer.instead !== null && (
        <aside className="card meterline">
          <h3>Can't switch models? Save {usd(offer.instead)} a month anyway</h3>
          <p>Meterline sells committed API capacity at a flat 20% below list price, for the models you already run. {offer.extra !== null ? <>If you do make the changes above, the same 20% takes another {usd(offer.extra)} a month off.</> : <>If you do make the changes above, do not commit: what is left of the bill is too small or too uneven.</>} None of this is in the numbers at the top.</p>
          <p>It pays off only while you use more than {Math.round((1 - COMMITMENT_DISCOUNT) * 100)}% of what you commit to. Below that, list price is cheaper.</p>
          <a className="button" href={`#${id}-save`} onClick={() => setWantsCall(true)}>Talk to Meterline</a>
        </aside>
      )}
      {offer.instead === null && report.monthlySavings > LARGE_FROM && (
        <aside className="card meterline">
          <h3>Want help saving this {usd(report.monthlySavings)} a month?</h3>
          <p>Meterline also runs a gateway that sends each request to the cheapest model that can handle it. We do not offer you its {Math.round(COMMITMENT_DISCOUNT * 100)}% discount for committed capacity here, because this bill is too small or too uneven for it.</p>
          <a className="button" href={`#${id}-save`} onClick={() => setWantsCall(true)}>Talk to Meterline</a>
        </aside>
      )}
      <section className="card" id={`${id}-save`} aria-labelledby={`${id}-t`}>
        <h3 id={`${id}-t`}>{small ? "Join the price news list" : "Keep or share this report"}</h3>
        <div className="actions">
          <button type="button" onClick={() => void share()} aria-disabled={busy}>{copied ? "Link copied" : "Copy a public link"}</button>
          {post && <a className="button" href={post} target="_blank" rel="noreferrer">Post on X</a>}
        </div>
        {link && <p><a href={link}>{link}</a></p>}
        <p className="hint">The public page shows models, volumes and savings. It never shows your email, your company or the names you gave your workloads.</p>
        <p role="status" ref={outcome} tabIndex={-1} className={done ? "note" : "sr"}>{done}</p>
        {!done && (
          <form onSubmit={signUp} className="lead">
            <div className="grid">
              <div className="field"><label htmlFor={`${id}-e`}>Email</label><div className="box"><input id={`${id}-e`} name="email" type="email" required maxLength={254} autoComplete="email" /></div></div>
              <div className="field"><label htmlFor={`${id}-c`}>Company <span className="hint">optional</span></label><div className="box"><input id={`${id}-c`} name="company" maxLength={100} autoComplete="organization" /></div></div>
              <div className="field"><label htmlFor={`${id}-r`}>Role <span className="hint">optional</span></label><div className="box"><input id={`${id}-r`} name="role" maxLength={100} autoComplete="organization-title" /></div></div>
              <div className="field"><label htmlFor={`${id}-b`}>Monthly LLM spend <span className="hint">optional</span></label>
                <select id={`${id}-b`} name="spendBand" defaultValue=""><option value="">Choose</option>{SPEND_BANDS.map((b) => <option key={b}>{b}</option>)}</select></div>
            </div>
            <div className="trap" aria-hidden="true"><label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label></div>
            {!small && <div className="checks"><label><input type="checkbox" checked={wantsCall} onChange={(e) => setWantsCall(e.target.checked)} /> I would like a call with Meterline</label></div>}
            <div className="actions"><button type="submit" className="primary" aria-disabled={busy}>{busy ? "Saving…" : small ? "Join the list" : "Email me this report"}</button></div>
          </form>
        )}
        <p role="alert" className={error ? "error" : "sr"}>{error}</p>
      </section>
    </>
  );
}
