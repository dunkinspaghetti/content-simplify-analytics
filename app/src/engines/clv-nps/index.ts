// CLV-NPS engine entry point. Pure: typed rows and options in, RunResult out. No I/O, no clock.

import { RESULT_SCHEMA_VERSION } from "../../version.ts";
import { parseAsOfDate } from "../shared/dates.ts";
import { DEFAULT_CURRENCY, type RunWarning } from "../shared/run-result.ts";
import {
  applyHealth,
  buildCustomers,
  buildResponses,
  groupFigures,
  npsTrend,
  plannerLines,
  riskMatrix,
} from "./calculate.ts";
import {
  type CleanedCustomer,
  type CleanedResponse,
  cleanCustomer,
  cleanResponse,
  idKey,
} from "./clean.ts";
import {
  CLV_NPS_ENGINE_VERSION,
  type ClvSegment,
  DEFAULT_RECOVERY_RATE,
  SEGMENTS,
} from "./constants.ts";
import type {
  ClvCustomerInputRow,
  ClvGroupFigures,
  ClvNpsOptions,
  ClvNpsRunResult,
  ClvResponseInputRow,
} from "./types.ts";

export type * from "./types.ts";
export { CLV_NPS_ENGINE_VERSION };

// Bad rows never throw. An empty row is skipped, a row with a bad number or segment is kept as
// flagged and left out of every figure (F3), with a warning that carries the 1-based data row.
export function runClvNps(
  customers: readonly ClvCustomerInputRow[],
  responses: readonly ClvResponseInputRow[],
  options: ClvNpsOptions,
): ClvNpsRunResult {
  parseAsOfDate(options.asOfDate);
  const warnings: RunWarning[] = [];
  const warn = (w: RunWarning) => {
    warnings.push(w);
  };
  const recoveryRate = options.recoveryRate ?? DEFAULT_RECOVERY_RATE;

  const cleanedCustomers: CleanedCustomer[] = [];
  customers.forEach((row, i) => {
    const c = cleanCustomer(row, i + 1, warn);
    if (c) cleanedCustomers.push(c);
  });
  const cleanedResponses: CleanedResponse[] = [];
  responses.forEach((row, i) => {
    const c = cleanResponse(row, i + 1, warn);
    if (c) cleanedResponses.push(c);
  });

  const built = buildCustomers(cleanedCustomers);
  const responseRows = buildResponses(cleanedResponses, built.rows);
  const readyRows = built.rows.filter((r) => r.cleanedFlag === "ready");
  const readyResponses = responseRows.filter((r) => r.cleanedFlag === "ready");

  // Segment NPS first, since each row's NPS band reads its own segment (F1) and a segment with no
  // responses has no band (F9).
  const forSegment = <T extends { segment: ClvSegment | null }>(
    list: readonly T[],
    s: ClvSegment,
  ) => list.filter((r) => r.segment === s);
  const segmentNps = {} as Record<ClvSegment, ClvGroupFigures["npsBand"]>;
  for (const s of SEGMENTS) {
    segmentNps[s] = groupFigures([], forSegment(readyResponses, s), recoveryRate).npsBand;
  }
  for (const row of readyRows) if (row.segment) applyHealth(row, segmentNps[row.segment]);

  const overall = groupFigures(readyRows, readyResponses, recoveryRate);
  const segments = {} as Record<ClvSegment, ClvGroupFigures>;
  for (const s of SEGMENTS) {
    const figures = groupFigures(
      forSegment(readyRows, s),
      forSegment(readyResponses, s),
      recoveryRate,
    );
    figures.npsVsOverall =
      figures.nps !== null && overall.nps !== null ? figures.nps - overall.nps : null;
    segments[s] = figures;
  }

  // Run level notes.
  for (const row of built.rows) {
    if (row.cleanedFlag === "flagged") {
      warn({ row: row.sourceRow, message: `Row flagged: ${row.flagReasons.join(", ")}.` });
    }
  }
  for (const row of responseRows) {
    if (row.cleanedFlag === "flagged") {
      warn({ row: row.sourceRow, message: `Response flagged: ${row.flagReasons.join(", ")}.` });
    }
  }
  const repeats = new Set<string>();
  const seen = new Set<string>();
  for (const row of built.rows) {
    if (row.customerId === "") continue;
    const key = idKey(row.customerId);
    if (seen.has(key)) repeats.add(key);
    seen.add(key);
  }
  if (repeats.size > 0) {
    warn({
      row: null,
      message: `${repeats.size} Customer IDs appear on more than one row. The rows are kept apart, since a row may stand for a group of customers.`,
    });
  }
  const ambiguous = cleanedResponses.filter((c) => c.ambiguousDate).length;
  if (ambiguous > 0) {
    warn({
      row: null,
      message: `${ambiguous} dates written with slashes, such as 07/04/2024, were read as day/month/year.`,
    });
  }
  // F11: margins that all look like fractions.
  if (readyRows.length > 0 && readyRows.every((r) => (r.margin ?? 0) <= 1)) {
    warn({
      row: null,
      message:
        "Every margin is 1 or less, so margins look like fractions (0.6 for 60%). Type margins as percents, such as 60.",
    });
  }

  return {
    engineId: "clv-nps",
    engineVersion: CLV_NPS_ENGINE_VERSION,
    schemaVersion: RESULT_SCHEMA_VERSION,
    asOfDate: options.asOfDate,
    currency: options.currency ?? DEFAULT_CURRENCY,
    inputRowCount: customers.length,
    warnings,
    outputs: {
      customers: built.rows,
      responses: responseRows,
      overall,
      segments,
      trend: npsTrend(readyResponses),
      matrix: riskMatrix(readyRows, readyResponses),
      planner: plannerLines(segments),
      recoveryRate,
      segmentsDerived: built.derived,
      segmentCuts: built.cuts,
    },
  };
}
