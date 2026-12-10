// Excel upload. The workbook is read in the browser and each sheet becomes the same text table a
// CSV gives, so everything after this point is shared with the CSV path. Nothing is uploaded here.

import readExcelFile from "read-excel-file/browser";

export interface SheetTable {
  name: string;
  // First row is the header. Fully empty rows are dropped, as for CSV.
  table: string[][];
}

const pad = (n: number) => String(n).padStart(2, "0");

// Date cells arrive as Dates at UTC midnight, so the UTC parts are the date as typed in Excel.
function isoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function cellToText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : isoDate(value);
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return String(value);
}

export function sheetsToTables(
  sheets: readonly { sheet: string; data: readonly (readonly unknown[])[] }[],
): SheetTable[] {
  return sheets
    .map(({ sheet, data }) => ({
      name: sheet,
      table: data
        .map((row) => row.map(cellToText))
        .filter((row) => row.some((cell) => cell.trim() !== "")),
    }))
    .filter((s) => s.table.length > 0);
}

export function isExcelFile(file: { name: string }): boolean {
  return /\.xlsx$/i.test(file.name);
}

export async function readWorkbook(file: Blob | ArrayBuffer): Promise<SheetTable[]> {
  let tables: SheetTable[];
  try {
    tables = sheetsToTables(await readExcelFile(file));
  } catch {
    throw new Error(
      "The file could not be read as an Excel workbook. Save it as .xlsx and try again.",
    );
  }
  if (tables.length === 0) throw new Error("The workbook has no data.");
  return tables;
}
