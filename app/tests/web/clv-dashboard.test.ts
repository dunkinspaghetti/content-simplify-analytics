import { describe, expect, it } from "vitest";
import { runClvNps } from "../../src/engines/clv-nps/index.ts";
import type { ClvCustomerInputRow } from "../../src/engines/clv-nps/types.ts";
import { CLV_COLUMNS, CLV_SURVEY_COLUMNS, columnsFor } from "../../src/web/columns.ts";
import { clvTable, tableToCsv } from "../../src/web/csv-export.ts";
import {
  actionCards,
  filterCustomers,
  filterResponses,
  matrixRows,
  npsBars,
  npsReading,
  parseRecovery,
  points,
  trendPoints,
  trendReading,
  valueBars,
  valueReading,
} from "../../src/web/dashboard/clv-view.ts";
import { EXAMPLE_AS_OF_DATE, sampleRequest } from "../../src/web/examples.ts";
import {
  autoMatch,
  buildMappedTable,
  fractionFields,
  missingMessage,
  suggestHeaderRow,
} from "../../src/web/import-mapping.ts";
import { checkTable, rowsFromTable, runTable } from "../../src/web/run-table.ts";
import { clvSummary } from "../../src/web/summary.ts";
import { templateCsv, templateFileName, templateTable } from "../../src/web/template.ts";
import { parseCsv } from "../helpers/csv.ts";

function exampleRun(extra: { survey?: boolean; recoveryRate?: number } = {}) {
  const sample = sampleRequest("clv-nps");
  const out = runTable({
    engine: "clv-nps",
    table: sample.table,
    ...(extra.survey === false ? {} : { responses: sample.responses as string[][] }),
    currency: "NPR",
    asOfDate: EXAMPLE_AS_OF_DATE,
    ...(extra.recoveryRate === undefined ? {} : { recoveryRate: extra.recoveryRate }),
  });
  if (out.engine !== "clv-nps") throw new Error("expected a CLV-NPS run");
  return out.result;
}

describe("CLV-NPS example and two table run", () => {
  it("runs the built in example with no warnings and a survey", () => {
    const result = exampleRun();
    expect(result.warnings).toEqual([]);
    expect(result.outputs.overall.customers).toBe(60);
    expect(result.outputs.overall.responses).toBeGreaterThan(0);
  });

  it("runs without a survey: customer figures stay, loyalty is blank", () => {
    const result = exampleRun({ survey: false });
    expect(result.outputs.overall.meanMarginClv).not.toBeNull();
    expect(result.outputs.overall.nps).toBeNull();
    expect(result.outputs.trend).toEqual([]);
    expect(result.outputs.matrix).toBeNull();
    expect(npsBars(result)).toEqual([]);
    expect(clvSummary(result).lines.join(" ")).toContain("no usable survey answers");
  });

  it("works the money you could win back out again from a typed share", () => {
    const base = exampleRun();
    const half = exampleRun({ recoveryRate: 50 });
    expect(base.outputs.recoveryRate).toBe(60);
    expect(half.outputs.recoveryRate).toBe(50);
    expect(half.outputs.overall.recoverable).toBeCloseTo(half.outputs.overall.revenueAtRisk / 2, 6);
    expect(half.outputs.overall.revenueAtRisk).toBe(base.outputs.overall.revenueAtRisk);
  });

  it("names missing required columns for either file", () => {
    expect(() => rowsFromTable("clv-nps", [["Customer ID"], ["C1"]])).toThrow(
      "Missing required columns: Avg Order Value (AOV), Purchase Frequency /yr, Customer Lifespan (yrs), Gross Margin %.",
    );
    expect(() => rowsFromTable("clv-survey", [["Comment"], ["Fine"]])).toThrow(
      "Missing required columns: NPS Score (0 to 10).",
    );
  });

  it("refuses to run the survey file on its own", () => {
    const sample = sampleRequest("clv-nps");
    expect(() =>
      runTable({ engine: "clv-survey", table: sample.responses as string[][], currency: "NPR" }),
    ).toThrow("run together");
  });

  it("checks a survey file by itself, with a row count and its own warnings", () => {
    const check = checkTable(
      "clv-survey",
      [
        ["NPS Score (0 to 10)", "Customer Segment"],
        ["9", "High Value"],
        ["11", "High Value"],
        ["8", "Gold"],
      ],
      "NPR",
    );
    expect(check.rows).toBe(3);
    expect(check.used).toBe(1);
    expect(check.flagged).toBe(2);
    expect(check.warnings.join(" ")).toContain("Response flagged");
  });
});

