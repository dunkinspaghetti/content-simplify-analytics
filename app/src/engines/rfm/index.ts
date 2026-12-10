// RFM engine entry point. Pure: typed rows and options in, RunResult out. No I/O, no clock.

import { RESULT_SCHEMA_VERSION } from "../../version.ts";
import { dayNumberToIso, parseAsOfDate } from "../shared/dates.ts";
import { DEFAULT_CURRENCY, type RunWarning } from "../shared/run-result.ts";
import { cleanRow } from "./clean.ts";
import { RFM_ENGINE_VERSION } from "./constants.ts";
import { resolveCutPoints } from "./cuts.ts";
import { type CleanedEntry, mergeRepeats } from "./merge.ts";
import {
  churnRisk,
  composite,
  healthFlag,
  highIsBetterScore,
  recencyScore,
  rowHealth,
  segmentOf,
} from "./score.ts";
import { buildDashboard, buildPlanner, summarise } from "./summary.ts";
import type { RfmInputRow, RfmOptions, RfmRow, RfmRunResult } from "./types.ts";

export * from "./constants.ts";
export type * from "./types.ts";

// Bad rows never throw. A row with a blank Customer ID is skipped. A row with a bad date (or one
// after the report date), purchase count or revenue is kept as flagged and left out of every
// aggregate, as the sheet does. Repeated Customer IDs become one customer (F5). All of it is
// reported in warnings with the 1-based data row number.
export function runRfm(rows: readonly RfmInputRow[], options: RfmOptions): RfmRunResult {
  const asOfDay = parseAsOfDate(options.asOfDate);
  const warnings: RunWarning[] = [];
  const warn = (w: RunWarning) => {
    warnings.push(w);
  };
  const cleaned: CleanedEntry[] = [];
  let ambiguousDates = 0;

  rows.forEach((input, index) => {
    const sourceRow = index + 1;
    const c = cleanRow(input, sourceRow, asOfDay, warn);
    if (c === null) return;
    if (c.ambiguousDate) ambiguousDates += 1;
    cleaned.push({ cleaned: c, sourceRow });
  });
  const rawRows = cleaned.length;

  if (ambiguousDates > 0) {
    warn({
      row: null,
      message: `${ambiguousDates} dates written with slashes, such as 07/04/2024, were read as day/month/year.`,
    });
  }

  const { entries, mergedRows } = mergeRepeats(cleaned, asOfDay, warn);
  const ready = entries.filter((e) => e.cleaned.cleanedFlag === "ready");
  const cutPoints = resolveCutPoints(
    {
      purchases: ready.map((e) => e.cleaned.totalPurchases ?? 0),
      revenue: ready.map((e) => e.cleaned.totalRevenue ?? 0),
      typed: options.thresholds,
    },
    warn,
  );

  const out: RfmRow[] = entries.map(({ cleaned: c, sourceRow }) => {
    // A date after the report date is flagged and not scored (F4).
    const rScore = c.futureDate ? null : recencyScore(c.daysSince, cutPoints.recency.cuts);
    const fScore = highIsBetterScore(c.totalPurchases, cutPoints.frequency.cuts);
    const mScore = highIsBetterScore(c.totalRevenue, cutPoints.monetary.cuts);
    const total = composite(rScore, fScore, mScore);
    const isReady = c.cleanedFlag === "ready";
    const scored = isReady && rScore !== null && fScore !== null && mScore !== null;
    return {
      sourceRow,
      customerId: c.customerId,
      customerName: c.customerName,
      lastPurchaseDate: c.dateDay === null ? null : dayNumberToIso(c.dateDay),
      totalPurchases: c.totalPurchases,
      totalRevenue: c.totalRevenue,
      aov: c.aov,
      daysSince: c.daysSince,
      rScore,
      fScore,
      mScore,
      composite: total,
      segment: segmentOf(rScore, fScore, mScore),
      churnRisk: churnRisk(rScore),
      cleanedFlag: c.cleanedFlag,
      flagReasons: c.flagReasons,
      // The RFM Scoring tab shows these for READY rows only, where all three scores exist.
      healthFlag: scored ? healthFlag(rScore, fScore, mScore) : null,
      rowHealth: scored ? rowHealth(rScore, fScore, mScore) : null,
    };
  });

  const summary = summarise(out);
  return {
    engineId: "rfm",
    engineVersion: RFM_ENGINE_VERSION,
    schemaVersion: RESULT_SCHEMA_VERSION,
    asOfDate: options.asOfDate,
    currency: options.currency ?? DEFAULT_CURRENCY,
    inputRowCount: rows.length,
    warnings,
    outputs: {
      rows: out,
      summary,
      dashboard: buildDashboard(out, summary, rawRows, mergedRows),
      planner: buildPlanner(summary),
      cutPoints,
    },
  };
}
