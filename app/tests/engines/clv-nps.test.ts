import { describe, expect, it } from "vitest";
import { CLV_CUSTOMER_COLUMNS, CLV_RESPONSE_COLUMNS } from "../../src/engines/clv-nps/columns.ts";
import { SEGMENT_LABEL } from "../../src/engines/clv-nps/constants.ts";
import { clvNpsContract, clvNpsPromptSummary } from "../../src/engines/clv-nps/contract.ts";
import { runClvNps } from "../../src/engines/clv-nps/index.ts";
import { ordersToClvRows } from "../../src/engines/clv-nps/orders.ts";
import type {
  ClvCustomerInputRow,
  ClvNpsRunResult,
  ClvResponseInputRow,
} from "../../src/engines/clv-nps/types.ts";
import type { OrderRow } from "../../src/engines/rfm/orders.ts";
import { matchColumn } from "../../src/engines/shared/contract.ts";
import { RESULT_SCHEMA_VERSION } from "../../src/version.ts";
import { readCsv } from "../helpers/csv.ts";
import { closeTo, describeMismatch, parseDisplayed } from "../helpers/displayed.ts";

const AS_OF = "2026-11-21";

// ---- loading inputs: through the column matcher, so the schema and the files cannot drift ----

function load<Row>(
  path: string,
  columns: readonly {
    field: string;
    aliases: readonly string[];
    label: string;
    required: boolean;
  }[],
): Row[] {
  const [header = [], ...body] = readCsv(path);
  const fields = header.map((h) => matchColumn(columns as never, h) as string | undefined);
  expect(
    fields.every((f) => f !== undefined),
    `${path} headers`,
  ).toBe(true);
  return body
    .filter((r) => r.some((c) => c !== ""))
    .map((r) => Object.fromEntries(fields.map((f, i) => [f, r[i] ?? ""])) as Row);
}

const customersOf = (ds: string) =>
  load<ClvCustomerInputRow>(`golden/clv-nps/${ds}/input.csv`, CLV_CUSTOMER_COLUMNS);
const responsesOf = (ds: string) =>
  load<ClvResponseInputRow>(`golden/clv-nps/${ds}/nps-input.csv`, CLV_RESPONSE_COLUMNS);

function runGolden(ds: string): ClvNpsRunResult {
  return runClvNps(customersOf(ds), responsesOf(ds), { asOfDate: AS_OF });
}

function expectDisplayed(what: string, actual: number | null, text: string) {
  const expected = parseDisplayed(text);
  expect(closeTo(actual, expected), describeMismatch(what, actual, text)).toBe(true);
}

// ---- small fixtures --------------------------------------------------------------------------

const cust = (o: Partial<ClvCustomerInputRow> = {}): ClvCustomerInputRow => ({
  segment: "High Value",
  aov: 200,
  frequency: 2,
  lifespan: 3,
  margin: 40,
  cac: 100,
  ...o,
});
const resp = (o: Partial<ClvResponseInputRow> = {}): ClvResponseInputRow => ({
  segment: "High Value",
  score: 9,
  ...o,
});
const run = (c: ClvCustomerInputRow[], r: ClvResponseInputRow[] = []) =>
  runClvNps(c, r, { asOfDate: AS_OF });

// ---- golden: sheet match on everything the fixes leave alone ---------------------------------

