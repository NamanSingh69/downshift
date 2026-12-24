import { useEffect, useState } from "react";
import { RULES } from "../engine/cost";
import type { StoredReport } from "../engine/types";
import { call, type Result } from "./api";
import { Results } from "./Results";

export function SharedReport({ id }: { id: string }) {
  const [state, setState] = useState<Result<StoredReport> | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    void call<StoredReport>(`/api/reports/${encodeURIComponent(id)}`, null).then((r) => { if (current) setState(r); });
    return () => { current = false; };
  }, [id, attempt]);

  if (!state) return <main aria-busy="true"><p className="lead">Loading the report…</p></main>;
  if (!state.ok) {
    return (
      <main>
        <h1>{state.status === 404 ? "There is no report here" : "The report did not load"}</h1>
        <p className="lead">{state.status === 404 ? "The link may be incomplete. You can still check your own bill." : state.message}</p>
        <div className="actions">
          {state.status !== 404 && <button type="button" onClick={() => { setState(null); setAttempt((n) => n + 1); }}>Try again</button>}
          <a className="button primary" href="/">Check my own bill</a>
        </div>
      </main>
    );
  }
  return <SharedPage report={state.data} />;
}

export function SharedPage({ report }: { report: StoredReport }) {
  const made = new Date(report.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <main className="shared">
      <p className="hint">Someone shared this LLM cost report with you. It was made on {made}. Prices and our rules may have changed since.</p>
      <Results report={report} voice="they" old={report.rules !== RULES} />
      <section className="card cta">
        <h2>What should your bill be?</h2>
        <p>Describe your setup in a sentence and get the same breakdown. Free, no login.</p>
        <a className="button primary" href="/">Check my own bill</a>
      </section>
    </main>
  );
}
