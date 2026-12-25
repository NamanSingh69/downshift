import { useId, useState } from "react";
import { MODELS, getModel } from "../engine/models";
import { QUALITIES, TASKS, type Inferable, type Quality, type Task, type WorkloadLine } from "../engine/types";
import { isExample } from "../shared/basis";
import { MAX_REQUESTS, MAX_TOKENS, type DraftLine } from "../shared/schema";
import { QUALITY_LABEL, TASK_LABEL } from "./labels";

const PROVIDERS = [...new Set(MODELS.map((m) => m.provider))];

const Guess = () => <span className="guess">our guess</span>;

interface NumberFieldProps {
  guessed: boolean; label: string; hint?: string; value: number; min: number; max: number; suffix?: string; onChange: (n: number) => void;
}

/** Keeps what was typed until it is a valid number, so clearing the box never turns into a silent zero. */
function NumberField({ guessed, label, hint, value, min, max, suffix, onChange }: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value.toLocaleString("en-US");
  const n = Number(text.replace(/[,\s]/g, ""));
  const ok = text.trim() !== "" && Number.isInteger(n) && n >= min && n <= max;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{guessed && <Guess />}</label>
      <div className="box">
        <input
          id={id} type="text" inputMode="numeric" autoComplete="off" value={text} aria-invalid={!ok}
          aria-describedby={hint || !ok ? `${id}-h` : undefined}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const next = Number(raw.replace(/[,\s]/g, ""));
            if (raw.trim() !== "" && Number.isInteger(next) && next >= min && next <= max) onChange(next);
          }}
          onBlur={() => { if (ok) setDraft(null); }}
        />
        {suffix && <span aria-hidden="true">{suffix}</span>}
      </div>
      {!ok
        ? <p id={`${id}-h`} className="error">Enter a whole number from {min.toLocaleString("en-US")} to {max.toLocaleString("en-US")}. Still using {value.toLocaleString("en-US")}.</p>
        : hint && <p id={`${id}-h`} className="hint">{hint}</p>}
    </div>
  );
}

interface Props { line: DraftLine; index: number; canRemove: boolean; onChange: (l: DraftLine) => void; onRemove: () => void }

export function LineForm({ line, index, canRemove, onChange, onRemove }: Props) {
  const id = useId();
  const model = getModel(line.modelId);
  /** Editing a value makes it the user's own, so its mark goes away. */
  const set = (patch: Partial<WorkloadLine>): void => onChange({ ...line, ...patch, inferred: line.inferred?.filter((f) => !(f in patch)) });
  const guess = (f: Inferable): boolean => line.inferred?.includes(f) ?? false;
  return (
    <fieldset className="line">
      <legend>Workload {index + 1}</legend>
      {isExample(line) && <p className="hint example">These are example numbers. Replace them with yours.</p>}
      <div className="grid">
        <div className="field">
          <label htmlFor={`${id}-n`}>What is it for?</label>
          <div className="box"><input id={`${id}-n`} type="text" maxLength={60} value={line.label} autoComplete="off"
            onChange={(e) => set({ label: e.target.value })} onBlur={() => { if (!line.label.trim()) set({ label: `Workload ${index + 1}` }); }} /></div>
        </div>
        <div className="field">
          <label htmlFor={`${id}-m`}>Model you use now{guess("modelId") && <Guess />}</label>
          <select id={`${id}-m`} value={line.modelId} onChange={(e) => set({ modelId: e.target.value })}>
            {PROVIDERS.map((p) => (
              <optgroup key={p} label={p}>
                {MODELS.filter((m) => m.provider === p).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}{m.status === "preview" ? " (preview)" : ""}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-t`}>Task{guess("task") && <Guess />}</label>
          <select id={`${id}-t`} value={line.task} onChange={(e) => set({ task: e.target.value as Task })}>
            {TASKS.map((t) => <option key={t} value={t}>{TASK_LABEL[t]}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-q`}>Quality you need{guess("quality") && <Guess />}</label>
          <select id={`${id}-q`} value={line.quality} onChange={(e) => set({ quality: e.target.value as Quality })}>
            {QUALITIES.map((q) => <option key={q} value={q}>{QUALITY_LABEL[q]}</option>)}
          </select>
        </div>
        <NumberField guessed={guess("requestsPerMonth")} label="Requests per month" value={line.requestsPerMonth} min={1} max={MAX_REQUESTS} onChange={(n) => set({ requestsPerMonth: n })} />
        <NumberField guessed={guess("inputTokens")} label="Input tokens per request" hint="1,000 tokens is about 750 English words." value={line.inputTokens} min={1} max={MAX_TOKENS} onChange={(n) => set({ inputTokens: n })} />
        <NumberField guessed={guess("outputTokens")} label="Output tokens per request" value={line.outputTokens} min={0} max={MAX_TOKENS} onChange={(n) => set({ outputTokens: n })} />
        <NumberField guessed={guess("prefixShare")} label="Input that repeats every time" hint="System prompt, examples, shared documents." suffix="%" value={Math.round(line.prefixShare * 100)} min={0} max={100} onChange={(n) => set({ prefixShare: n / 100 })} />
        <NumberField guessed={guess("batchShare")} label="Requests that can wait a day" hint="Nightly jobs, tagging, reports." suffix="%" value={Math.round(line.batchShare * 100)} min={0} max={100} onChange={(n) => set({ batchShare: n / 100 })} />
      </div>
      <div className="checks">
        {model.cache?.automatic
          ? <span className="hint">{model.name} caches repeated input by itself. We count that in today's bill.</span>
          : <label><input type="checkbox" checked={line.alreadyCaching} onChange={(e) => set({ alreadyCaching: e.target.checked })} /> I already use prompt caching{model.provider === "OpenAI" && ", with a breakpoint after the repeated part"}</label>}
        <label><input type="checkbox" checked={line.alreadyBatching} onChange={(e) => set({ alreadyBatching: e.target.checked })} /> I already use batch pricing</label>
        {canRemove && <button type="button" className="quiet" onClick={onRemove}>Remove workload {index + 1}</button>}
      </div>
    </fieldset>
  );
}