describe.each(["normal", "messy"])("CLV-NPS golden: %s", (ds) => {
  const result = runGolden(ds);
  const { customers, responses, segments, overall } = result.outputs;
  const clean = readCsv(`golden/clv-nps/${ds}/expected/data-cleaning.csv`).slice(3);
  const dashboard = readCsv(`golden/clv-nps/${ds}/expected/dashboard.csv`);

  it("stamps the engine identity and reads every row", () => {
    expect(result).toMatchObject({
      engineId: "clv-nps",
      engineVersion: "2.0.0",
      schemaVersion: RESULT_SCHEMA_VERSION,
      asOfDate: AS_OF,
      inputRowCount: 100,
    });
    expect(customers).toHaveLength(100);
    expect(responses).toHaveLength(ds === "normal" ? 300 : 200);
  });

  it("matches Data Cleaning A to L for each customer row", () => {
    customers.forEach((row, i) => {
      const sheet = clean[i] ?? [];
      const at = `row ${i + 1}`;
      expect(row.cleanedFlag === "ready", `${at} flag`).toBe((sheet[11] ?? "").includes("READY"));
      if (row.cleanedFlag === "ready") {
        expect(SEGMENT_LABEL[row.segment ?? "high"], `${at} segment`).toBe(sheet[0]);
        expectDisplayed(`${at} AOV`, row.aov, sheet[1] ?? "");
        expectDisplayed(`${at} frequency`, row.frequency, sheet[2] ?? "");
        expectDisplayed(`${at} lifespan`, row.lifespan, sheet[3] ?? "");
        expectDisplayed(`${at} margin`, (row.margin ?? 0) / 100, sheet[4] ?? "");
        expectDisplayed(`${at} CAC`, row.cac, sheet[5] ?? "");
        // Churn Risk (K) with the sheet's payback, which is paid from sales (F4 changes it).
        const salesPayback =
          row.cac !== null && row.cac > 0 && row.aov && row.frequency
            ? row.cac / ((row.aov * row.frequency) / 12)
            : null;
        const sheetRisk =
          (row.ratio !== null && row.ratio < 1.5) || (salesPayback !== null && salesPayback > 24);
        expect(sheetRisk, `${at} churn risk`).toBe((sheet[10] ?? "").includes("HIGH RISK"));
      }
      expectDisplayed(`${at} basic CLV`, row.basicClv, sheet[6] ?? "");
      expectDisplayed(`${at} margin CLV`, row.marginClv, sheet[7] ?? "");
      expectDisplayed(`${at} CLV:CAC`, row.ratio, sheet[9] ?? "");
    });
  });

  it("matches Data Cleaning M to Q for each response row", () => {
    responses.forEach((row, i) => {
      const sheet = clean[i] ?? [];
      const at = `response ${i + 1}`;
      expect(row.cleanedFlag === "ready", `${at} flag`).toBe((sheet[16] ?? "").includes("READY"));
      if (row.cleanedFlag === "ready") {
        expect(SEGMENT_LABEL[row.segment ?? "high"], `${at} segment`).toBe(sheet[13]);
        expectDisplayed(`${at} score`, row.score, sheet[14] ?? "");
        expect(row.category, `${at} category`).toBe((sheet[15] ?? "").toLowerCase());
      }
      if (ds === "normal") {
        // dd/mm/yyyy in the sheet, ISO here. The messy file has slash dates that Sheets reads month first.
        const [d, m, y] = (sheet[12] ?? "").split("/");
        expect(row.date, `${at} date`).toBe(`${y}-${m}-${d}`);
      }
    });
  });

  it("matches the segment means of Dashboard panel 2", () => {
    const head = dashboard.findIndex((r) => r[0] === "Segment" && r[1] === "Avg AOV");
    expect(head).toBeGreaterThan(0);
    const line = (label: string) => dashboard.slice(head).find((r) => r[0] === label) ?? [];
    for (const s of ["high", "mid", "low"] as const) {
      const sheet = line(SEGMENT_LABEL[s]);
      const f = segments[s];
      expectDisplayed(`${s} AOV`, f.meanAov, sheet[1] ?? "");
      expectDisplayed(`${s} frequency`, f.meanFrequency, sheet[2] ?? "");
      expectDisplayed(`${s} lifespan`, f.meanLifespan, sheet[3] ?? "");
      expectDisplayed(`${s} margin`, (f.meanMargin ?? 0) / 100, sheet[4] ?? "");
      expectDisplayed(`${s} basic CLV`, f.meanBasicClv, sheet[5] ?? "");
      expectDisplayed(`${s} margin CLV`, f.meanMarginClv, sheet[6] ?? "");
    }
    expectDisplayed("all margin CLV", overall.meanMarginClv, line("ALL SEGMENTS")[6] ?? "");
  });

  it("matches the Calculations summary rows that the fixes leave alone", () => {
    const calc = readCsv(`golden/clv-nps/${ds}/expected/calculations.csv`);
    const named = (name: string) => calc.find((r) => r[0] === name)?.[1] ?? "";
    expectDisplayed("CalcAvgCLV", overall.meanMarginClv, named("CalcAvgCLV"));
    expectDisplayed("CalcTotalReady", overall.customers, named("CalcTotalReady"));
    if (ds === "normal") {
      // Messy carries W8 (bad scores in the shares), so only the clean file matches.
      expectDisplayed("promoters", overall.promoterPct, named("CalcPromoterPct"));
      expectDisplayed("passives", overall.passivePct, named("CalcPassivePct"));
      expectDisplayed("detractors", overall.detractorPct, named("CalcDetractorPct"));
    }
  });
});

