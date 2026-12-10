// AIDA engine entry point. Pure: typed rows and options in, RunResult out. No I/O, no clock.

import { RESULT_SCHEMA_VERSION } from "../../version.ts";
import { parseAsOfDate } from "../shared/dates.ts";
import { DEFAULT_CURRENCY, type RunWarning } from "../shared/run-result.ts";
import { buildRows, figuresOf } from "./calculate.ts";
import { type CleanedAida, cleanRow, hasAnyData } from "./clean.ts";
import { AIDA_ENGINE_VERSION } from "./constants.ts";
import type { AidaInputRow, AidaOptions, AidaRunResult } from "./types.ts";

export type * from "./types.ts";
export { AIDA_ENGINE_VERSION };

// Bad rows never throw. An empty row is skipped. A row with a bad or missing answer, or a repeated
// Response ID, is kept as flagged and left out of every figure (F8, F9), with a warning that
// carries the 1-based data row.
export function runAida(rows: readonly AidaInputRow[], options: AidaOptions): AidaRunResult {
  parseAsOfDate(options.asOfDate);
  const warnings: RunWarning[] = [];

  const cleaned: CleanedAida[] = [];
  rows.forEach((row, i) => {
    if (!hasAnyData(row)) return;
    cleaned.push(cleanRow(row, i + 1));
  });

  const built = buildRows(cleaned);
  for (const row of built) {
    if (row.cleanedFlag !== "flagged") continue;
    const where = row.flagFields.length > 0 ? ` (${[...new Set(row.flagFields)].join(", ")})` : "";
    warnings.push({
      row: row.sourceRow,
      message: `Row flagged and left out: ${row.flagReasons.join(", ")}${where}.`,
    });
  }

  const figures = figuresOf(built);
  if (figures.knowledgeUnknownRows > 0) {
    warnings.push({
      row: null,
      message: `${figures.knowledgeUnknownRows} responses have no usable Pre-Engagement Awareness answer, so their Awareness is Findability alone.`,
    });
  }
  if (figures.responses === 0 && built.length > 0) {
    warnings.push({ row: null, message: "No row is complete, so there are no figures to show." });
  }

  return {
    engineId: "aida",
    engineVersion: AIDA_ENGINE_VERSION,
    schemaVersion: RESULT_SCHEMA_VERSION,
    asOfDate: options.asOfDate,
    currency: options.currency ?? DEFAULT_CURRENCY,
    inputRowCount: rows.length,
    warnings,
    outputs: { rows: built, figures },
  };
}
