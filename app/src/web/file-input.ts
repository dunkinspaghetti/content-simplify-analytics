// Reads an uploaded file into text tables: one for a CSV, one per non-empty sheet for a workbook.

import Papa from "papaparse";
import { isExcelFile, readWorkbook, type SheetTable } from "./xlsx.ts";

function parseCsvFile(file: File): Promise<string[][]> {
  return new Promise((resolve, reject) => {
    Papa.parse<string[]>(file, {
      skipEmptyLines: "greedy",
      complete: (results) => resolve(results.data),
      error: () => reject(new Error("The file could not be read as CSV.")),
    });
  });
}

export async function readTables(file: File): Promise<SheetTable[]> {
  if (/\.xls$/i.test(file.name)) {
    throw new Error(
      "Old .xls files are not supported. In Excel, use Save As and pick .xlsx or CSV.",
    );
  }
  const isText = /\.(csv|tsv|txt)$/i.test(file.name);
  if (!isText && !isExcelFile(file)) {
    throw new Error("That file type cannot be read. Use a CSV file or an Excel (.xlsx) file.");
  }
  const sheets = isExcelFile(file)
    ? await readWorkbook(file)
    : [{ name: file.name, table: await parseCsvFile(file) }];
  // A sheet with only column names is kept while another sheet may hold the data.
  if (sheets.every((s) => s.table.length === 0)) {
    throw new Error("The file is empty. Add your column names and rows, then choose it again.");
  }
  if (sheets.every((s) => s.table.length < 2)) {
    throw new Error(
      "The file has column names but no rows of data. Add your rows, then choose it again.",
    );
  }
  return sheets;
}

export function saveTextFile(fileName: string, text: string) {
  saveBlob(fileName, new Blob([text], { type: "text/csv;charset=utf-8" }));
}

export function saveBlob(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