// ---- hand-checked values of the approved spec (section 7) ------------------------------------

describe("CLV-NPS 2.0.0 hand-checked, normal", () => {
  const { overall, segments, customers, planner } = runGolden("normal").outputs;

  it("counts customers and responses, and gives NPS by segment (F1, F2)", () => {
    expect([overall.customers, overall.responses]).toEqual([100, 300]);
    expect([overall.promoters, overall.passives, overall.detractors]).toEqual([133, 85, 82]);
    expect(overall.nps).toBeCloseTo(17.0, 1);
    expect(segments.high.nps).toBeCloseTo(16.2, 1);
    expect(segments.mid.nps).toBeCloseTo(17.2, 1);
    expect(segments.low.nps).toBeCloseTo(17.6, 1);
    expect([overall.npsBand, segments.high.npsBand]).toEqual(["monitor", "monitor"]);
    expect(segments.high.npsVsOverall).toBeCloseTo(-0.8, 1);
  });

  it("takes the ratio and payback from totals (F5)", () => {
    expect(overall.clvCac).toBeCloseTo(33.65, 2);
    expect(overall.clvCacBand).toBe("healthy");
    expect(overall.payback).toBeCloseTo(1.71, 2);
    expect(overall.paybackBand).toBe("healthy");
    expect(segments.high.clvCac).toBeCloseTo(39.31, 2);
    expect(segments.mid.clvCac).toBeCloseTo(35.86, 2);
    expect(segments.low.clvCac).toBeCloseTo(27.01, 2);
    expect(segments.high.payback).toBeCloseTo(1.77, 2);
    expect(segments.mid.payback).toBeCloseTo(1.47, 2);
    expect(segments.low.payback).toBeCloseTo(1.94, 2);
  });

  it("pays back from gross margin (F4)", () => {
    const paybacks = customers.map((r) => r.payback ?? 0);
    expect(paybacks.filter((p) => p > 12)).toHaveLength(8);
    expect(paybacks.filter((p) => p > 24)).toHaveLength(3);
    expect(Math.max(...paybacks)).toBeCloseTo(69.9, 1);
  });

  it("names the money at risk from the at-risk customers' own CLV (F6, F7)", () => {
    expect(overall.poorReturnCount).toBe(4);
    expect(overall.revenueAtRisk).toBeCloseTo(13050.24, 2);
    expect(segments.high.revenueAtRisk).toBeCloseTo(7780.7, 2);
    expect(segments.mid.revenueAtRisk).toBeCloseTo(486.95, 2);
    expect(segments.low.revenueAtRisk).toBeCloseTo(4782.6, 2);
    expect(overall.recoverable).toBeCloseTo(7830.14, 1);
    expect(planner.map((p) => p.priority)).toEqual(["P1", "P2", "P3"]);
    const atRisk =
      segments.high.revenueAtRisk + segments.mid.revenueAtRisk + segments.low.revenueAtRisk;
    expect(atRisk).toBeCloseTo(overall.revenueAtRisk, 6);
  });

  it("scores Row Health Watch 96 and Act 4 (F1)", () => {
    expect(overall.rowHealth).toEqual({ healthy: 0, monitor: 96, critical: 4 });
  });

  it("has no thirds and no linked matrix", () => {
    const out = runGolden("normal").outputs;
    expect(out.segmentsDerived).toBe(false);
    expect(out.matrix).toBeNull();
    expect(out.trend.length).toBeGreaterThan(0);
  });
});

