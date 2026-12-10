// Header matching for the two CLV-NPS files: turns a header row into field names, the same way the
// RACE and RFM mappers do, but for any column list (customers or survey answers).

import { matchColumn } from "../engines/shared/contract.ts";
import type { ColumnDef } from "./columns.ts";

export interface ClvHeaderMap {
  // One entry per column of the file, undefined where the column is not recognised.
  fields: (string | undefined)[];
  // Labels of required columns that are absent.
  missing: string[];
  // Original names of columns that were ignored.
  ignored: string[];
}

export function mapClvHeaders(
  columns: readonly ColumnDef<string>[],
  headers: readonly string[],
): ClvHeaderMap {
  const seen = new Set<string>();
  const fields = headers.map((header) => {
    const match = matchColumn(columns, header);
    // The first column for a field wins, so a second "Segment" column cannot overwrite it.
    if (match === undefined || seen.has(match)) return undefined;
    seen.add(match);
    return match;
  });
  const missing = columns.filter((c) => c.required && !seen.has(c.field)).map((c) => c.label);
  const ignored = headers.filter((header, i) => fields[i] === undefined && header.trim() !== "");
  return { fields, missing, ignored };
}

export function buildClvRows<Row>(map: ClvHeaderMap, body: readonly (readonly string[])[]): Row[] {
  return body.map((cells) => {
    const row: Record<string, string> = {};
    map.fields.forEach((field, i) => {
      if (field) row[field] = cells[i] ?? "";
    });
    return row as unknown as Row;
  });
}
