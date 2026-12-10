import { describe, expect, it } from "vitest";
import { runRace } from "../../src/engines/race/index.ts";
import type { RaceInputRow } from "../../src/engines/race/types.ts";
import { RACE_COLUMNS } from "../../src/web/columns.ts";
import { MAX_ROWS, renumberRace, rowsFromTable } from "../../src/web/run-table.ts";

const header = RACE_COLUMNS.map((c) => c.label);
const row = (cells: Record<string, string>) => RACE_COLUMNS.map((c) => cells[c.field] ?? "");

describe("rowsFromTable", () => {
  it("needs a header and at least one data row", () => {
    expect(() => rowsFromTable("race", [])).toThrow("needs a header row and data rows");
    expect(() => rowsFromTable("race", [header])).toThrow("needs a header row and data rows");
  });

  it("names the missing columns for either engine", () => {
    expect(() =>
      rowsFromTable("race", [
        ["Period", "Channel"],
        ["2026-01-01", "Email"],
      ]),
    ).toThrow(
      "Missing required columns: Reach / Impressions, Interactions / Clicks, Macro-Conversions (Sales).",
    );
    expect(() => rowsFromTable("rfm", [["Customer ID"], ["C1"]])).toThrow(
      "Missing required columns: Last Purchase Date, Total Purchases, Total Revenue.",
    );
  });

  it("refuses more rows than the limit", () => {
    const table = [header, ...Array.from({ length: MAX_ROWS + 1 }, () => header.map(() => "1"))];
    expect(() => rowsFromTable("race", table)).toThrow(`The limit is ${MAX_ROWS} rows per run.`);
  });
});

describe("a typed form run", () => {
  const filled = (extra: Record<string, string>) =>
    row({
      period: "2026-01-01",
      channel: "Email",
      reach: "1000",
      interactions: "100",
      macroConv: "5",
      ...extra,
    });

  it("reports a bad cell by form row and column, after blank rows are dropped", () => {
    // Form rows 1 and 3 are blank, so the two typed rows are form rows 2 and 4.
    const table = [header, filled({}), filled({ adSpend: "abc" })];
    const rowMap = [2, 4];
    const rows = rowsFromTable("race", table) as RaceInputRow[];
    const result = renumberRace(runRace(rows, { asOfDate: "2026-10-01" }), rowMap);
    expect(result.warnings).toEqual([
      { row: 4, message: 'Ad Spend "abc" is not a number of 0 or more, left empty.' },
    ]);
    expect(result.outputs.rows.map((r) => r.sourceRow)).toEqual([2, 4]);
  });

  it("leaves run level warnings alone", () => {
    const result = runRace([], { asOfDate: "2026-10-01" });
    const renumbered = renumberRace({ ...result, warnings: [{ row: null, message: "x" }] }, []);
    expect(renumbered.warnings).toEqual([{ row: null, message: "x" }]);
  });
});