describe("CLV-NPS 2.0.0 hand-checked, messy", () => {
  const result = runGolden("messy");
  const { overall, segments, customers, responses } = result.outputs;

  it("reads 89 of 100 customers and 183 of 200 responses (F3)", () => {
    expect([overall.customers, overall.responses]).toEqual([89, 183]);
    expect(customers.filter((r) => r.cleanedFlag === "flagged")).toHaveLength(11);
    expect(responses.filter((r) => r.cleanedFlag === "flagged")).toHaveLength(17);
    const shares =
      (overall.promoterPct ?? 0) + (overall.passivePct ?? 0) + (overall.detractorPct ?? 0);
    expect(shares).toBeCloseTo(1, 9);
    expect(overall.promoterPct).toBeCloseTo(0.519, 3);
    expect(overall.passivePct).toBeCloseTo(0.284, 3);
    expect(overall.detractorPct).toBeCloseTo(0.197, 3);
  });

  it("gives NPS by segment", () => {
    expect(overall.nps).toBeCloseTo(32.2, 1);
    expect(segments.high.nps).toBeCloseTo(34.8, 1);
    expect(segments.mid.nps).toBeCloseTo(20.3, 1);
    expect(segments.low.nps).toBeCloseTo(41.4, 1);
  });

  it("takes the ratio and payback from the 85 rows with a CAC", () => {
    expect(overall.cacRows).toBe(85);
    expect(overall.clvCac).toBeCloseTo(26.34, 2);
    expect(overall.payback).toBeCloseTo(1.87, 2);
  });

  it("counts poor return, money at risk and Row Health", () => {
    expect(overall.poorReturnCount).toBe(7);
    expect(overall.revenueAtRisk).toBeCloseTo(44068.7, 2);
    expect(overall.rowHealth).toEqual({ healthy: 0, monitor: 82, critical: 7 });
  });

  it("reports flagged rows with a reason", () => {
    const notes = result.warnings.map((w) => w.message).join("\n");
    expect(notes).toContain("Score is not a whole number from 0 to 10");
    expect(notes).toContain("Gross Margin is");
  });
});

// ---- small fixtures --------------------------------------------------------------------------

