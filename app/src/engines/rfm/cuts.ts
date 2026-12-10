// Cut points for the three score ladders (F3, D-50). Recency keeps the sheet's fixed days. With 30
// or more ready rows the frequency and money cut points come from the customer's own data, else
// the sheet defaults apply. A cut the caller types overrides the computed one.

import type { RunWarning } from "../shared/run-result.ts";
import {
  type CutPoints,
  DATA_CUT_PERCENTILES,
  DEFAULT_THRESHOLDS,
  MIN_ROWS_FOR_DATA_CUTS,
  type RfmThresholds,
} from "./constants.ts";
import type { RfmCutPoints, RfmCutSource } from "./types.ts";

// Sheets PERCENTILE (PERCENTILE.INC): the value at position p * (n - 1) of the sorted list, with a
// straight line between the two neighbours.
export function percentileInc(sorted: readonly number[], p: number): number {
  const position = p * (sorted.length - 1);
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const low = sorted[lower] ?? 0;
  const high = sorted[upper] ?? low;
  return low + (high - low) * (position - lower);
}

function dataCuts(values: readonly number[]): CutPoints {
  const sorted = [...values].sort((a, b) => a - b);
  const [p5, p4, p3, p2] = DATA_CUT_PERCENTILES;
  return [
    percentileInc(sorted, p5),
    percentileInc(sorted, p4),
    percentileInc(sorted, p3),
    percentileInc(sorted, p2),
  ];
}

export interface CutInputs {
  // Total Purchases and Total Revenue of the READY rows.
  purchases: readonly number[];
  revenue: readonly number[];
  typed: Partial<RfmThresholds> | undefined;
}

export function resolveCutPoints(
  { purchases, revenue, typed }: CutInputs,
  warn: (w: RunWarning) => void,
): RfmCutPoints {
  const enough = purchases.length >= MIN_ROWS_FOR_DATA_CUTS;
  const pick = (
    typedCuts: CutPoints | undefined,
    values: readonly number[],
    fallback: CutPoints,
  ): { cuts: CutPoints; source: RfmCutSource } => {
    if (typedCuts) return { cuts: typedCuts, source: "user" };
    if (enough) return { cuts: dataCuts(values), source: "data" };
    return { cuts: fallback, source: "sheet-default" };
  };
  const frequency = pick(typed?.frequency, purchases, DEFAULT_THRESHOLDS.frequency);
  const monetary = pick(typed?.monetary, revenue, DEFAULT_THRESHOLDS.monetary);
  if (
    purchases.length > 0 &&
    !enough &&
    (frequency.source === "sheet-default" || monetary.source === "sheet-default")
  ) {
    warn({
      row: null,
      message: `Only ${purchases.length} customers, so the usual cut points for purchases and money were used. With ${MIN_ROWS_FOR_DATA_CUTS} or more customers they are set from your own data.`,
    });
  }
  return {
    recency: {
      cuts: typed?.recency ?? DEFAULT_THRESHOLDS.recency,
      source: typed?.recency ? "user" : "sheet-default",
    },
    frequency,
    monetary,
  };
}
