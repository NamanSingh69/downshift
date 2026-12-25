import type { ReactNode } from "react";
import { getModel } from "../engine/models";
import { COMMITMENT_DISCOUNT, COMMITMENT_MIN_USD, ROUTED_SHARE, STEADY_FROM, missesQuality } from "../engine/cost";
import { effortNote, tierFor } from "../engine/tiers";
import { LEVERS, type LineResult, type Report, type WorkloadLine } from "../engine/types";
import { notTheirOwn } from "../shared/basis";
import { EFFICIENT_BELOW, isLean, qualityFirst } from "../shared/thresholds";
import { FIELD_LABEL, LEVER_LABEL, TIER_LABEL, percent, usd } from "./labels";

type Sub = "h2" | "h3";

function LeverChart({ report, sub: Sub }: { report: Report; sub: Sub }) {
  const parts = LEVERS.map((k) => ({ key: k, value: report.savings[k] })).filter((p) => p.value >= 0.005);
  if (parts.length === 0) return null;
  const biggest = Math.max(...parts.map((p) => p.value));
  return (
    <section aria-labelledby="levers">
      <Sub id="levers" className="sub">Where the saving comes from</Sub>
      <dl className="levers">
        {parts.map((p) => (
          <div key={p.key}>
            <dt>{LEVER_LABEL[p.key]}</dt>
            <dd><span className="track" aria-hidden="true"><span className={`bar ${p.key}`} style={{ inlineSize: `${(p.value / biggest) * 100}%` }} /></span>
              <b>{usd(p.value)}</b> <span className="hint">{percent(p.value, report.monthlySavings)}</span></dd>
          </div>
        ))}
      </dl>
      <p className="hint">Applied in this order. Each one is priced on what the step before it left, so the parts add up to the total.</p>
    </section>
  );
}

/** Says beside the headline when the numbers under it are our example or our guesses, not the visitor's own bill. */
function Basis({ report, mine }: { report: Report; mine: boolean }) {
  const { examples, guesses } = notTheirOwn(report);
  if (examples.length === report.lines.length) {
    return <p className="basis">This is our built-in example, not {mine ? "your bill. Put your own numbers in the form above and this page updates." : "a real bill."}</p>;
  }
  const named = [...new Set(guesses)].map((f) => FIELD_LABEL[f]).join(", ");
  return (
    <>
      {examples.length > 0 && <p className="basis">{examples.join(", ")} still {examples.length === 1 ? "has" : "have"} our example numbers, so the total is not {mine ? "your bill yet. Replace them in the form above." : "a real bill."}</p>}
      {guesses.length > 0 && <p className="basis">This is a rough estimate. {guesses.length} of the values behind it {guesses.length === 1 ? "is our guess" : "are our guesses"}: {named}.{mine && " Correct the ones marked “our guess” in the form above and this page updates."}</p>}
    </>
  );
}

/** The volumes behind the numbers. The visitor has them in the form; a reader of a shared report has only this. */
function Volumes({ line }: { line: WorkloadLine }) {
  const n = (x: number): string => x.toLocaleString("en-US");
  const waits = line.batchShare > 0 && ` and ${percent(line.batchShare, 1)} of the requests can wait`;
  return <p className="hint">{n(line.requestsPerMonth)} requests a month, each with {n(line.inputTokens)} tokens in and {n(line.outputTokens)} out. {percent(line.prefixShare, 1)} of the input repeats{waits}.</p>;
}

function LineCard({ r, sub: Sub, old, mine: own }: { r: LineResult; sub: Sub; old: boolean; mine: boolean }) {
  const now = getModel(r.line.modelId);
  const next = getModel(r.recommendedModelId);
  const mine = tierFor(now.id, r.line.task);
  const effort = !old && next.id !== now.id && effortNote(next.id, r.line.task);
  return (
    <article className="card">
      <Sub className="sub">{r.line.label}</Sub>
      {!own && <Volumes line={r.line} />}
      <p className="change">
        <span>{now.name} <b>{usd(r.currentCost)}</b></span><span aria-hidden="true">→</span><span className="sr">changes to</span>
        <span>{next.name}{r.routedModelId && <> plus {getModel(r.routedModelId).name} for {Math.round(ROUTED_SHARE * 100)}%</>} <b>{usd(r.optimisedCost)}</b></span>
      </p>
      <p className="reason">{r.reason}</p>
      {!old && [...new Set([now, next, ...(r.routedModelId ? [getModel(r.routedModelId)] : [])])].filter((m) => m.note).map((m) => <p key={m.id} className="hint">{m.name}: {m.note}</p>)}
      {effort && <p className="hint">{next.name}: {effort}</p>}
      <p className="hint">Models that meet your quality choice, with caching and batch used.{!old && " First the cheapest, or a better one within 5% of its price. Then the next cheapest."}</p>
      {!old && <p className="hint swipe">Swipe the table sideways to see the trade-offs.</p>}
      <div className="scroll" tabIndex={0} role="region" aria-label={`Best options for ${r.line.label}`}>
        <table>
          <thead><tr><th scope="col">Model</th><th scope="col">Per month</th><th scope="col">Quality</th>{!old && <th scope="col">Trade-off</th>}</tr></thead>
          <tbody>
            {r.options.map((o) => {
              const m = getModel(o.modelId);
              const t = tierFor(o.modelId, r.line.task);
              return <tr key={o.modelId}><th scope="row">{m.name}<small>{m.provider}</small></th><td>{usd(o.monthlyCost)}</td><td>{TIER_LABEL[o.tier]}</td>
                {!old && <td>{m.id === now.id ? "The model you use now" : `${t.basis}. Yours: ${mine.basis}.`}</td>}</tr>;
            })}
          </tbody>
        </table>
      </div>
    </article>
  );
}