describe("CLV-NPS rows", () => {
  it("works out a basic row", () => {
    const [row] = run([cust()]).outputs.customers;
    expect(row).toMatchObject({ basicClv: 1200, marginClv: 480, cleanedFlag: "ready" });
    expect(row?.monthlyMargin).toBeCloseTo(13.33, 2);
    expect(row?.payback).toBeCloseTo(7.5, 6);
    expect(row?.ratio).toBeCloseTo(4.8, 6);
    expect(row?.poorReturn).toBe(false);
  });

  it("keeps a payback of exactly 24 months and flags 241", () => {
    const at = (cac: number) =>
      run([cust({ aov: 100, frequency: 3, lifespan: 5, margin: 40, cac })]).outputs.customers[0];
    expect(at(240)).toMatchObject({ payback: 24, ratio: 2.5, poorReturn: false });
    expect(at(241)?.poorReturn).toBe(true);
  });

  it("keeps a ratio of exactly 1.5 and flags a CAC of 101", () => {
    const at = (cac: number) =>
      run([cust({ aov: 125, frequency: 3, lifespan: 1, margin: 40, cac })]).outputs.customers[0];
    expect(at(100)).toMatchObject({
      ratio: 1.5,
      ratioBand: "monitor",
      payback: 8,
      poorReturn: false,
    });
    expect(at(101)?.poorReturn).toBe(true);
  });

  it("leaves payback, ratio and poor return blank without a CAC, and scores health from NPS", () => {
    // Two promoters make NPS 100, so the band is healthy. CAC blank and CAC 0 read the same.
    for (const cac of ["", 0]) {
      const out = run([cust({ cac })], [resp({ score: 9 }), resp({ score: 10 })]).outputs;
      expect(out.customers[0]).toMatchObject({
        cleanedFlag: "ready",
        payback: null,
        ratio: null,
        poorReturn: null,
        npsBand: "healthy",
        healthScore: 100,
        rowHealth: "healthy",
      });
    }
  });

  it("flags 8.5, -1 and 11 as scores and reads ' 9 '", () => {
    const out = run(
      [cust()],
      [8.5, -1, 11, " 9 "].map((score) => resp({ score })),
    ).outputs;
    expect(out.responses.map((r) => r.cleanedFlag)).toEqual([
      "flagged",
      "flagged",
      "flagged",
      "ready",
    ]);
    expect(out.responses[3]?.category).toBe("promoter");
    expect(out.overall.responses).toBe(1);
  });

  it("gives a segment with no responses no NPS band (F9)", () => {
    const out = run(
      [cust({ segment: "Low Value" }), cust({ segment: "High Value" })],
      [resp({ segment: "High Value", score: 9 })],
    ).outputs;
    const low = out.customers[0];
    expect(out.segments.low.nps).toBeNull();
    expect(low?.npsBand).toBeNull();
    // Ratio 4.8 (34) and payback 7.5 (33) are both Good, so 67 of 67.
    expect(low?.healthScore).toBe(100);
  });

  it("computes shares for 9, 9, 7, 3", () => {
    const out = run(
      [cust()],
      [9, 9, 7, 3].map((score) => resp({ score })),
    ).outputs;
    expect(out.overall.nps).toBe(25);
    expect([out.overall.promoterPct, out.overall.passivePct, out.overall.detractorPct]).toEqual([
      0.5, 0.25, 0.25,
    ]);
  });

  it("reads segment labels loosely and flags the rest (F10)", () => {
    const labels = ["high", "Medium", "LOW VALUE", "Gold"];
    const out = run(labels.map((segment) => cust({ segment }))).outputs.customers;
    expect(out.map((r) => r.segment)).toEqual(["high", "mid", "low", null]);
    expect(out[3]?.cleanedFlag).toBe("flagged");
    expect(out[3]?.flagReasons.join()).toContain("High, Mid or Low Value");
  });

  it("flags blank labels when other rows have one", () => {
    const out = run([cust({ segment: "High" }), cust({ segment: "" })]).outputs.customers;
    expect(out[1]).toMatchObject({ segment: null, cleanedFlag: "flagged" });
  });

  it("assigns thirds of margin CLV when no row has a segment (F10)", () => {
    // Margin CLV 100 to 900: aov 100, frequency 1, lifespan 1, margin 100 to 900 / 1.
    const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) =>
      cust({ segment: undefined, aov: 100 * k, frequency: 1, lifespan: 1, margin: 100, cac: 0 }),
    );
    const out = run(rows).outputs;
    expect(out.segmentsDerived).toBe(true);
    expect(out.segmentCuts?.low).toBeCloseTo(366.67, 2);
    expect(out.segmentCuts?.high).toBeCloseTo(633.33, 2);
    expect(out.customers.map((r) => r.segment)).toEqual([
      "low",
      "low",
      "low",
      "mid",
      "mid",
      "mid",
      "high",
      "high",
      "high",
    ]);
    expect(out.customers.every((r) => r.segmentSource === "clv")).toBe(true);
  });

  it("warns when every margin looks like a fraction (F11)", () => {
    const out = run([cust({ margin: 0.4 }), cust({ margin: 0.6 })]);
    expect(out.outputs.customers.every((r) => r.cleanedFlag === "ready")).toBe(true);
    expect(out.warnings.map((w) => w.message).join()).toContain("look like fractions");
    expect(run([cust({ margin: 40 })]).warnings).toEqual([]);
  });

  it("flags bad numbers with a reason and skips empty rows", () => {
    const out = run([
      cust({ aov: "n/a" }),
      cust({ lifespan: -2 }),
      cust({ margin: 120 }),
      cust({ margin: "" }),
      {},
    ] as ClvCustomerInputRow[]);
    expect(out.outputs.customers).toHaveLength(4);
    expect(out.outputs.customers.map((r) => r.cleanedFlag)).toEqual(Array(4).fill("flagged"));
    expect(out.outputs.overall.customers).toBe(0);
    expect(out.outputs.overall.meanMarginClv).toBeNull();
  });

  it("uses the recovery rate option (F6)", () => {
    const out = runClvNps([cust({ cac: 1000 })], [], { asOfDate: AS_OF, recoveryRate: 25 });
    expect(out.outputs.overall.recoverable).toBe(out.outputs.overall.revenueAtRisk * 0.25);
  });

  it("reports repeated Customer IDs without merging", () => {
    const out = run([cust({ customerId: "C1" }), cust({ customerId: " c 1 " })]);
    expect(out.outputs.overall.customers).toBe(2);
    expect(out.warnings.map((w) => w.message).join()).toContain("more than one row");
  });
});

