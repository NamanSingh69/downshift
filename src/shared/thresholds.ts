import { missesQuality } from "../engine/cost";
import type { Report } from "../engine/types";

/** USD a month. Below this there is little to gain. */
export const EFFICIENT_BELOW = 50;

/** Little to gain, and also a small part of the bill. A $40 bill that could be $1 is small, but not lean. */
export const isLean = (r: Report): boolean => !missesQuality(r) && r.monthlySavings < EFFICIENT_BELOW && r.monthlySavings < r.currentMonthly * 0.1;
