// RACE engine entry point. Pure: typed rows and options in, RunResult out. No I/O, no clock.

import { RESULT_SCHEMA_VERSION } from "../../version.ts";
import { dayNumberToIso, parseDateCell } from "../shared/dates.ts";
import { DEFAULT_CURRENCY, type RunWarning } from "../shared/run-result.ts";
import { buildRow, summarise } from "./calculate.ts";
import { cleanRow } from "./clean.ts";
import { CHANNEL_OPTIONS, RACE_ENGINE_VERSION } from "./constants.ts";
import { buildDashboard } from "./dashboard.ts";
import type {
  RaceCleanedFields,
  RaceInputRow,
  RaceOptions,
  RaceRow,
  RaceRunResult,
} from "./types.ts";

export type * from "./types.ts";
export { CHANNEL_OPTIONS, RACE_ENGINE_VERSION };

// F5: reads every Period as a date when all READY rows allow it. Returns the Period text to show
// for each row (YYYY-MM-DD) and the count of slash dates that were read day first. When any READY
// row has a Period that is not a date, the periods stay as typed and one warning gives the count.
function readPeriods(
  cleaned: readonly RaceCleanedFields[],
  warn: (w: RunWarning) => void,
): { periods: string[]; asDates: boolean } {
  const parsed = cleaned.map((c) => parseDateCell(c.period));
  const notDates = cleaned.filter(
    (c, i) => c.cleanedFlag === "ready" && parsed[i]?.kind !== "date",
  );
  if (notDates.length > 0) {
    warn({
      row: null,
      message: `${notDates.length} periods are not dates, so the trend lists the periods as typed, in order of first appearance.`,
    });
    return { periods: cleaned.map((c) => c.period), asDates: false };
  }
  let ambiguous = 0;
  const periods = cleaned.map((c, i) => {
    const p = parsed[i];
    if (p?.kind !== "date") return c.period;
    if (p.dayFirstGuess) ambiguous += 1;
    return dayNumberToIso(p.day);
  });
  if (ambiguous > 0) {
    warn({
      row: null,
      message: `${ambiguous} dates written with slashes, such as 07/04/2024, were read as day/month/year.`,
    });
  }
  return { periods, asDates: true };
}

// Bad rows never throw. A row with a blank Period is skipped, a row missing Reach, Interactions or
// Macro-Conv is kept as flagged and left out of the READY aggregates, as the sheet does. Both are
// reported in warnings with the 1-based data row number. Any channel name is accepted (F4).
export function runRace(rows: readonly RaceInputRow[], options: RaceOptions): RaceRunResult {
  const warnings: RunWarning[] = [];
  const warn = (w: RunWarning) => {
    warnings.push(w);
  };
  const cleaned: RaceCleanedFields[] = [];
  const sourceRows: number[] = [];

  rows.forEach((input, index) => {
    const sourceRow = index + 1;
    const c = cleanRow(input, sourceRow, warn);
    if (c === null) return;
    cleaned.push(c);
    sourceRows.push(sourceRow);
  });

  const { periods, asDates } = readPeriods(cleaned, warn);
  const out: RaceRow[] = cleaned.map((c, i) =>
    buildRow({ ...c, period: periods[i] ?? c.period }, sourceRows[i] ?? i + 1),
  );

  const summary = summarise(out);
  return {
    engineId: "race",
    engineVersion: RACE_ENGINE_VERSION,
    schemaVersion: RESULT_SCHEMA_VERSION,
    asOfDate: options.asOfDate,
    currency: options.currency ?? DEFAULT_CURRENCY,
    inputRowCount: rows.length,
    warnings,
    outputs: {
      rows: out,
      summary,
      dashboard: buildDashboard(out, summary, options.targets ?? {}, asDates),
    },
  };
}
