import { useEffect, useMemo, useRef, useState } from "react";
import { analyse } from "../engine/cost";
import { MAX_LINES, type DraftLine } from "../shared/schema";
import { exampleLines, loadLines, saveLines } from "../shared/storage";
import { Intake } from "./Intake";
import { LineForm } from "./LineForm";
import { Results } from "./Results";
import { Save } from "./Save";
import { SharedReport } from "./SharedReport";

const browserStore = (): Storage => window.localStorage;
const newLine = (): DraftLine => ({ ...(exampleLines()[0] as DraftLine), id: crypto.randomUUID(), label: "New workload" });

function Calculator() {
  const [lines, setLines] = useState<DraftLine[]>(() => loadLines(browserStore));
  const [shown, setShown] = useState(false);
  const [replaced, setReplaced] = useState<DraftLine[] | null>(null);
  const results = useRef<HTMLElement>(null);
  const formTitle = useRef<HTMLHeadingElement>(null);
  const report = useMemo(() => (shown ? analyse(lines) : null), [shown, lines]);

  useEffect(() => saveLines(browserStore, lines), [lines]);
  useEffect(() => { if (shown) results.current?.focus(); }, [shown]);

  return (
    <main>
      <h1>Is your LLM bill bigger than it needs to be?</h1>
      <p className="lead">Tell us what you run. We price it on current models from seven providers and show what to change first.</p>
      <Intake onLines={(next) => { setShown(false); setReplaced(lines); setLines(next); }}
        onUndo={replaced && (() => { setLines(replaced); setReplaced(null); formTitle.current?.focus(); })} />
      <form onSubmit={(e) => { e.preventDefault(); setShown(true); results.current?.focus(); }}>
        <h2 className="step" ref={formTitle} tabIndex={-1}>Or fill it in yourself</h2>
        {lines.map((l, i) => (
          <LineForm key={l.id} line={l} index={i} canRemove={lines.length > 1}
            onChange={(next) => setLines((all) => all.map((x) => (x.id === l.id ? next : x)))}
            onRemove={() => { setLines((all) => all.filter((x) => x.id !== l.id)); formTitle.current?.focus(); }} />
        ))}
        <div className="actions">
          <button type="submit" className="primary">Show my savings</button>
          {lines.length < MAX_LINES && <button type="button" onClick={() => setLines((all) => [...all, newLine()])}>Add another workload</button>}
        </div>
      </form>
      {report && (
        <section ref={results} tabIndex={-1} className="results" aria-label="Your results">
          <Results report={report}><Save key={JSON.stringify(lines)} report={report} lines={lines} /></Results>
        </section>
      )}
    </main>
  );
}

export function App() {
  const shared = /^\/r\/([^/]+)\/?$/.exec(window.location.pathname)?.[1];
  return (
    <>
      <header className="top"><a className="logo" href="/">Downshift</a><span className="hint">Free. No login.</span></header>
      {shared ? <SharedReport id={shared} /> : <Calculator />}
      <footer><p className="hint">Meterline is a fictional company. This app was built for a hiring assignment.</p></footer>
    </>
  );
}