describe("CLV-NPS risk matrix (F8)", () => {
  it("counts a linked customer once, by the category of the latest response", () => {
    const out = run(
      [cust({ customerId: "C1" }), cust({ customerId: "C2", segment: "Low Value" })],
      [
        resp({ segment: "", customerId: " c1 ", score: 6, responseDate: "2026-10-01" }),
        resp({ segment: "", customerId: "C1", score: 9, responseDate: "2026-11-01" }),
      ],
    ).outputs;
    expect(out.matrix?.linkedCustomers).toBe(1);
    expect(out.matrix?.cells.high.promoter).toEqual({ count: 1, avgMarginClv: 480 });
    expect(out.matrix?.cells.high.detractor.count).toBe(0);
    // The linked responses reach the High Value segment through the ID.
    expect(out.segments.high.responses).toBe(2);
  });

  it("is not shown without linked responses, and an unlinked response with no segment is flagged", () => {
    const out = run(
      [cust({ customerId: "C1" })],
      [resp({ segment: "", customerId: "C9" })],
    ).outputs;
    expect(out.matrix).toBeNull();
    expect(out.responses[0]?.cleanedFlag).toBe("flagged");
  });
});

describe("CLV-NPS trend", () => {
  it("lists NPS per month in order, only months with a response", () => {
    const out = run(
      [cust()],
      [
        resp({ score: 9, responseDate: "2026-02-10" }),
        resp({ score: 3, responseDate: "2026-02-20" }),
        resp({ score: 10, responseDate: "2026-01-05" }),
        resp({ score: 9 }),
      ],
    ).outputs;
    expect(out.trend).toEqual([
      { month: "2026-01", nps: 100, responses: 1 },
      { month: "2026-02", nps: 0, responses: 2 },
    ]);
    expect(out.overall.responses).toBe(4);
  });
});

// ---- the orders shortcut (spec section 6) ----------------------------------------------------

const order = (
  customerId: string,
  orderDate: string,
  amount: number,
  orderId?: string,
): OrderRow => ({
  customerId,
  orderDate,
  amount,
  orderId,
});

