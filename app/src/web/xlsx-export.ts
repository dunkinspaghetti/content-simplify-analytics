// XLSX export (D-54): one sheet from the same table the CSV uses. write-excel-file writes a string
// as text, so a cell that starts with = + - or @ is never run as a formula.

import writeXlsxFile from "write-excel-file/universal";
import type { ExportTable } from "./csv-export.ts";

export async function tableToXlsx(table: ExportTable, sheetName: string): Promise<Blob> {
  const header = table.headers.map((value) => ({ value, fontWeight: "bold" as const }));
  const body = table.rows.map((row) => row.map((value) => (value === null ? null : { value })));
  return await writeXlsxFile([header, ...body], { sheet: sheetName }).toBlob();
}
