import { useId, useRef, useState } from "react";
import { MAX_DESCRIPTION, intakeResponse } from "../shared/api";
import type { DraftLine } from "../shared/schema";
import { call } from "./api";

const EXAMPLE = "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

/** `onUndo` puts back the workloads that the last answer replaced. */
export function Intake({ onLines, onUndo }: { onLines: (lines: DraftLine[]) => void; onUndo: (() => void) | null }) {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null);

  async function submit(): Promise<void> {
    if (busy) return;
    if (text.trim().length < 10) return setMessage({ good: false, text: "Write a sentence about what you run first." });
    setBusy(true);
    setMessage(null);
    const res = await call("/api/intake", intakeResponse, { text });
    setBusy(false);
    if (!res.ok) return setMessage({ good: false, text: res.status ? res.message : "We could not reach the server. You can fill in the form below instead." });
    onLines(res.data.lines);
    const n = res.data.lines.length;
    setMessage({ good: true, text: `We filled in ${n} ${n === 1 ? "workload" : "workloads"} below. Check the values marked "our guess", then press Show my savings.` });
  }

  return (
    <form className="card intake" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <label htmlFor={id}>Describe what you run, in your own words</label>
      <textarea ref={box} id={id} rows={3} maxLength={MAX_DESCRIPTION} value={text} placeholder={EXAMPLE} aria-describedby={`${id}-h`} onChange={(e) => setText(e.target.value)} />
      <p id={`${id}-h`} className="hint">Google's Gemini reads this text and may use it to improve its products. Leave out names and anything secret.</p>
      <div className="actions">
        <button type="submit" className="primary" aria-disabled={busy}>{busy ? "Reading…" : "Fill in the form for me"}</button>
        {!text && <button type="button" onClick={() => { setText(EXAMPLE); box.current?.focus(); }}>Use an example</button>}
      </div>
      <p role="status" className={message ? (message.good ? "note" : "error") : "sr"}>{message?.text}</p>
      {message?.good && onUndo && <button type="button" className="quiet undo" onClick={() => { setMessage(null); onUndo(); }}>Undo and bring back what was in the form</button>}
    </form>
  );
}