describe("survey check against the waiting customers", () => {
  const customers = templateTable("clv-nps");
  it("links an answer with no group to its customer by ID", () => {
    const survey = [
      ["NPS Score (0 to 10)", "Customer ID"],
      ["9", "C0001"],
      ["4", "C0002"],
      ["7", "NOBODY"],
    ];
    const alone = checkTable("clv-survey", survey, "NPR");
    expect(alone.used).toBe(0);
    const linked = checkTable("clv-survey", survey, "NPR", customers);
    expect(linked.rows).toBe(3);
    expect(linked.used).toBe(2);
    expect(linked.flagged).toBe(1);
    // The customer file's own notes are not repeated on the survey step.
    expect(linked.warnings.every((w) => w.includes("Response flagged"))).toBe(true);
  });
});

describe("CLV-NPS dashboard numbers", () => {
  const result = exampleRun();
  const { segments, overall } = result.outputs;

  it("draws one value bar for each group in High, Mid, Low order", () => {
    const bars = valueBars(result);
    expect(bars.map((b) => b.segment)).toEqual(["high", "mid", "low"]);
    expect(bars[0]?.value).toBe(segments.high.meanMarginClv);
    expect(valueReading(result, bars)).toMatch(/^High value customers are worth the most, NPR /);
  });

  it("draws the loyalty bars from the segment scores and reads them truthfully", () => {
    const bars = npsBars(result);
    expect(bars.map((b) => b.value)).toEqual([
      segments.high.nps,
      segments.mid.nps,
      segments.low.nps,
    ]);
    const text = npsReading(bars);
    expect(text).toContain("most loyal");
    expect(text).toContain(points(segments.high.nps));
  });

  it("says a one group chart plainly, and nothing for an empty one", () => {
    expect(npsReading([{ segment: "mid", label: "Mid value customers", value: 12.34 }])).toBe(
      "Mid value customers score +12.3.",
    );
    expect(npsReading([])).toBe("A score of 50 or more is Good.");
  });

  it("formats points with a sign", () => {
    expect(points(17.04)).toBe("+17.0");
    expect(points(-3.26)).toBe("-3.3");
    expect(points(0)).toBe("0.0");
    expect(points(null)).toBe("n/a");
  });

  it("builds a loyalty trend line only from two months or more", () => {
    expect(trendPoints(result).length).toBe(result.outputs.trend.length);
    expect(trendPoints(result).length).toBeGreaterThanOrEqual(2);
    expect(trendPoints(exampleRun({ survey: false }))).toEqual([]);
  });

  it("gives action cards that quote the numbers on screen", () => {
    const cards = actionCards(result);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(3);
    const poor = cards.find((c) => c.key === "poor");
    expect(poor?.what).toContain(`${overall.poorReturnCount} customers`);
    const best = cards.find((c) => c.key === "best");
    expect(best?.what).toContain(`of your ${overall.customers} customers`);
    for (const c of cards) expect(c.rests).toMatch(/^Rests on /);
  });

  it("names the months with too few answers in the trend reading", () => {
    const full = { month: "2026-01", nps: 20, responses: 8 };
    const pts = [full, { month: "2026-02", nps: -100, responses: 1 }];
    expect(trendReading(pts)).toContain("1 of 2 months have fewer than 5 answers");
    expect(trendReading([full, full])).not.toContain("fewer");
  });

  it("leaves out a card when there is nothing true to say", () => {
    const none = exampleRun({ survey: false });
    expect(actionCards(none).find((c) => c.key === "unhappy")).toBeUndefined();
  });

  it("filters customers and answers by group, and keeps all with no group", () => {
    const customers = result.outputs.customers;
    expect(filterCustomers(customers, "")).toHaveLength(customers.length);
    const low = filterCustomers(customers, "low");
    expect(low.length).toBe(segments.low.customers);
    expect(low.every((r) => r.segment === "low")).toBe(true);
    const answers = filterResponses(result.outputs.responses, "high");
    expect(answers.every((r) => r.segment === "high")).toBe(true);
  });

  it("reads the typed share: blank is the default, a number is kept, nonsense is refused", () => {
    expect(parseRecovery("")).toBe(60);
    expect(parseRecovery(" 45.5 ")).toBe(45.5);
    expect(parseRecovery("0")).toBe(0);
    expect(parseRecovery("100")).toBe(100);
    for (const bad of ["101", "-1", "abc", "5%"]) expect(typeof parseRecovery(bad)).toBe("string");
  });

  it("lists the risk table by group when answers link to customers", () => {
    const rows = matrixRows(result);
    expect(rows.map((r) => r.segment)).toEqual(["high", "mid", "low"]);
    const counted = rows.reduce((t, r) => t + r.cells.reduce((u, c) => u + c.count, 0), 0);
    expect(counted).toBe(result.outputs.matrix?.linkedCustomers);
    expect(matrixRows(exampleRun({ survey: false }))).toEqual([]);
  });

  it("summarises with the headline numbers and no invented figure", () => {
    const text = clvSummary(result);
    expect(text.headline).toContain("60 customers were counted");
    expect(text.lines.join(" ")).toContain(`${overall.nps?.toFixed(1)} out of 100`);
    // runTable now refuses a file with no usable row (hardening.test.ts), so the engine is run
    // directly to reach the summary's own empty wording.
    const table = [
      [
        "Avg Order Value (AOV)",
        "Purchase Frequency /yr",
        "Customer Lifespan (yrs)",
        "Gross Margin %",
      ],
      ["0", "0", "0", "0"],
    ];
    const empty = {
      result: runClvNps(rowsFromTable("clv-nps", table) as ClvCustomerInputRow[], [], {
        asOfDate: EXAMPLE_AS_OF_DATE,
        currency: "NPR",
      }),
    };
    expect(clvSummary(empty.result).headline).toBe("There were no customers to work with.");
  });

  it("exports one row per customer, and no survey comment", () => {
    const table = clvTable(result.outputs.customers);
    expect(table.rows).toHaveLength(60);
    expect(table.headers).toContain("Margin CLV");
    const csv = tableToCsv(table);
    for (const r of result.outputs.responses) if (r.verbatim) expect(csv).not.toContain(r.verbatim);
  });
});

