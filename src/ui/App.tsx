import { useEffect, useMemo, useRef, useState } from "react";
import { analyse } from "../engine/cost";
import type { WorkloadLine } from "../engine/types";
import { MAX_LINES } from "../shared/schema";
import { exampleLines, loadLines, saveLines } from "../shared/storage";
import { LineForm } from "./LineForm";
import { Results } from "./Results";

const newLine = (): WorkloadLine => ({ ...(exampleLines()[0] as WorkloadLine), id: crypto.randomUUID(), label: "New workload" });

export function App() {
  const [lines, setLines] = useState<WorkloadLine[]>(() => loadLines(window.localStorage));
  const [shown, setShown] = useState(false);
  const results = useRef<HTMLElement>(null);
  const report = useMemo(() => analyse(lines), [lines]);

  useEffect(() => saveLines(window.localStorage, lines), [lines]);
  useEffect(() => { if (shown) results.current?.focus(); }, [shown]);

  return (
    <>
      <header className="top"><span className="logo">Downshift</span><span className="hint">Free. No login.</span></header>
      <main>
        <h1>Is your LLM bill bigger than it needs to be?</h1>
        <p className="lead">Tell us what you run. We price it on current models from seven providers and show what to change first.</p>
        <form onSubmit={(e) => { e.preventDefault(); setShown(true); results.current?.focus(); }}>
          {lines.map((l, i) => (
            <LineForm key={l.id} line={l} index={i} canRemove={lines.length > 1}
              onChange={(next) => setLines((all) => all.map((x) => (x.id === l.id ? next : x)))}
              onRemove={() => setLines((all) => all.filter((x) => x.id !== l.id))} />
          ))}
          <div className="actions">
            <button type="submit" className="primary">Show my savings</button>
            {lines.length < MAX_LINES && <button type="button" onClick={() => setLines((all) => [...all, newLine()])}>Add another workload</button>}
          </div>
        </form>
        {shown && <section ref={results} tabIndex={-1} className="results" aria-label="Your results"><Results report={report} /></section>}
      </main>
      <footer><p className="hint">Meterline is a fictional company. This app was built for a hiring assignment.</p></footer>
    </>
  );
}
