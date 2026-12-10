import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { runRfm } from "../../src/engines/rfm/index.ts";
import type { RfmInputRow } from "../../src/engines/rfm/types.ts";
import { rowsFromTable } from "../../src/web/run-table.ts";
import { cellToText, isExcelFile, readWorkbook, sheetsToTables } from "../../src/web/xlsx.ts";
import { parseCsv } from "../helpers/csv.ts";

function fixtureBytes(name: string): ArrayBuffer {
  const bytes = readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

const csvTable = () =>
  parseCsv(
    readFileSync(fileURLToPath(new URL("../golden/rfm/normal/input.csv", import.meta.url)), "utf8"),
  );

describe("cellToText", () => {
  it("writes a date cell as year-month-day from its UTC parts", () => {
    expect(cellToText(new Date(Date.UTC(2025, 6, 3)))).toBe("2025-07-03");
  });

  it("writes numbers, text, booleans and blanks", () => {
    expect(cellToText(14378)).toBe("14378");
    expect(cellToText(0.25)).toBe("0.25");
    expect(cellToText("C0001")).toBe("C0001");
    expect(cellToText(true)).toBe("TRUE");
    expect(cellToText(null)).toBe("");
    expect(cellToText(undefined)).toBe("");
    expect(cellToText(Number.NaN)).toBe("");
  });
});

describe("sheetsToTables", () => {
  it("drops fully empty rows and sheets with no data", () => {
    const tables = sheetsToTables([
      {
        sheet: "Data",
        data: [
          ["a", "b"],
          [null, null],
          ["1", 2],
          ["", "  "],
        ],
      },
      { sheet: "Blank", data: [[null, null]] },
    ]);
    expect(tables).toEqual([
      {
        name: "Data",
        table: [
          ["a", "b"],
          ["1", "2"],
        ],
      },
    ]);
  });
});

describe("isExcelFile", () => {
  it("accepts .xlsx in any case and rejects other types", () => {
    expect(isExcelFile({ name: "Orders.XLSX" })).toBe(true);
    expect(isExcelFile({ name: "orders.csv" })).toBe(false);
    expect(isExcelFile({ name: "orders.xls" })).toBe(false);
  });
});

describe("readWorkbook on tests/fixtures/rfm-normal.xlsx", () => {
  it("returns both sheets in order, with the data sheet first", async () => {
    const sheets = await readWorkbook(fixtureBytes("fixtures/rfm-normal.xlsx"));
    expect(sheets.map((s) => s.name)).toEqual(["Customers", "Notes"]);
    expect(sheets[0]?.table).toHaveLength(201);
    expect(sheets[1]?.table).toHaveLength(2);
  });

  it("turns Excel date cells into ISO dates and gives the same table as the CSV", async () => {
    const [customers] = await readWorkbook(fixtureBytes("fixtures/rfm-normal.xlsx"));
    expect(customers?.table[1]).toEqual(["C0001", "Maya Rai", "2025-07-03", "14", "14378"]);
    expect(customers?.table).toEqual(csvTable());
  });

  it("runs RFM to the same result as the CSV of the same customers", async () => {
    const [customers] = await readWorkbook(fixtureBytes("fixtures/rfm-normal.xlsx"));
    const options = { asOfDate: "2026-10-01" };
    const fromXlsx = runRfm(rowsFromTable("rfm", customers?.table ?? []) as RfmInputRow[], options);
    const fromCsv = runRfm(rowsFromTable("rfm", csvTable()) as RfmInputRow[], options);
    expect(fromXlsx).toEqual(fromCsv);
    expect(fromXlsx.outputs.summary.totalReady).toBe(200);
  });

  it("explains a file that is not a workbook", async () => {
    const notExcel = new TextEncoder().encode("Customer ID,Name\nC1,A\n").buffer as ArrayBuffer;
    await expect(readWorkbook(notExcel)).rejects.toThrow("could not be read as an Excel workbook");
  });
});
