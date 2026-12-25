import type { Report } from "../engine/types";
import { notTheirOwn } from "../shared/basis";
import { isLean, qualityFirst } from "../shared/thresholds";
import { usd } from "./labels";

/** The suggested post. People see it without the page, so it has to say itself when the numbers are guesses or our example. */
export function postText(report: Report): string {
  const { examples, guesses } = notTheirOwn(report);
  if (examples.length > 0) return "This shows what an LLM setup costs on other models. Check yours:";
  if (qualityFirst(report)) return "We checked what our LLM setup costs. Check yours:";
  if (isLean(report)) return "Our LLM setup turned out to be lean already. Check yours:";
  const saving = `ur LLM bill could drop by ${usd(report.annualSavings)} a year. Check yours:`;
  return guesses.length > 0 ? `By a rough estimate, o${saving}` : `O${saving}`;
}
