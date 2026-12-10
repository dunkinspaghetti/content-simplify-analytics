// The engine contract (wave 05.1): what every engine exposes to the app, extracted from the RFM
// and RACE ports. The input schema (columns and header aliases) lives with the engine, so the
// template, the form, the column mapper and the tests all read one list. The prompt summary is the
// anonymised, aggregate-only digest that the AI prompt builder (wave 04.3) uses.

import type { Band, EngineId, RunResult } from "./run-result.ts";

export interface InputColumn<Field extends string = string> {
  field: Field;
  // The header written in templates and shown on the form.
  label: string;
  required: boolean;
  // Header starts this column accepts, written as normalised text: lower case, letters and digits
  // only, single spaces. The longest alias that starts the header (on a word boundary) wins.
  aliases: readonly string[];
}

// Case, spaces and punctuation do not matter, so "Reach / Impressions" and "reach_impressions"
// are the same header.
export function normaliseHeader(header: string): string {
  return header
    .replace(/^﻿/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// The field a header belongs to, or undefined when no column claims it. The longest matching alias
// wins, so "Customer Name" is not read as "Customer".
export function matchColumn<Field extends string>(
  columns: readonly InputColumn<Field>[],
  header: string,
): Field | undefined {
  const name = normaliseHeader(header);
  let best: { field: Field; length: number } | undefined;
  for (const column of columns) {
    for (const alias of column.aliases) {
      const hit = name === alias || name.startsWith(`${alias} `);
      if (hit && (best === undefined || alias.length > best.length)) {
        best = { field: column.field, length: alias.length };
      }
    }
  }
  return best?.field;
}

export interface PromptMetric {
  id: string;
  value: number | null;
  band: Band | null;
}

export interface PromptGroup {
  id: string;
  label: string;
  // A count of customers or a volume, null when it does not apply.
  count: number | null;
  // A share, rate or ratio, null when it does not apply.
  value: number | null;
}

// Aggregates only. It never holds a customer id, a customer name, a campaign name or a raw value
// from the file. Group labels are the engine's own segment and stage names, plus the business's
// own channel names for RACE.
export interface PromptSummary {
  engineId: EngineId;
  engineVersion: string;
  asOfDate: string;
  currency: string;
  inputRows: number;
  usedRows: number;
  flaggedRows: number;
  warningCount: number;
  metrics: PromptMetric[];
  groups: { kind: string; items: PromptGroup[] }[];
}

export interface EngineContract<Row, Options, Result extends RunResult<unknown>> {
  id: EngineId;
  version: string;
  columns: readonly InputColumn<Extract<keyof Row, string>>[];
  run(rows: readonly Row[], options: Options): Result;
  promptSummary(result: Result): PromptSummary;
}

// An engine with two input tables (wave 05.2, CLV-NPS: customers and survey responses). Each table
// has its own column list, so the template, the column mapper and the tests read one schema each.
export interface TwoTableEngineContract<
  CustomerRow,
  ResponseRow,
  Options,
  Result extends RunResult<unknown>,
> {
  id: EngineId;
  version: string;
  customerColumns: readonly InputColumn<Extract<keyof CustomerRow, string>>[];
  responseColumns: readonly InputColumn<Extract<keyof ResponseRow, string>>[];
  run(
    customers: readonly CustomerRow[],
    responses: readonly ResponseRow[],
    options: Options,
  ): Result;
  promptSummary(result: Result): PromptSummary;
}
