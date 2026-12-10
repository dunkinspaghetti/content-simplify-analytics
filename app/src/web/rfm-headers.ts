// Header normalisation for RFM files: turns the header row of an uploaded CSV into field names for
// the RFM engine. Case, spaces and punctuation do not matter, as for the RACE mapping.

import type { RawCell, RfmInputRow } from "../engines/rfm/types.ts";
import { matchColumn } from "../engines/shared/contract.ts";
import { RFM_COLUMNS } from "./columns.ts";

type RfmField = keyof RfmInputRow;

export const RFM_REQUIRED_FIELDS: { field: RfmField; label: string }[] = RFM_COLUMNS.filter(
  (column) => column.required,
);

export interface RfmHeaderMap {
  // One entry per column, undefined where the column is not recognised.
  fields: (RfmField | undefined)[];
  // Labels of required columns that are absent.
  missing: string[];
  // Original names of columns that were ignored.
  ignored: string[];
}

export function mapRfmHeaders(headers: readonly string[]): RfmHeaderMap {
  const seen = new Set<RfmField>();
  const fields = headers.map((header) => {
    const match = matchColumn(RFM_COLUMNS, header);
    // The first column for a field wins, so a second "Revenue" column cannot overwrite it.
    if (match === undefined || seen.has(match)) return undefined;
    seen.add(match);
    return match;
  });
  const missing = RFM_REQUIRED_FIELDS.filter(({ field }) => !seen.has(field)).map(
    ({ label }) => label,
  );
  const ignored = headers.filter((header, i) => fields[i] === undefined && header.trim() !== "");
  return { fields, missing, ignored };
}

export function buildRfmRows(
  map: RfmHeaderMap,
  body: readonly (readonly string[])[],
): RfmInputRow[] {
  return body.map((cells) => {
    const row: Record<string, RawCell> = {};
    map.fields.forEach((field, i) => {
      if (field) row[field] = cells[i] ?? "";
    });
    // Required fields are checked through map.missing before rows are built.
    return row as unknown as RfmInputRow;
  });
}
