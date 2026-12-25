import type { Inferable, Report, WorkloadLine } from "../engine/types";
import { exampleLines } from "./storage";

/** True while a workload still has every number and choice of our example. Its name does not count, because saved reports drop it. */
export function isExample(line: WorkloadLine): boolean {
  const example = exampleLines()[0] as WorkloadLine;
  return (Object.keys(example) as (keyof WorkloadLine)[]).every((k) => k === "id" || k === "label" || line[k] === example[k]);
}

/** What in a report did not come from the visitor: the names of untouched examples, and the fields we guessed. */
export function notTheirOwn(report: Report): { examples: string[]; guesses: Inferable[] } {
  const lines = report.lines.map((r) => r.line);
  return { examples: lines.filter(isExample).map((l) => l.label), guesses: lines.flatMap((l) => l.inferred ?? []) };
}
