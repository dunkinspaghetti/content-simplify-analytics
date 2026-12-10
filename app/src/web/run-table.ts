// The run path shared by CSV, Excel and the manual form. Everything arrives as a text table (first
// row is the header), is checked against the engine's columns, and goes to the engine.

import { aarrrPromptSummary } from "../engines/aarrr-rarra/contract.ts";
import { runAarrrRarra } from "../engines/aarrr-rarra/index.ts";
import type { AarrrInputRow, AarrrRunResult } from "../engines/aarrr-rarra/types.ts";
import { aidaPromptSummary } from "../engines/aida/contract.ts";
import { runAida } from "../engines/aida/index.ts";
import type { AidaInputRow, AidaRunResult } from "../engines/aida/types.ts";
import { clvNpsPromptSummary } from "../engines/clv-nps/contract.ts";
import { runClvNps } from "../engines/clv-nps/index.ts";
import type {
  ClvCustomerInputRow,
  ClvNpsRunResult,
  ClvResponseInputRow,
} from "../engines/clv-nps/types.ts";
import { racePromptSummary } from "../engines/race/contract.ts";
import { runRace } from "../engines/race/index.ts";
import type { RaceInputRow, RaceRunResult, RaceTargets } from "../engines/race/types.ts";
import type { RfmThresholds } from "../engines/rfm/constants.ts";
import { rfmPromptSummary } from "../engines/rfm/contract.ts";
import { runRfm } from "../engines/rfm/index.ts";
import type { RfmInputRow, RfmRunResult } from "../engines/rfm/types.ts";
import type { RunWarning } from "../engines/shared/run-result.ts";
import { buildClvRows, mapClvHeaders } from "./clv-headers.ts";
import { columnsFor, type EngineChoice } from "./columns.ts";
import { todayIso } from "./format.ts";
import { buildRows, mapHeaders } from "./headers.ts";
import { buildRfmRows, mapRfmHeaders } from "./rfm-headers.ts";

export const MAX_ROWS = 5000;

export type RunOutcome =
  | { engine: "race"; result: RaceRunResult }
  | { engine: "rfm"; result: RfmRunResult }
  | { engine: "clv-nps"; result: ClvNpsRunResult }
  | { engine: "aida"; result: AidaRunResult }
  | { engine: "aarrr-rarra"; result: AarrrRunResult };

// Builds the rows for the chosen engine, or throws a message that names the missing columns.
export function rowsFromTable(engine: EngineChoice, table: readonly (readonly string[])[]) {
  const [header, ...body] = table;
  if (!header || body.length === 0) throw new Error("The file needs a header row and data rows.");
  if (body.length > MAX_ROWS) {
    throw new Error(`The file has ${body.length} rows. The limit is ${MAX_ROWS} rows per run.`);
  }
  if (engine === "rfm") {
    const map = mapRfmHeaders(header);
    if (map.missing.length > 0) {
      throw new Error(`Missing required columns: ${map.missing.join(", ")}.`);
    }
    return buildRfmRows(map, body);
  }
  if (
    engine === "clv-nps" ||
    engine === "clv-survey" ||
    engine === "aida" ||
    engine === "aarrr-rarra"
  ) {
    const map = mapClvHeaders(columnsFor(engine), header);
    if (map.missing.length > 0) {
      throw new Error(`Missing required columns: ${map.missing.join(", ")}.`);
    }
    return buildClvRows<ClvCustomerInputRow | ClvResponseInputRow | AidaInputRow | AarrrInputRow>(
      map,
      body,
    );
  }
  const map = mapHeaders(header);
  if (map.missing.length > 0) {
    throw new Error(`Missing required columns: ${map.missing.join(", ")}.`);
  }
  return buildRows(map, body);
}

// The form drops blank rows before the run. This puts the row numbers back to the form's own
// numbering, so "Row 3" in a warning is row 3 on screen. rowMap[i] is the form row of data row i+1.
export function renumberRace(result: RaceRunResult, rowMap: readonly number[]): RaceRunResult {
  const original = (row: number) => rowMap[row - 1] ?? row;
  return {
    ...result,
    warnings: result.warnings.map((w) => (w.row === null ? w : { ...w, row: original(w.row) })),
    outputs: {
      ...result.outputs,
      rows: result.outputs.rows.map((r) => ({ ...r, sourceRow: original(r.sourceRow) })),
    },
  };
}

export interface RunRequest {
  engine: EngineChoice;
  table: string[][];
  currency: string;
  // Set by the form only, see renumberRace.
  rowMap?: number[];
  // The report date. Left out, today's date is used. The example data sets a fixed date.
  asOfDate?: string;
  // True for the built-in example data. The page shows a banner while it is on screen.
  example?: boolean;
  // Notes from the orders shortcut (orders left out), shown with the results ahead of the engine's own.
  notes?: RunWarning[];
  // RFM only: cut points typed on the dashboard. Left out, the engine sets them (F3).
  thresholds?: RfmThresholds;
  // RACE only: targets typed on the dashboard. Left out, there are no targets.
  targets?: RaceTargets;
  // CLV-NPS only: the survey answers table (first row is the header). Left out, there is no survey.
  responses?: string[][];
  // CLV-NPS only: percent of revenue at risk assumed recoverable, typed on the dashboard.
  recoveryRate?: number;
}