describe("CLV-NPS orders shortcut", () => {
  const options = { asOfDate: AS_OF, margin: 40, cac: 100, lifespan: 3 };

  it("turns a long customer into a row", () => {
    const { rows, lifespan } = ordersToClvRows(
      [order("A", "2025-01-10", 100), order("A", "2025-06-10", 200), order("A", "2026-11-01", 300)],
      options,
    );
    expect(lifespan).toEqual({ years: 3, source: "user" });
    expect(rows[0]).toMatchObject({ customerId: "A", aov: 200, margin: 40, cac: 100 });
    expect(rows[0]?.frequency as number).toBeCloseTo(1.6103, 4);
    const row = run(rows).outputs.customers[0];
    expect(row?.marginClv).toBeCloseTo(386.47, 2);
    expect(row?.ratio).toBeCloseTo(3.86, 2);
    expect(row?.payback).toBeCloseTo(9.32, 2);
    expect(row?.segmentSource).toBe("clv");
  });

  it("counts a customer seen for less than a year as a year", () => {
    const { rows } = ordersToClvRows([order("N", "2026-10-01", 500)], options);
    expect(rows[0]?.frequency).toBe(1);
    expect(rows[0]?.aov).toBe(500);
  });

  it("counts distinct order ids as one order each", () => {
    const { rows } = ordersToClvRows(
      [
        order("A", "2026-01-01", 50, "o1"),
        order("A", "2026-01-01", 150, "o1"),
        order("A", "2026-03-01", 100, "o2"),
      ],
      options,
    );
    expect(rows[0]?.aov).toBe(150);
  });

  const base = (n: number, churned: number): OrderRow[] =>
    Array.from({ length: n }, (_, k) => k).flatMap((k) => [
      order(`B${k}`, "2024-01-01", 100),
      ...(k >= churned ? [order(`B${k}`, "2026-10-01", 100)] : []),
    ]);

  it("works out the business lifespan from churn", () => {
    const { rows, lifespan, warnings } = ordersToClvRows(base(40, 10), {
      asOfDate: AS_OF,
      margin: 40,
    });
    expect(rows).toHaveLength(40);
    expect(lifespan).toEqual({ years: 4, source: "data" });
    expect(warnings).toEqual([]);
    expect(rows[0]?.lifespan).toBe(4);
  });

  it("caps the lifespan at 10 years, also when nobody churned", () => {
    expect(ordersToClvRows(base(40, 1), { asOfDate: AS_OF, margin: 40 }).lifespan.years).toBe(10);
    expect(ordersToClvRows(base(40, 0), { asOfDate: AS_OF, margin: 40 }).lifespan.years).toBe(10);
  });

  it("assumes 3 years with fewer than 30 base customers and says so", () => {
    const { lifespan, warnings } = ordersToClvRows(base(29, 5), { asOfDate: AS_OF, margin: 40 });
    expect(lifespan).toEqual({ years: 3, source: "default" });
    expect(warnings.map((w) => w.message).join()).toContain("3 years");
  });

  it("leaves out bad orders and says why", () => {
    const { rows, warnings } = ordersToClvRows(
      [
        order("", "2026-01-01", 10),
        order("A", "not a date", 10),
        order("A", "2026-01-01", -5),
        order("A", "2026-01-01", 20),
      ],
      options,
    );
    expect(rows).toHaveLength(1);
    expect(warnings).toHaveLength(3);
  });
});

// ---- the contract ----------------------------------------------------------------------------

describe("CLV-NPS contract", () => {
  it("names the engine and its two input schemas", () => {
    expect(clvNpsContract).toMatchObject({ id: "clv-nps", version: "2.0.0" });
    expect(clvNpsContract.customerColumns.map((c) => c.field)).toEqual([
      "customerId",
      "segment",
      "aov",
      "frequency",
      "lifespan",
      "margin",
      "cac",
    ]);
    expect(clvNpsContract.responseColumns.map((c) => c.field)).toEqual([
      "responseDate",
      "segment",
      "score",
      "verbatim",
      "customerId",
    ]);
  });

  it("recognises every label and alias of every column", () => {
    for (const [columns] of [[CLV_CUSTOMER_COLUMNS], [CLV_RESPONSE_COLUMNS]] as const) {
      for (const column of columns as readonly {
        field: string;
        label: string;
        aliases: readonly string[];
      }[]) {
        expect(matchColumn(columns as never, column.label), column.label).toBe(column.field);
        for (const alias of column.aliases) {
          expect(matchColumn(columns as never, alias), alias).toBe(column.field);
        }
      }
    }
  });

  it("builds a prompt summary with aggregates only", () => {
    const result = runClvNps(
      [cust({ customerId: "SECRET-1" })],
      [resp({ verbatim: "very private words", customerId: "SECRET-1" })],
      { asOfDate: AS_OF },
    );
    const summary = clvNpsPromptSummary(result);
    const text = JSON.stringify(summary);
    expect(text).not.toContain("SECRET-1");
    expect(text).not.toContain("private");
    expect(summary).toMatchObject({
      engineId: "clv-nps",
      inputRows: 1,
      usedRows: 1,
      flaggedRows: 0,
    });
    expect(summary.groups[0]?.items.map((i) => i.id)).toEqual(["high", "mid", "low"]);
  });
});
