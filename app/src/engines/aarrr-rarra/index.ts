// AARRR-RARRA engine entry point. Pure: typed rows and options in, RunResult out. No I/O, no clock.

import { RESULT_SCHEMA_VERSION } from "../../version.ts";
import { parseAsOfDate } from "../shared/dates.ts";
import { DEFAULT_CURRENCY, type RunWarning } from "../shared/run-result.ts";
import { buildRow, figuresOf } from "./calculate.ts";
import { type CleanedCohort, cleanRow, hasAnyData } from "./clean.ts";
import { AARRR_ENGINE_VERSION, DEFAULT_WINDOW, RETENTION_WINDOW_DAYS } from "./constants.ts";
import type { AarrrInputRow, AarrrOptions, AarrrRunResult } from "./types.ts";

export type * from "./types.ts";
export { AARRR_ENGINE_VERSION };

// Bad rows never throw. An empty row is skipped. A row that fails F1 or F2 is kept as flagged and
// left out of every figure, with a warning that carries the 1-based data row. A cohort younger than
// the retention window is PARTIAL: counted in the data check, left out of the figures.
export function runAarrrRarra(
  rows: readonly AarrrInputRow[],
  options: AarrrOptions,
): AarrrRunResult {
  const asOfDay = parseAsOfDate(options.asOfDate);
  const window = options.retentionWindow ?? DEFAULT_WINDOW;
  const windowDays = RETENTION_WINDOW_DAYS[window];
  if (windowDays === undefined)
    throw new Error("retentionWindow must be D7, D14, D30, D60 or D90.");

  const cleaned: CleanedCohort[] = [];
  rows.forEach((row, i) => {
    if (!hasAnyData(row)) return;
    cleaned.push(cleanRow(row, i + 1, asOfDay, windowDays));
  });
  const built = cleaned.map(buildRow);

  const warnings: RunWarning[] = [];
  for (const row of built) {
    if (row.flag !== "flagged") continue;
    const where = row.flagFields.length > 0 ? ` (${[...new Set(row.flagFields)].join(", ")})` : "";
    warnings.push({
      row: row.sourceRow,
      message: `Row flagged and left out: ${row.flagReasons.join(", ")}${where}.`,
    });
  }
  const slashDateRows = cleaned.filter((c) => c.slashGuess).length;
  if (slashDateRows > 0) {
    warnings.push({
      row: null,
      message: `${slashDateRows} dates written with slashes were read day first (03/07/2025 is 3 July). If your file writes the month first, correct them before loading.`,
    });
  }

  const figures = figuresOf(built, options, window, windowDays, slashDateRows);
  if (figures.rowsPartial > 0) {
    warnings.push({
      row: null,
      message: `${figures.rowsPartial} cohorts are younger than the ${window} window, so they are left out of every figure and the cohort table shows their size and Activation only.`,
    });
  }
  if (figures.rowsReady === 0 && built.length > 0) {
    warnings.push({ row: null, message: "No row is complete, so there are no figures to show." });
  }

  return {
    engineId: "aarrr-rarra",
    engineVersion: AARRR_ENGINE_VERSION,
    schemaVersion: RESULT_SCHEMA_VERSION,
    asOfDate: options.asOfDate,
    currency: options.currency ?? DEFAULT_CURRENCY,
    inputRowCount: rows.length,
    warnings,
    outputs: { rows: built, figures },
  };
}
