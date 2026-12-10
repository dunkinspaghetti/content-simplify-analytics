import { describe, expect, it } from "vitest";
import { runRace } from "../../src/engines/race/index.ts";
import type { RaceInputRow } from "../../src/engines/race/types.ts";
import { runRfm } from "../../src/engines/rfm/index.ts";
import type { RfmInputRow } from "../../src/engines/rfm/types.ts";
import { RACE_COLUMNS, RFM_COLUMNS } from "../../src/web/columns.ts";
import { mapHeaders } from "../../src/web/headers.ts";
import { mapRfmHeaders } from "../../src/web/rfm-headers.ts";
import { rowsFromTable } from "../../src/web/run-table.ts";
import { templateCsv, templateFileName, templateTable } from "../../src/web/template.ts";
import { parseCsv } from "../helpers/csv.ts";

describe("column definitions", () => {
  it("are recognised by the RACE header mapping, each label on its own field", () => {
    const map = mapHeaders(RACE_COLUMNS.map((c) => c.label));
    expect(map.missing).toEqual([]);
    expect(map.ignored).toEqual([]);
    expect(map.fields).toEqual(RACE_COLUMNS.map((c) => c.field));
  });

  it("are recognised by the RFM header mapping, each label on its own field", () => {
    const map = mapRfmHeaders(RFM_COLUMNS.map((c) => c.label));
    expect(map.missing).toEqual([]);
    expect(map.ignored).toEqual([]);
    expect(map.fields).toEqual(RFM_COLUMNS.map((c) => c.field));
  });

  it("mark the same required fields the header mapping checks", () => {
    expect(RACE_COLUMNS.filter((c) => c.required).map((c) => c.label)).toEqual([
      "Period",
      "Channel",
      "Reach / Impressions",
      "Interactions / Clicks",
      "Macro-Conversions (Sales)",
    ]);
    expect(mapHeaders(["Period"]).missing).toHaveLength(4);
    expect(mapRfmHeaders(["Customer Name"]).missing).toHaveLength(4);
  });
});

describe("templates", () => {
  it("have a header and three example rows with one cell per column", () => {
    for (const [engine, columns] of [
      ["race", RACE_COLUMNS],
      ["rfm", RFM_COLUMNS],
    ] as const) {
      const table = templateTable(engine);
      expect(table).toHaveLength(4);
      expect(table[0]).toEqual(columns.map((c) => c.label));
      for (const row of table) expect(row).toHaveLength(columns.length);
    }
  });

  it("write as CSV that reads back to the same table", () => {
    expect(parseCsv(templateCsv("race"))).toEqual(templateTable("race"));
    expect(parseCsv(templateCsv("rfm"))).toEqual(templateTable("rfm"));
    expect(templateCsv("race")).toContain("Interactions / Clicks");
  });

  it("are named by engine", () => {
    expect(templateFileName("race")).toBe("afs-race-template.csv");
    expect(templateFileName("rfm")).toBe("afs-rfm-template.csv");
  });

  it("run through the RACE engine with every row ready and no warnings", () => {
    const rows = rowsFromTable("race", parseCsv(templateCsv("race"))) as RaceInputRow[];
    const result = runRace(rows, { asOfDate: "2026-10-01" });
    expect(result.warnings).toEqual([]);
    expect(result.outputs.summary.totalReady).toBe(3);
  });

  it("run through the RFM engine with every row ready and one note about the cut points", () => {
    const rows = rowsFromTable("rfm", parseCsv(templateCsv("rfm"))) as RfmInputRow[];
    const result = runRfm(rows, { asOfDate: "2026-10-01" });
    // Three customers are too few to set cut points from the data (F3).
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]?.message).toContain("Only 3 customers");
    expect(result.outputs.summary.totalReady).toBe(3);
  });
});