describe("CLV-NPS columns, templates and file matching", () => {
  it("has a template for each file with a header and three examples", () => {
    for (const [engine, columns] of [
      ["clv-nps", CLV_COLUMNS],
      ["clv-survey", CLV_SURVEY_COLUMNS],
    ] as const) {
      const table = templateTable(engine);
      expect(table).toHaveLength(4);
      expect(table[0]).toEqual(columns.map((c) => c.label));
      expect(parseCsv(templateCsv(engine))).toEqual(table);
      expect(columnsFor(engine)).toBe(columns);
    }
    expect(templateFileName("clv-nps")).toBe("afs-clv-nps-template.csv");
    expect(templateFileName("clv-survey")).toBe("afs-clv-survey-template.csv");
  });

  it("runs both templates without a warning", () => {
    const out = runTable({
      engine: "clv-nps",
      table: templateTable("clv-nps"),
      responses: templateTable("clv-survey"),
      currency: "NPR",
      asOfDate: EXAMPLE_AS_OF_DATE,
    });
    expect(out.result.warnings).toEqual([]);
  });

  it("matches the template headers one to one", () => {
    expect(
      autoMatch(
        "clv-nps",
        CLV_COLUMNS.map((c) => c.label),
      ),
    ).toEqual(CLV_COLUMNS.map((_, i) => i));
    expect(
      autoMatch(
        "clv-survey",
        CLV_SURVEY_COLUMNS.map((c) => c.label),
      ),
    ).toEqual(CLV_SURVEY_COLUMNS.map((_, i) => i));
  });

  it("matches other names people use, and ignores a unit in brackets", () => {
    const headers = [
      "Cust ID",
      "Customer Type",
      "Average Order (Rs)",
      "Orders a year",
      "Years as customer",
      "Profit margin",
      "Cost to acquire",
    ];
    const choices = autoMatch("clv-nps", headers);
    expect(choices).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(missingMessage("clv-nps", choices)).toBeNull();
    const survey = autoMatch("clv-survey", [
      "Date answered",
      "Rating",
      "Comments",
      "Customer number",
    ]);
    expect(survey).toEqual([0, null, 1, 2, 3]);
  });

  it("finds the header row below a title row and builds the mapped table", () => {
    const table = [
      ["Customer report"],
      ["Avg order", "Orders per year", "Lifespan", "Margin", "Notes"],
      ["4200", "8", "5", "45", "x"],
      ["", "", "", "", ""],
    ];
    expect(suggestHeaderRow("clv-nps", table)).toBe(1);
    const choices = autoMatch("clv-nps", table[1] as string[]);
    const mapped = buildMappedTable("clv-nps", table, 1, choices);
    expect(mapped).toEqual([
      [
        "Avg Order Value (AOV)",
        "Purchase Frequency /yr",
        "Customer Lifespan (yrs)",
        "Gross Margin %",
      ],
      ["4200", "8", "5", "45"],
    ]);
  });

  it("offers to turn margins written as fractions into percents", () => {
    const table = [
      ["Avg order", "Orders per year", "Lifespan", "Margin"],
      ["1000", "4", "3", "0.4"],
      ["800", "2", "2", "0.35"],
    ];
    const choices = autoMatch("clv-nps", table[0] as string[]);
    expect(fractionFields("clv-nps", table, 0, choices)).toEqual(["margin"]);
    const mapped = buildMappedTable("clv-nps", table, 0, choices, { convertFields: ["margin"] });
    expect(mapped[1]?.[3]).toBe("40");
    expect(mapped[2]?.[3]).toBe("35");
  });
});