// The engine's own count of rows in the file, rows used and rows left out.
function summaryOf({ engine, result }: RunOutcome) {
  return engine === "rfm"
    ? rfmPromptSummary(result)
    : engine === "clv-nps"
      ? clvNpsPromptSummary(result)
      : engine === "aida"
        ? aidaPromptSummary(result)
        : engine === "aarrr-rarra"
          ? aarrrPromptSummary(result)
          : racePromptSummary(result);
}

// Runs in the browser (D-46, D-53): the rows never leave the page. When no row can be used there
// is nothing to show, so it says why in plain words instead of returning empty results.
export function runTable(request: RunRequest): RunOutcome {
  const outcome = runRows(request);
  // ponytail: the result is fresh from the engine, so adding the notes in place is safe.
  if (request.notes?.length) outcome.result.warnings.unshift(...request.notes);
  const { inputRows, usedRows } = summaryOf(outcome);
  if (usedRows === 0) {
    const first = outcome.result.warnings.find((w) => w.row !== null);
    throw new Error(
      `None of the ${inputRows} row${inputRows === 1 ? "" : "s"} in your file could be used.${
        first
          ? ` The first problem is in row ${first.row}: ${first.message.replace(/^\w+ flagged: /, "").replace(/\.$/, "")}.`
          : ""
      } Check that the columns are matched to the right place and that the values are filled in, then try again.`,
    );
  }
  return outcome;
}

function runRows(request: RunRequest): RunOutcome {
  const { engine, table, currency, rowMap, asOfDate, thresholds, targets } = request;
  // The survey file is never run alone: it goes in the request of the customer file.
  if (engine === "clv-survey")
    throw new Error("The survey answers run together with the customers.");
  if (engine === "orders") throw new Error("Orders are added up per customer before the run.");
  const rows = rowsFromTable(engine, table);
  const options = { asOfDate: asOfDate ?? todayIso(), currency };
  if (engine === "clv-nps") {
    const answers = request.responses
      ? (rowsFromTable("clv-survey", request.responses) as ClvResponseInputRow[])
      : [];
    const typed =
      request.recoveryRate === undefined
        ? options
        : { ...options, recoveryRate: request.recoveryRate };
    return { engine, result: runClvNps(rows as ClvCustomerInputRow[], answers, typed) };
  }
  if (engine === "aida") return { engine, result: runAida(rows as AidaInputRow[], options) };
  if (engine === "aarrr-rarra")
    return { engine, result: runAarrrRarra(rows as AarrrInputRow[], options) };
  if (engine === "rfm") {
    const typed = thresholds ? { ...options, thresholds } : options;
    return { engine, result: runRfm(rows as RfmInputRow[], typed) };
  }
  const result = runRace(rows as RaceInputRow[], targets ? { ...options, targets } : options);
  return { engine, result: rowMap ? renumberRace(result, rowMap) : result };
}

// The plain-words data check shown before the results (wave 4.2): how many rows will be used, how
// many are left out, and the first things to fix. It runs the engine on the mapped table and reads
// the engine's own warnings, so it cannot disagree with the results page. Aggregates and the
// engine's messages only.
export interface DataCheck {
  rows: number;
  used: number;
  flagged: number;
  warnings: string[];
}

export const DATA_CHECK_LINES = 5;

export function checkTable(
  engine: EngineChoice,
  table: string[][],
  currency: string,
  // The survey file only: the customer file waiting for it, so an answer can be linked by ID.
  customers?: string[][],
  asOfDate?: string,
): DataCheck {
  if (engine === "clv-survey") {
    const answers = rowsFromTable(engine, table) as ClvResponseInputRow[];
    const waiting = customers ? (rowsFromTable("clv-nps", customers) as ClvCustomerInputRow[]) : [];
    const run = runClvNps(waiting, answers, { asOfDate: todayIso(), currency });
    // Only what concerns the answers: the customer file had its own check.
    const own = run.warnings.filter((w) => /^(Response flagged|\d+ dates written)/.test(w.message));
    return {
      rows: answers.length,
      used: run.outputs.overall.responses,
      flagged: answers.length - run.outputs.overall.responses,
      warnings: own.map((w) => (w.row === null ? w.message : `Row ${w.row}: ${w.message}`)),
    };
  }
  // Orders are added up per customer first (orders-mode.ts), so no run starts from them.
  if (engine === "orders") throw new Error("Orders are added up per customer before the run.");
  const { result } = runTable({ engine, table, currency, ...(asOfDate && { asOfDate }) });
  const summary = summaryOf({ engine, result } as RunOutcome);
  return {
    rows: summary.inputRows,
    used: summary.usedRows,
    flagged: summary.flaggedRows,
    warnings: result.warnings.map((w) =>
      w.row === null ? w.message : `Row ${w.row}: ${w.message}`,
    ),
  };
}
