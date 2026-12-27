import { missesQuality, startsBelow } from "../engine/cost";
import type { Report } from "../engine/types";

/** USD a month. Below this there is little to gain. */
export const EFFICIENT_BELOW = 50;
/** USD a month. From here on a team is worth a call from Meterline, whether or not a commitment fits. */
export const LARGE_FROM = 1_000;

/** The news is the quality, not the money: we keep a model that is too weak, or a good enough one costs about the same. */
export const qualityFirst = (r: Report): boolean => missesQuality(r) || (startsBelow(r) && r.monthlySavings < EFFICIENT_BELOW);

/** Little to gain, and also a small part of the bill. A $40 bill that could be $1 is small, but not lean. */
export const isLean = (r: Report): boolean => !qualityFirst(r) && r.monthlySavings < EFFICIENT_BELOW && r.monthlySavings < r.currentMonthly * 0.1;
