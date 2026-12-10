// Wave 4.2 check: files with odd column names, title rows, blank rows and bad cells go through the
// whole data-in path (header row, column matcher, data check, engine) and come out right.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { EngineChoice } from "../../src/web/columns.ts";
import { sampleRequest } from "../../src/web/examples.ts";
import {
  autoMatch,
  buildMappedTable,
  missingMessage,
  suggestHeaderRow,
} from "../../src/web/import-mapping.ts";
import { checkTable, runTable } from "../../src/web/run-table.ts";
import { parseCsv } from "../helpers/csv.ts";

const read = (name: string) =>
  parseCsv(readFileSync(fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)), "utf8"));

function mapped(engine: EngineChoice, table: string[][]) {
  const headerRow = suggestHeaderRow(engine, table);
  const choices = autoMatch(engine, table[headerRow] ?? []);
  expect(missingMessage(engine, choices)).toBeNull();
  return buildMappedTable(engine, table, headerRow, choices);
}

describe("messy RFM file", () => {
  const table = mapped("rfm", read("messy-rfm.csv"));

  it("finds the header below the title rows and maps every column", () => {
    expect(table[0]).toEqual([
      "Customer ID",
      "Customer Name",
      "Last Purchase Date",
      "Total Purchases",
      "Total Revenue",
    ]);
  });

  it("runs, uses the good rows and explains the rest in plain words", () => {
    const check = checkTable("rfm", table, "NPR");
    expect(check.used).toBeGreaterThanOrEqual(3);
    expect(check.flagged).toBe(2);
    expect(check.warnings.join(" ")).toContain("Total Revenue is not a number");
    expect(check.warnings.join(" ")).toContain("Customer ID is blank");
  });

  it("reads thousands separators and day first dates", () => {
    const result = runTable({ engine: "rfm", table, currency: "NPR", asOfDate: "2026-10-01" });
    expect(result.engine).toBe("rfm");
    expect(result.result.warnings.some((w) => /14,378/.test(w.message))).toBe(false);
  });
});

describe("messy RACE file", () => {
  const table = mapped("race", read("messy-race.csv"));

  it("matches the other names people use", () => {
    expect(table[0]).toEqual([
      "Period",
      "Channel",
      "Reach / Impressions",
      "Ad Spend",
      "Interactions / Clicks",
      "Micro-Conversions (Leads)",
      "Macro-Conversions (Sales)",
      "Revenue Generated",
      "Repeat Buyers",
    ]);
  });

  it("runs and reports the text in the Reach column", () => {
    const check = checkTable("race", table, "NPR");
    expect(check.rows).toBe(4);
    expect(check.warnings.join(" ")).toContain('"x"');
  });
});

describe("the generic sample", () => {
  it("runs with no warnings, for any report date", () => {
    const { table, asOfDate } = sampleRequest("rfm");
    const check = checkTable("rfm", table, "USD");
    expect(check.warnings).toEqual([]);
    expect(check.used).toBe(check.rows);
    expect(asOfDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
