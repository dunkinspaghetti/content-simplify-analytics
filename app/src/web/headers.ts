// Header normalisation: turns the header row of an uploaded CSV into field names for the engine.
// Case, spaces and punctuation do not matter, so "Reach / Impressions" and "reach_impressions"
// both map to reach.

import type { RaceInputRow, RawCell } from "../engines/race/types.ts";
import { matchColumn, normaliseHeader } from "../engines/shared/contract.ts";
import { RACE_COLUMNS } from "./columns.ts";

type RaceField = keyof RaceInputRow;

export { normaliseHeader };

export const REQUIRED_FIELDS: { field: RaceField; label: string }[] = RACE_COLUMNS.filter(
  (column) => column.required,
);

export interface HeaderMap {
  // One entry per column, undefined where the column is not recognised.
  fields: (RaceField | undefined)[];
  // Labels of required columns that are absent.
  missing: string[];
  // Original names of columns that were ignored.
  ignored: string[];
}

export function mapHeaders(headers: readonly string[]): HeaderMap {
  const seen = new Set<RaceField>();
  const fields = headers.map((header) => {
    const match = matchColumn(RACE_COLUMNS, header);
    // The first column for a field wins, so a second "Revenue" column cannot overwrite it.
    if (match === undefined || seen.has(match)) return undefined;
    seen.add(match);
    return match;
  });
  const missing = REQUIRED_FIELDS.filter(({ field }) => !seen.has(field)).map(({ label }) => label);
  const ignored = headers.filter((header, i) => fields[i] === undefined && header.trim() !== "");
  return { fields, missing, ignored };
}

export function buildRows(map: HeaderMap, body: readonly (readonly string[])[]): RaceInputRow[] {
  return body.map((cells) => {
    const row: Record<string, RawCell> = {};
    map.fields.forEach((field, i) => {
      if (field) row[field] = cells[i] ?? "";
    });
    // Required fields are checked through map.missing before rows are built.
    return row as unknown as RaceInputRow;
  });
}
