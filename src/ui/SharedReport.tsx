import { useEffect, useState } from "react";
import type { Report } from "../engine/types";
import { call, type Result } from "./api";
import { Results } from "./Results";

export function SharedReport({ id }: { id: string }) {
  const [state, setState] = useState<Result<Report> | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    void call<Report>(`/api/reports/${encodeURIComponent(id)}`, null).then((r) => { if (current) setState(r); });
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
  return (
    <main className="shared">
      <p className="hint">Someone shared this LLM cost report with you.</p>
      <Results report={state.data} voice="they" />
      <section className="card cta">
        <h2>What should your bill be?</h2>
        <p>Describe your setup in a sentence and get the same breakdown. Free, no login.</p>
        <a className="button primary" href="/">Check my own bill</a>
      </section>
    </main>
  );
}
