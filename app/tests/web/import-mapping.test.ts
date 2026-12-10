import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { runRace } from "../../src/engines/race/index.ts";
import { runRfm } from "../../src/engines/rfm/index.ts";
import { columnsFor } from "../../src/web/columns.ts";
import {
  autoMatch,
  buildMappedTable,
  columnValues,
  countBikramSambat,
  describeDates,
  fractionFields,
  missingMessage,
  planColumns,
  suggestHeaderRow,
} from "../../src/web/import-mapping.ts";
import { rowsFromTable } from "../../src/web/run-table.ts";
import { parseCsv } from "../helpers/csv.ts";

const read = (path: string) =>
  parseCsv(readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8"));
const template = () => read("../golden/rfm/normal/input.csv");
const exported = () => read("../fixtures/rfm-export-title-row.csv");
const AS_OF = "2026-10-01";

describe("suggestHeaderRow", () => {
  it("picks the row with the most matches, below two title rows", () => {
    expect(suggestHeaderRow("rfm", exported())).toBe(2);
  });

  it("picks the first row when it already holds the names", () => {
    expect(suggestHeaderRow("rfm", template())).toBe(0);
  });

  it("picks the first row when nothing matches", () => {
    expect(
      suggestHeaderRow("rfm", [
        ["a", "b"],
        ["c", "d"],
      ]),
    ).toBe(0);
  });

  it("works for RACE with a title row", () => {
    const table = [
      ["Q1 report"],
      ["Month", "Medium", "Views", "Clicks", "Orders"],
      ["2025-01-01", "Email", "100", "10", "2"],
    ];
    expect(suggestHeaderRow("race", table)).toBe(1);
  });
});

describe("autoMatch", () => {
  it("matches the template labels one to one", () => {
    const labels = columnsFor("rfm").map((c) => c.label);
    expect(autoMatch("rfm", labels)).toEqual([0, 1, 2, 3, 4]);
  });

  it("matches non template names through the synonym list", () => {
    const headers = exported()[2] ?? [];
    // Customer ID, Customer Name, Last Purchase Date, Total Purchases, Total Revenue
    expect(autoMatch("rfm", headers)).toEqual([0, 1, 5, 4, 3]);
  });

  it("reads Amount, Total, Order Value and Sales as revenue for RACE", () => {
    const revenueIndex = columnsFor("race").findIndex((c) => c.field === "revenue");
    for (const name of ["Amount", "Total", "Order Value", "Sales"]) {
      expect(autoMatch("race", ["Period", name])[revenueIndex]).toBe(1);
    }
  });

  it("does not read a longer header as a shorter synonym", () => {
    const revenueIndex = columnsFor("rfm").findIndex((c) => c.field === "totalRevenue");
    expect(autoMatch("rfm", ["Total Visits"])[revenueIndex]).toBeNull();
  });

  it("uses a file column for one analysis column only", () => {
    const choices = autoMatch("rfm", ["Customer ID", "Amount"]);
    const used = choices.filter((i) => i !== null);
    expect(new Set(used).size).toBe(used.length);
  });
});

describe("missingMessage", () => {
  it("names the missing required columns in plain words", () => {
    const choices = autoMatch("rfm", ["Customer ID", "Name"]);
    const message = missingMessage("rfm", choices) ?? "";
    expect(message).toContain("Last Purchase Date");
    expect(message).toContain("Total Purchases");
    expect(message).toContain("Total Revenue");
    expect(message).not.toContain("Customer ID,");
  });

  it("uses the singular for one missing column", () => {
    const choices = autoMatch("rfm", ["Customer ID", "Last Purchase Date", "Total Purchases"]);
    expect(missingMessage("rfm", choices)).toBe(
      "Pick which column in your file holds Total Revenue. The results cannot be worked out without it.",
    );
  });

  it("is null when every required column is matched, and optional ones may be left out", () => {
    const choices = autoMatch("rfm", [
      "Customer ID",
      "Last Purchase Date",
      "Total Purchases",
      "Total Revenue",
    ]);
    expect(missingMessage("rfm", choices)).toBeNull();
  });
});

describe("the synthetic export", () => {
  it("gives the same RFM result as the template file", () => {
    const table = exported();
    const headerRow = suggestHeaderRow("rfm", table);
    const choices = autoMatch("rfm", table[headerRow] ?? []);
    expect(missingMessage("rfm", choices)).toBeNull();
    const mapped = buildMappedTable("rfm", table, headerRow, choices);
    const fromExport = runRfm(rowsFromTable("rfm", mapped) as never, { asOfDate: AS_OF });
    const fromTemplate = runRfm(rowsFromTable("rfm", template()) as never, { asOfDate: AS_OF });
    expect(fromExport.inputRowCount).toBe(200);
    expect(fromExport.outputs).toEqual(fromTemplate.outputs);
    expect(fromExport.warnings).toEqual(fromTemplate.warnings);
  });

  it("leaves out the extra columns and shows three sample values", () => {
    const table = exported();
    const plans = planColumns("rfm", table, 2, autoMatch("rfm", table[2] ?? []));
    expect(plans.map((p) => p.def.label)).toEqual([
      "Customer ID",
      "Customer Name",
      "Last Purchase Date",
      "Total Purchases",
      "Total Revenue",
    ]);
    expect(plans[0]?.samples).toEqual(["C0001", "C0002", "C0003"]);
    expect(plans[4]?.samples).toEqual(["14378", "40275", "41944"]);
    expect(buildMappedTable("rfm", table, 2, autoMatch("rfm", table[2] ?? []))[0]).toEqual(
      plans.map((p) => p.def.label),
    );
  });

  it("lets a column be chosen by hand", () => {
    const table = [
      ["Who", "When", "Count", "Money"],
      ["C1", "2025-07-03", "3", "100"],
    ];
    const auto = autoMatch("rfm", table[0] ?? []);
    expect(auto.every((i) => i === null)).toBe(true);
    const mapped = buildMappedTable("rfm", table, 0, [0, null, 1, 2, 3]);
    expect(mapped).toEqual([
      ["Customer ID", "Last Purchase Date", "Total Purchases", "Total Revenue"],
      ["C1", "2025-07-03", "3", "100"],
    ]);
    expect(rowsFromTable("rfm", mapped)).toHaveLength(1);
  });
});

describe("describeDates", () => {
  it("says how slash dates were read", () => {
    const reading = describeDates(["12/03/2026", "25/12/2025"]);
    expect(reading.examples).toEqual(["12/03/2026 read as 12 March 2026"]);
    expect(reading.dayFirstGuesses).toBe(1);
  });

  it("gives one example for each way of writing, and counts unreadable values", () => {
    const reading = describeDates(["2025-07-03", "2025-07-04", "3 Jul 2025", "soon", ""]);
    expect(reading.examples).toEqual([
      "2025-07-03 read as 3 July 2025",
      "3 Jul 2025 read as 3 July 2025",
    ]);
    expect(reading.unreadable).toBe(1);
  });
});

describe("countBikramSambat", () => {
  it("counts years from 2070 to 2090", () => {
    expect(countBikramSambat(["2082-05-17", "17/05/2082", "2025-07-03", "2091-01-01", ""])).toBe(2);
  });

  it("finds none in AD dates", () => {
    expect(countBikramSambat(columnValues(template(), 0, 2))).toBe(0);
  });
});

describe("fractions in a percent column", () => {
  const header = ["Period", "Channel", "Reach", "New Audience", "Clicks", "Orders"];
  const make = (values: string[]) => [
    header,
    ...values.map((v) => ["2025-01-01", "Email", "1000", v, "50", "5"]),
  ];

  it("notes a column where every value is between 0 and 1", () => {
    const table = make(["0.25", "0.5", ""]);
    const choices = autoMatch("race", header);
    expect(fractionFields("race", table, 0, choices)).toEqual(["newAudiencePct"]);
  });

  it("does not note real percents, or values that could be 0 and 1 percent", () => {
    const choices = autoMatch("race", header);
    expect(fractionFields("race", make(["25", "0.5"]), 0, choices)).toEqual([]);
    expect(fractionFields("race", make(["0", "1"]), 0, choices)).toEqual([]);
    expect(fractionFields("race", make(["", ""]), 0, choices)).toEqual([]);
  });

  it("multiplies by 100 only when the switch is on, and gives the same result as typing percents", () => {
    const fractions = make(["0.25", "0.4"]);
    const percents = make(["25", "40"]);
    const choices = autoMatch("race", header);
    const off = buildMappedTable("race", fractions, 0, choices);
    expect(off[1]?.[3]).toBe("0.25");
    const on = buildMappedTable("race", fractions, 0, choices, {
      convertFields: ["newAudiencePct"],
    });
    expect(on[1]?.[3]).toBe("25");
    expect(on[2]?.[3]).toBe("40");
    const run = (t: string[][]) => runRace(rowsFromTable("race", t) as never, { asOfDate: AS_OF });
    expect(run(on).outputs).toEqual(run(buildMappedTable("race", percents, 0, choices)).outputs);
  });
});