/**
 * "you" for the person who ran it, "they" for people who opened a shared link.
 * An old report was made with other prices or rules, so it shows only what was stored: none of today's scores, notes and assumptions.
 */
export function Results({ report, voice = "you", old = false, children }: { report: Report; voice?: "you" | "they"; old?: boolean; children?: ReactNode }) {
  const small = report.monthlySavings < EFFICIENT_BELOW;
  const lean = isLean(report);
  const weak = missesQuality(report);
  const upgrade = !weak && qualityFirst(report);
  const mine = voice === "you";
  const from = report.lines.map((r) => getModel(r.line.modelId).priceFrom).find(Boolean);
  const Heading = mine ? "h2" : "h1";
  const sub = mine ? "h3" : "h2";
  return (
    <>
      <Heading className="figure">{weak ? `${report.lines.length > 1 ? "Not every model meets" : mine ? "Your model does not meet" : "This model does not meet"} the quality ${mine ? "you" : "they"} chose` : upgrade ? (mine ? "You can get the quality you chose at no extra cost" : "This setup can reach the quality they chose at no extra cost") : lean ? (mine ? "Your setup is already lean" : "This LLM setup is already lean") : small ? "There is little money to save here" : `${mine ? "You" : "They"} could save ${usd(report.annualSavings)} a year`}</Heading>
      <Basis report={report} mine={mine} />
      {weak && <p>Any saving below only makes the present model cheaper. It does not make it good enough.{!old && " The text below names one that is, and its price."}</p>}
      {upgrade && <p>{mine ? "Your" : "The"} present setup does not meet that quality. The change below fixes this and saves {usd(report.monthlySavings)} a month.</p>}
      {small && !weak && !upgrade && <p>We found {usd(report.monthlySavings)} a month. {lean ? "That is probably not worth an engineer's afternoon, so we suggest changing nothing." : "It is a large part of a small bill, so switch only if that is quick to do."}</p>}
      <dl className="headline">
        <div><dt>{from ? `${mine ? "You pay from" : "From"} ${from}` : mine ? "You pay now" : "Now"}</dt><dd>{usd(report.currentMonthly)}<small>a month</small></dd></div>
        <div><dt>{mine ? "You could pay" : "Could be"}</dt><dd className="good">{usd(report.optimisedMonthly)}<small>a month</small></dd></div>
        <div><dt>Saving</dt><dd>{usd(report.monthlySavings)}<small>a month, {percent(report.monthlySavings, report.currentMonthly)}</small></dd></div>
      </dl>
      {!lean && <p>Test before you switch: run about 50 of {mine ? "your" : "the"} real prompts through the new model and compare the answers. Models that think before answering bill that as output, so check the token counts too.</p>}
      <LeverChart report={report} sub={sub} />
      {report.lines.map((r) => <LineCard key={r.line.id} r={r} sub={sub} old={old} mine={mine} />)}
      {children}
      {old ? <p className="hint">This report was made with earlier rules, so today's list of assumptions is not shown: it may not fit these numbers.</p> : <details>
        <summary>What these numbers assume</summary>
        <ul>
          <li>List prices in US dollars, checked on {getModel(report.lines[0]?.line.modelId ?? "gpt-6-luna").checked}. Taxes and private discounts are left out.</li>
          <li>Requests arrive evenly through the month. If yours are rare, caching helps less, and we count that.</li>
          <li>DeepSeek costs half outside its peak hours. We use the average for even traffic. If you only send during the peak, it costs 1.66 times as much as shown.</li>
          <li>Token counts stay the same after a switch.</li>
          <li>Google, DeepSeek, Groq, Together, GPT-5.4 and GPT-4o mini cache repeated input by themselves, so today's bill already has that discount. It only works if the repeated part is at the start of your prompt.</li>
          <li>GPT-6 is priced without caching unless you say you use it. By default OpenAI caches everything up to the newest message, so a fixed start with a changing end is usually paid in full. That is the default, not a guarantee: long chats reuse their earlier turns, and each cache write costs 1.25 times the input price, so your real bill can be lower or higher.</li>
          <li>Quality groups come from public benchmarks where a model has a score. Where it has none, we place it ourselves and the table says so. Classification has no good public benchmark, so we use general ability and set the bar lower below frontier.</li>
          <li>Benchmark scores were mostly measured at each model's highest effort setting, but we price the tokens you typed. Where the general score at the default setting would put a model in a weaker group, the advice says so. For code and agentic work we have no scores at the default setting.</li>
          <li>Routing assumes {Math.round(ROUTED_SHARE * 100)}% of requests are easy enough for a model one level down. We never do that for work that must stay frontier.</li>
          <li>A commitment costs more than list price if you use less than {Math.round((1 - COMMITMENT_DISCOUNT) * 100)}% of it. So we offer Meterline's discount only on a bill of {usd(COMMITMENT_MIN_USD)} a month or more, with at least {Math.round((1 - COMMITMENT_DISCOUNT) * 100)}% of it from steady work. Steady means requests that cannot wait, in a workload with {STEADY_FROM.toLocaleString("en-US")} or more a month. We do not ask how your use changes from month to month, so if it goes up and down a lot, do not commit.</li>
        </ul>
      </details>}
    </>
  );
}
