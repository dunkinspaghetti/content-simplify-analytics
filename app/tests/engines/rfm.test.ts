import { describe, expect, it } from "vitest";
import {
  DEFAULT_THRESHOLDS,
  KPI_BENCHMARK,
  PLANNER_DEFAULTS,
  type RfmInputRow,
  type RfmKpiId,
  type RfmRow,
  type RfmRunResult,
  type RfmSegment,
  runRfm,
  SEGMENT_ACTION,
  SEGMENT_LABEL,
  SEGMENTS,
} from "../../src/engines/rfm/index.ts";
import type { RawCell } from "../../src/engines/shared/numbers.ts";
import { RESULT_SCHEMA_VERSION } from "../../src/version.ts";
import { readCsv } from "../helpers/csv.ts";
import { closeTo, describeMismatch, parseDisplayed } from "../helpers/displayed.ts";

// The date the golden capture was taken (golden/rfm/normal/capture.json).
const AS_OF = "2026-10-01";

// ---- loading inputs -------------------------------------------------------------------------

const HEADER_FIELDS: [RegExp, keyof RfmInputRow][] = [
  [/^customer id/, "customerId"],
  [/^customer name/, "customerName"],
  [/^last purchase/, "lastPurchaseDate"],
  [/^total purchases/, "totalPurchases"],
  [/^total revenue/, "totalRevenue"],
];

function loadRows(path: string): RfmInputRow[] {
  const [header = [], ...body] = readCsv(path);
  const fields = header.map((h) => {
    const name = h.replace(/\s+/g, " ").trim().toLowerCase();
    return HEADER_FIELDS.find(([re]) => re.test(name))?.[1];
  });
  return body.map((cells) => {
    const row: Record<string, RawCell> = {};
    fields.forEach((field, i) => {
      if (field) row[field] = cells[i] ?? "";
    });
    return row as unknown as RfmInputRow;
  });
}

function run(rows: RfmInputRow[], asOfDate = AS_OF): RfmRunResult {
  return runRfm(rows, { asOfDate });
}

// The golden capture ran with the sheet's cut points. Engine 2.0.0 sets frequency and money cuts
// from the data (F3), so the sheet match passes the sheet's cuts as typed ones (spec section 6).
function runWithSheetCuts(rows: RfmInputRow[]): RfmRunResult {
  return runRfm(rows, { asOfDate: AS_OF, thresholds: DEFAULT_THRESHOLDS });
}

function row(overrides: Partial<RfmInputRow> = {}): RfmInputRow {
  return {
    customerId: "C1",
    customerName: "Test Person",
    lastPurchaseDate: "2026-09-20",
    totalPurchases: 12,
    totalRevenue: 6000,
    ...overrides,
  };
}

// ---- mapping sheet labels to engine codes (kept out of src, labels belong to the UI) ---------

function bandOf(text: string) {
  if (text.includes("🟢")) return "healthy";
  if (text.includes("🟡")) return "monitor";
  if (text.includes("🔴")) return "critical";
  return null;
}

function segmentOfLabel(text: string): RfmSegment | null {
  return SEGMENTS.find((s) => text.includes(SEGMENT_LABEL[s])) ?? null;
}

function priorityOf(text: string) {
  if (text.includes("High")) return "high";
  if (text.includes("Medium")) return "medium";
  if (text.includes("Low")) return "low";
  return null;
}

// "03/07/2025" in the export is 3 July 2025.
function isoFromSheetDate(text: string): string | null {
  const [d, m, y] = text.split("/");
  return d && m && y ? `${y}-${m}-${d}` : null;
}

// The sheet export writes an em dash (U+2014) where the script file has a comma (see D-30).
function noDash(text: string): string {
  return text.replaceAll(" \u2014 ", ", ");
}

function cell(table: string[][], rowIndex: number, col: number): string {
  return table[rowIndex]?.[col] ?? "";
}

function findRow(table: string[][], col: number, label: string): number {
  const index = table.findIndex((r) => (r[col] ?? "").includes(label));
  if (index === -1) throw new Error(`Row "${label}" not found in column ${col}`);
  return index;
}

// ---- golden: rfm/normal -----------------------------------------------------------------------

describe("golden rfm/normal", () => {
  const rows = loadRows("golden/rfm/normal/input.csv");
  const result = runWithSheetCuts(rows);
  const { outputs } = result;
  const mismatches = (list: string[]) => expect(list).toEqual([]);

  it("reads the 200 input rows and scores all of them", () => {
    expect(rows).toHaveLength(200);
    expect(result.inputRowCount).toBe(200);
    expect(outputs.rows).toHaveLength(200);
    expect(outputs.summary.totalReady).toBe(200);
    expect(result.warnings).toEqual([]);
  });

  it("matches the Data Cleaning tab, every cell of every row", () => {
    const sheet = readCsv("golden/rfm/normal/expected/data-cleaning.csv");
    const bad: string[] = [];
    const num = (what: string, actual: number | null, text: string) => {
      if (!closeTo(actual, parseDisplayed(text))) bad.push(describeMismatch(what, actual, text));
    };
    outputs.rows.forEach((r, i) => {
      const at = (col: number) => cell(sheet, i + 2, col);
      const tag = `row ${i + 1} (${r.customerId})`;
      if (at(0) !== r.customerId) bad.push(`${tag}: id ${r.customerId} vs ${at(0)}`);
      if (at(1) !== r.customerName) bad.push(`${tag}: name ${r.customerName} vs ${at(1)}`);
      if (isoFromSheetDate(at(2)) !== r.lastPurchaseDate) {
        bad.push(`${tag}: date ${r.lastPurchaseDate} vs ${at(2)}`);
      }
      num(`${tag} purchases`, r.totalPurchases, at(3));
      num(`${tag} revenue`, r.totalRevenue, at(4));
      num(`${tag} AOV`, r.aov, at(5));
      num(`${tag} days since`, r.daysSince, at(6));
      num(`${tag} R`, r.rScore, at(7));
      num(`${tag} F`, r.fScore, at(8));
      num(`${tag} M`, r.mScore, at(9));
      num(`${tag} composite`, r.composite, at(10));
      // Segment (F1) and churn risk (F2) are replaced by the grid and the recency rule. They are
      // checked against hand-worked values further down, not against the sheet.
      const flag = at(13).includes("READY") ? "ready" : "flagged";
      if (flag !== r.cleanedFlag) bad.push(`${tag}: flag ${r.cleanedFlag} vs ${at(13)}`);
    });
    mismatches(bad);
  });

  it("leaves no READY row below the data", () => {
    const sheet = readCsv("golden/rfm/normal/expected/data-cleaning.csv");
    for (let i = rows.length + 2; i < sheet.length; i++) {
      expect(cell(sheet, i, 0)).toBe("");
      expect(cell(sheet, i, 13)).toBe("");
    }
  });

  it("matches the RFM Scoring tab: health flag, row health and the summary block", () => {
    const sheet = readCsv("golden/rfm/normal/expected/rfm-scoring.csv");
    const bad: string[] = [];
    outputs.rows.forEach((r, i) => {
      const tag = `row ${i + 1} (${r.customerId})`;
      if (cell(sheet, i + 2, 0) !== r.customerId) bad.push(`${tag}: id`);
      if (bandOf(cell(sheet, i + 2, 13)) !== r.healthFlag) {
        bad.push(`${tag}: health ${r.healthFlag} vs ${cell(sheet, i + 2, 13)}`);
      }
      if (!closeTo(r.rowHealth, parseDisplayed(cell(sheet, i + 2, 14)))) {
        bad.push(`${tag}: row health ${r.rowHealth} vs ${cell(sheet, i + 2, 14)}`);
      }
      if (cell(sheet, i + 2, 15) !== "✓ LIVE") bad.push(`${tag}: feed marker`);
    });
    mismatches(bad);

    const labels = findRow(sheet, 0, "Total Customers (READY)");
    const at = (col: number) => cell(sheet, labels + 1, col);
    const s = outputs.summary;
    const expected: [string, number | null, string][] = [
      ["total ready", s.totalReady, at(0)],
      // Segment counts, segment revenue and high churn are replaced (F1, F2).
      ["avg composite", s.avgComposite, at(8)],
      ["total revenue", s.totalRevenue, at(9)],
      ["avg R", s.avgRScore, at(14)],
      ["avg F", s.avgFScore, at(15)],
    ];
    mismatches(
      expected
        .filter(([, actual, text]) => !closeTo(actual, parseDisplayed(text)))
        .map(([what, actual, text]) => describeMismatch(what, actual, text)),
    );
  });

  it("matches the Segment Summary tab: scorecard, KPIs, distribution and panels", () => {
    const sheet = readCsv("golden/rfm/normal/expected/segment-summary.csv");
    const bad: string[] = [];
    const check = (what: string, actual: number | null, text: string) => {
      if (!closeTo(actual, parseDisplayed(text))) bad.push(describeMismatch(what, actual, text));
    };

    outputs.dashboard.segments.forEach((line, i) => {
      const r = 5 + i;
      if (segmentOfLabel(cell(sheet, r, 1)) !== line.segment) bad.push(`segment order at row ${r}`);
      // Customers and revenue per segment are replaced (F1). Order and action text still match.
      if (line.action !== cell(sheet, r, 6)) bad.push(`${line.segment} action text`);
    });

    const kpiLabels: Record<RfmKpiId, string> = {
      totalCustomers: "Total Customers (READY)",
      avgComposite: "Avg RFM Composite Score",
      totalRevenue: "Total Revenue (READY)",
      championRevenueShare: "Champion Revenue Share",
      atRiskRevenueShare: "At-Risk Revenue Share",
      highChurnCustomers: "High Churn Risk Customers",
      avgRecencyScore: "Avg Recency Score",
      avgFrequencyScore: "Avg Frequency Score",
    };
    // Values and bands the fixes leave alone. The segment shares and the high churn count are
    // replaced (F1, F2), and Avg composite loses its band (F6).
    const replaced: RfmKpiId[] = [
      "championRevenueShare",
      "atRiskRevenueShare",
      "highChurnCustomers",
    ];
    for (const line of outputs.dashboard.kpis) {
      const r = findRow(sheet, 8, kpiLabels[line.kpi]);
      if (KPI_BENCHMARK[line.kpi] !== cell(sheet, r, 10) && line.kpi !== "avgComposite") {
        bad.push(`${line.kpi} benchmark text`);
      }
      if (replaced.includes(line.kpi)) continue;
      check(line.kpi, line.value, cell(sheet, r, 9));
      if (line.kpi === "avgComposite") {
        if (line.band !== null) bad.push("avg composite must carry no band (F6)");
      } else if (bandOf(cell(sheet, r, 11)) !== line.band) {
        bad.push(`${line.kpi} status ${line.band} vs ${cell(sheet, r, 11)}`);
      }
    }

    const panel = (label: string) => cell(sheet, findRow(sheet, 1, label), 2);
    const rc = outputs.dashboard.revenueConcentration;
    check("total revenue", rc.totalRevenue, panel("Total Revenue (All Segments)"));

    const dq = outputs.dashboard.dataQuality;
    check("scored", dq.customersScored, panel("Customers Scored (READY)"));
    check("raw rows", dq.rawRows, panel("Raw Rows Entered"));
    check("flagged", dq.flaggedRows, panel("Flagged / Incomplete Rows"));
    mismatches(bad);
  });

  it("matches the Campaign Planner tab", () => {
    const sheet = readCsv("golden/rfm/normal/expected/campaign-planner.csv");
    const bad: string[] = [];
    outputs.planner.forEach((line, i) => {
      const r = 3 + i;
      const tag = line.segment;
      if (segmentOfLabel(cell(sheet, r, 0)) !== line.segment) bad.push(`${tag}: segment order`);
      if (cell(sheet, r, 2) !== line.channel) bad.push(`${tag}: channel`);
      if (cell(sheet, r, 3) !== line.campaignType) bad.push(`${tag}: campaign type`);
      if (noDash(cell(sheet, r, 4)) !== line.offer) bad.push(`${tag}: offer text`);
      if (priorityOf(cell(sheet, r, 5)) !== line.priority) bad.push(`${tag}: priority`);
    });
    mismatches(bad);
  });

  // Hand-checked against docs/specs/rfm.md section 6.
  it("segments the golden with the sheet cuts: At Risk 187, Hibernating 13 (F1)", () => {
    const counts = outputs.summary.segmentCounts;
    expect(counts).toEqual({
      champion: 0,
      loyal: 0,
      potential: 0,
      recent: 0,
      "at-risk": 187,
      hibernating: 13,
      lost: 0,
    });
    expect(outputs.summary.highChurnCount).toBe(200);
    expect(outputs.dashboard.kpis.find((k) => k.kpi === "highChurnCustomers")?.value).toBe(200);
  });

  it("re-reads C0001 as At Risk and High, not Loyal and Stable (F1, F2)", () => {
    const c1 = outputs.rows.find((r) => r.customerId === "C0001");
    expect(c1).toMatchObject({
      daysSince: 455,
      totalPurchases: 14,
      totalRevenue: 14378,
      rScore: 1,
      fScore: 5,
      mScore: 5,
      composite: 11,
      segment: "at-risk",
      churnRisk: "high",
    });
  });

  it("sets frequency and money cuts from the data in a default run (F3)", () => {
    const d = run(rows);
    const cuts = d.outputs.cutPoints;
    expect(cuts.recency).toEqual({ cuts: [30, 60, 90, 180], source: "sheet-default" });
    expect(cuts.frequency.source).toBe("data");
    expect(cuts.monetary.source).toBe("data");
    [24.2, 20, 13, 7].forEach((v, i) => {
      expect(cuts.frequency.cuts[i]).toBeCloseTo(v, 6);
    });
    [118046.4, 80452, 41866.4, 20624].forEach((v, i) => {
      expect(cuts.monetary.cuts[i]).toBeCloseTo(v, 6);
    });
    expect(d.outputs.summary.segmentCounts).toMatchObject({
      hibernating: 70,
      "at-risk": 69,
      lost: 61,
    });
    expect(d.outputs.summary.highChurnCount).toBe(200);
    expect(d.warnings).toEqual([]);
  });

  it("records typed cuts as user and keeps the data cut for the other ladder", () => {
    const mixed = runRfm(rows, { asOfDate: AS_OF, thresholds: { monetary: [800, 700, 600, 500] } });
    expect(mixed.outputs.cutPoints.monetary.source).toBe("user");
    expect(mixed.outputs.cutPoints.frequency.source).toBe("data");
  });

  it("uses the Control Center thresholds the capture ran with", () => {
    const sheet = readCsv("golden/rfm/normal/expected/control-center.csv");
    const cuts = (label: string) =>
      [5, 6, 7, 8].map((col) => Number(cell(sheet, findRow(sheet, 4, label), col)));
    expect(cuts("Recency (days)")).toEqual([...DEFAULT_THRESHOLDS.recency]);
    expect(cuts("Frequency (orders)")).toEqual([...DEFAULT_THRESHOLDS.frequency]);
    expect(cuts("Monetary (revenue)")).toEqual([...DEFAULT_THRESHOLDS.monetary]);
  });

  it("stamps the result envelope", () => {
    expect(result.engineId).toBe("rfm");
    expect(result.schemaVersion).toBe(RESULT_SCHEMA_VERSION);
    expect(result.asOfDate).toBe(AS_OF);
  });
});

// ---- structural: rfm/messy has no expected files yet -------------------------------------------

describe("rfm/messy structure", () => {
  const rows = loadRows("golden/rfm/messy/input.csv");
  const result = run(rows);

  it("never throws and accounts for every row that has a Customer ID", () => {
    expect(result.inputRowCount).toBe(160);
    const { rows: out, summary } = result.outputs;
    const flagged = out.filter((r) => r.cleanedFlag === "flagged").length;
    expect(summary.totalReady + flagged).toBe(out.length);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(flagged).toBeGreaterThan(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("keeps every aggregate to ready rows only", () => {
    const { rows: out, summary } = result.outputs;
    const ready = out.filter((r) => r.cleanedFlag === "ready");
    expect(summary.totalRevenue).toBe(ready.reduce((t, r) => t + (r.totalRevenue ?? 0), 0));
    const counted = Object.values(summary.segmentCounts).reduce((t, n) => t + n, 0);
    expect(counted).toBe(summary.totalReady);
  });

  it("reads the day first, year first and month name dates the fixture uses", () => {
    const byId = new Map(result.outputs.rows.map((r) => [r.customerId, r]));
    expect(byId.get("C0001")?.lastPurchaseDate).toBe("2024-11-18");
    expect(byId.get("C0002")?.lastPurchaseDate).toBe("2024-06-25");
    expect(byId.get("C0004")?.lastPurchaseDate).toBe("2024-08-13");
    expect(byId.get("C0007")?.lastPurchaseDate).toBe("2025-09-24");
  });
});

// ---- scoring bins, ties and blanks ---------------------------------------------------------------

// The date n days before AS_OF, as YYYY-MM-DD.
function daysAgo(n: number): string {
  return new Date(Date.UTC(2026, 9, 1) - n * 86_400_000).toISOString().slice(0, 10);
}

describe("scoring", () => {
  const score = (over: Partial<RfmInputRow>) => {
    const r = run([row(over)]).outputs.rows[0] as RfmRow;
    return r;
  };

  it("scores recency from days since, a tie going to the better score", () => {
    // AS_OF 2026-10-01: 30 days earlier is 2026-09-01.
    const days = daysAgo;
    const cases: [number, number][] = [
      [0, 5],
      [30, 5],
      [31, 4],
      [60, 4],
      [61, 3],
      [90, 3],
      [91, 2],
      [180, 2],
      [181, 1],
    ];
    for (const [n, expected] of cases) {
      const r = score({ lastPurchaseDate: days(n) });
      expect(r.daysSince).toBe(n);
      expect(r.rScore, `${n} days`).toBe(expected);
    }
  });

  it("scores frequency, a tie going to the better score", () => {
    const cases: [number, number][] = [
      [1, 1],
      [2, 2],
      [3, 3],
      [5, 3],
      [6, 4],
      [9, 4],
      [10, 5],
      [50, 5],
    ];
    for (const [n, expected] of cases)
      expect(score({ totalPurchases: n }).fScore, `${n}`).toBe(expected);
  });

  it("scores monetary, a tie going to the better score", () => {
    const cases: [number, number][] = [
      [0, 1],
      [499.99, 1],
      [500, 2],
      [999, 2],
      [1000, 3],
      [1999, 3],
      [2000, 4],
      [4999, 4],
      [5000, 5],
    ];
    for (const [n, expected] of cases)
      expect(score({ totalRevenue: n }).mScore, `${n}`).toBe(expected);
  });

  // Hand-checked in docs/specs/rfm.md section 6. Fewer than 30 rows, so the sheet cuts apply.
  it("reads the segment from the R Score and FM (F1)", () => {
    const at = (days: number, purchases: number, revenue: number) =>
      score({ lastPurchaseDate: daysAgo(days), totalPurchases: purchases, totalRevenue: revenue });
    const shown = (r: RfmRow) => [r.rScore, (r.fScore ?? 0) + (r.mScore ?? 0), r.segment];
    expect(at(10, 10, 5000)).toMatchObject({ rScore: 5, segment: "champion", churnRisk: "stable" });
    expect(shown(at(10, 10, 5000))).toEqual([5, 10, "champion"]);
    expect(shown(at(75, 6, 5000))).toEqual([3, 9, "loyal"]);
    expect(shown(at(75, 3, 1000))).toEqual([3, 6, "potential"]);
    expect(shown(at(20, 1, 100))).toEqual([5, 2, "recent"]);
    expect(shown(at(120, 3, 2000))).toEqual([2, 7, "at-risk"]);
    expect(shown(at(400, 3, 1000))).toEqual([1, 6, "hibernating"]);
    expect(shown(at(400, 1, 100))).toEqual([1, 2, "lost"]);
    // FM edges. R 4: FM 8 is Champion, FM 7 is Potential. R 1: FM 5 is Hibernating, FM 4 is Lost.
    expect(shown(at(45, 6, 2000))).toEqual([4, 8, "champion"]);
    expect(shown(at(45, 3, 2000))).toEqual([4, 7, "potential"]);
    expect(shown(at(400, 3, 500))).toEqual([1, 5, "hibernating"]);
    expect(shown(at(400, 2, 500))).toEqual([1, 4, "lost"]);
  });

  it("covers every R and FM cell of the grid, all seven segments reachable (F1)", () => {
    const seen = new Set<string>();
    const fm = { high: [5, 5], mid: [3, 3], low: [1, 1] } as const;
    for (const days of [10, 45, 75, 120, 400]) {
      for (const [f, m] of Object.values(fm)) {
        const purchases = { 5: 10, 3: 3, 1: 1 }[f as 1 | 3 | 5];
        const revenue = { 5: 5000, 3: 1000, 1: 0 }[m as 1 | 3 | 5];
        const r = score({
          lastPurchaseDate: daysAgo(days),
          totalPurchases: purchases,
          totalRevenue: revenue,
        });
        if (r.segment) seen.add(r.segment);
      }
    }
    expect([...seen].sort()).toEqual([...SEGMENTS].sort());
  });

  it("flags high churn risk from recency alone, R 2 or less (F2)", () => {
    const risk = (days: number, purchases: number, revenue: number) =>
      score({ lastPurchaseDate: daysAgo(days), totalPurchases: purchases, totalRevenue: revenue })
        .churnRisk;
    // A heavy buyer who has gone quiet is high risk. The old rule called this Stable.
    expect(risk(400, 10, 6000)).toBe("high");
    expect(risk(400, 1, 0)).toBe("high");
    expect(risk(91, 1, 0)).toBe("high");
    expect(risk(90, 1, 0)).toBe("stable");
    expect(risk(10, 1, 0)).toBe("stable");
  });

  it("computes health flag and row health", () => {
    expect(score({})).toMatchObject({ healthFlag: "healthy", rowHealth: 100 });
    expect(score({ lastPurchaseDate: "2026-07-20" })).toMatchObject({
      healthFlag: "monitor",
      rowHealth: 84,
    });
    expect(score({ lastPurchaseDate: "2025-01-01" })).toMatchObject({
      healthFlag: "critical",
      rowHealth: 67,
    });
  });

  it("derives AOV and rounds nothing", () => {
    expect(score({ totalPurchases: 3, totalRevenue: 100 }).aov).toBeCloseTo(100 / 3, 10);
  });

  it("takes custom thresholds", () => {
    const result = runRfm([row({ totalRevenue: 700 })], {
      asOfDate: AS_OF,
      thresholds: { monetary: [800, 700, 600, 500] },
    });
    expect(result.outputs.rows[0]?.mScore).toBe(4);
  });
});

// ---- cleaning edge cases ---------------------------------------------------------------------------

describe("cleaning", () => {
  const first = (over: Partial<RfmInputRow>) => run([row(over)]);

  it("trims the id, collapses spaces and capitalises names like PROPER", () => {
    const r = first({ customerId: "  C9  ", customerName: "  maya   RAI-o'brien " }).outputs
      .rows[0];
    expect(r?.customerId).toBe("C9");
    expect(r?.customerName).toBe("Maya Rai-O'Brien");
  });

  it("allows a blank name", () => {
    const result = first({ customerName: "" });
    expect(result.outputs.rows[0]).toMatchObject({ customerName: "", cleanedFlag: "ready" });
  });

  it("skips a row with no Customer ID and reports one that holds data", () => {
    const result = run([
      row({ customerId: "" }),
      row({
        customerId: null,
        lastPurchaseDate: null,
        totalPurchases: null,
        totalRevenue: null,
        customerName: null,
      }),
    ]);
    expect(result.outputs.rows).toHaveLength(0);
    expect(result.warnings).toEqual([{ row: 1, message: "Customer ID is blank, row skipped." }]);
    expect(result.inputRowCount).toBe(2);
  });

  it("flags a missing or text date and keeps the other scores", () => {
    const missing = first({ lastPurchaseDate: "" }).outputs.rows[0];
    expect(missing).toMatchObject({
      cleanedFlag: "flagged",
      daysSince: null,
      rScore: null,
      composite: null,
      segment: null,
    });
    expect(missing?.fScore).toBe(5);
    expect(missing?.mScore).toBe(5);
    expect(missing?.healthFlag).toBeNull();
    const text = first({ lastPurchaseDate: "last spring" }).outputs.rows[0];
    expect(text?.cleanedFlag).toBe("flagged");
    expect(text?.flagReasons).toEqual(["Last Purchase Date is not a date"]);
  });

  it("flags purchases below 1, text purchases and negative revenue", () => {
    expect(first({ totalPurchases: 0 }).outputs.rows[0]?.cleanedFlag).toBe("flagged");
    expect(first({ totalPurchases: "" }).outputs.rows[0]?.cleanedFlag).toBe("flagged");
    expect(first({ totalPurchases: "n/a" }).outputs.rows[0]?.cleanedFlag).toBe("flagged");
    expect(first({ totalRevenue: -5 }).outputs.rows[0]?.cleanedFlag).toBe("flagged");
    expect(first({ totalRevenue: "n/a" }).outputs.rows[0]?.cleanedFlag).toBe("flagged");
  });

  it("rounds purchases down like INT and accepts text numbers with spaces and commas", () => {
    const r = first({ totalPurchases: " 7.9 ", totalRevenue: "12,345.50" }).outputs.rows[0];
    expect(r?.totalPurchases).toBe(7);
    expect(r?.totalRevenue).toBe(12345.5);
  });

  it("counts a blank revenue as 0, which the sheet does (D-31)", () => {
    const result = first({ totalRevenue: "" });
    const r = result.outputs.rows[0];
    expect(r).toMatchObject({ totalRevenue: 0, mScore: 1, cleanedFlag: "ready" });
    expect(result.warnings.map((w) => w.message)).toContain(
      "Total Revenue is blank, counted as 0 as the sheet does.",
    );
  });

  it("reads the date formats Sheets reads, and treats number cells as serials", () => {
    const date = (cell: RawCell) =>
      first({ lastPurchaseDate: cell }).outputs.rows[0]?.lastPurchaseDate;
    expect(date("2025-07-03")).toBe("2025-07-03");
    expect(date("2025/7/3")).toBe("2025-07-03");
    expect(date("2025-07-03T10:30:00")).toBe("2025-07-03");
    expect(date("25/06/2024")).toBe("2024-06-25");
    expect(date("3 Jul 2025")).toBe("2025-07-03");
    expect(date("23 March 2025")).toBe("2025-03-23");
    expect(date("Jul 3, 2025")).toBe("2025-07-03");
    expect(date(45_000)).toBe("2023-03-15");
    expect(date("31/02/2025")).toBeNull();
    expect(date("2025-13-01")).toBeNull();
    expect(date("20250703")).toBeNull();
    expect(date(0)).toBeNull();
  });

  it("reads an ambiguous slash date day first and says so once", () => {
    const result = run([
      row({ lastPurchaseDate: "07/04/2024" }),
      row({ customerId: "C2", lastPurchaseDate: "08/04/2024" }),
    ]);
    expect(result.outputs.rows[0]?.lastPurchaseDate).toBe("2024-04-07");
    const notes = result.warnings.filter((w) => w.message.includes("slashes"));
    expect(notes).toHaveLength(1);
    expect(notes[0]?.row).toBeNull();
    expect(notes[0]?.message).toContain("2 dates written with slashes");
  });

  it("flags a date after the report date and leaves it out of every aggregate (F4)", () => {
    const result = run([row({ lastPurchaseDate: "2026-10-02" }), row({ customerId: "C2" })]);
    const [future, fine] = result.outputs.rows;
    expect(future).toMatchObject({
      cleanedFlag: "flagged",
      daysSince: -1,
      rScore: null,
      composite: null,
      segment: null,
      healthFlag: null,
    });
    expect(future?.flagReasons).toEqual(["Last Purchase Date is after the report date"]);
    expect(fine?.cleanedFlag).toBe("ready");
    expect(result.outputs.summary.totalReady).toBe(1);
    expect(result.outputs.summary.totalRevenue).toBe(6000);
    expect(result.outputs.dashboard.dataQuality).toMatchObject({ rawRows: 2, flaggedRows: 1 });
    expect(
      result.warnings.some((w) => w.row === 1 && w.message.includes("after the report date")),
    ).toBe(true);
    // The report date itself is not in the future.
    expect(run([row({ lastPurchaseDate: AS_OF })]).outputs.rows[0]?.cleanedFlag).toBe("ready");
  });

  it("counts an exact repeat once (F5)", () => {
    const result = run([row(), row()]);
    expect(result.outputs.rows).toHaveLength(1);
    expect(result.outputs.summary.totalReady).toBe(1);
    expect(result.outputs.summary.totalRevenue).toBe(6000);
    expect(result.warnings.filter((w) => w.row === 2)).toEqual([
      { row: 2, message: "Row 2 repeats row 1, so it counts once." },
    ]);
    expect(result.outputs.dashboard.dataQuality).toMatchObject({ rawRows: 2, mergedRows: 1 });
  });

  it("merges rows that differ into one customer (F5)", () => {
    const result = run([
      row({
        customerId: "C9",
        customerName: "",
        lastPurchaseDate: "2026-09-01",
        totalPurchases: 2,
        totalRevenue: 300,
      }),
      row({
        customerId: "c9",
        customerName: "maya rai",
        lastPurchaseDate: "2026-09-20",
        totalPurchases: 1,
        totalRevenue: 200,
      }),
    ]);
    expect(result.outputs.rows).toHaveLength(1);
    expect(result.outputs.rows[0]).toMatchObject({
      sourceRow: 1,
      customerId: "C9",
      customerName: "Maya Rai",
      lastPurchaseDate: "2026-09-20",
      totalPurchases: 3,
      totalRevenue: 500,
      daysSince: 11,
    });
    expect(result.outputs.summary.totalReady).toBe(1);
    const note = result.warnings.find((w) => w.row === 2);
    expect(note?.message).toContain("rows 1 and 2");
    expect(result.outputs.dashboard.dataQuality.mergedRows).toBe(1);
  });

  it("does not merge a row that is flagged on its own (F5)", () => {
    const result = run([row(), row({ totalPurchases: 0 })]);
    expect(result.outputs.rows.map((r) => r.cleanedFlag)).toEqual(["ready", "flagged"]);
    expect(result.outputs.summary.totalReady).toBe(1);
  });

  it("recency counts whole days from the as-of date, not the clock", () => {
    const a = runRfm([row({ lastPurchaseDate: "2026-09-20" })], { asOfDate: "2026-10-01" });
    const b = runRfm([row({ lastPurchaseDate: "2026-09-20" })], { asOfDate: "2026-12-01" });
    expect(a.outputs.rows[0]?.daysSince).toBe(11);
    expect(b.outputs.rows[0]?.daysSince).toBe(72);
  });

  it("throws on a malformed as-of date, a programmer error", () => {
    expect(() => runRfm([row()], { asOfDate: "01/10/2026" })).toThrow();
    expect(() => runRfm([row()], { asOfDate: "2026-02-30" })).toThrow();
  });
});

// ---- summary edge cases ----------------------------------------------------------------------------

describe("summary and dashboard", () => {
  it("handles empty input without dividing by zero", () => {
    const result = run([]);
    const { summary, dashboard, planner } = result.outputs;
    expect(summary.totalReady).toBe(0);
    expect(summary.avgComposite).toBeNull();
    expect(dashboard.segments.every((s) => s.pctOfTotal === 0 && s.revenuePct === 0)).toBe(true);
    expect(planner.map((p) => p.customers)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(result.warnings).toEqual([]);
  });

  it("gives no status for an average that does not exist (D-32)", () => {
    const { kpis } = run([]).outputs.dashboard;
    const byId = (id: RfmKpiId) => kpis.find((k) => k.kpi === id);
    expect(byId("avgComposite")).toMatchObject({ value: null, band: null });
    expect(byId("avgRecencyScore")).toMatchObject({ value: null, band: null });
    // With no revenue the shares are 0, which the sheet also shows.
    expect(byId("championRevenueShare")).toMatchObject({ value: 0, band: "critical" });
    expect(byId("atRiskRevenueShare")).toMatchObject({ value: 0, band: "healthy" });
  });

  it("excludes flagged rows from every aggregate but counts them as raw rows", () => {
    const result = run([
      row(),
      row({ customerId: "C2", totalPurchases: 0, totalRevenue: 999_999 }),
    ]);
    const { summary, dashboard } = result.outputs;
    expect(summary.totalReady).toBe(1);
    expect(summary.totalRevenue).toBe(6000);
    expect(dashboard.dataQuality).toMatchObject({ customersScored: 1, rawRows: 2, flaggedRows: 1 });
  });

  it("bands the revenue shares at the sheet's cut points", () => {
    // A champion (R5 F5 M4, FM 9) with 2000, and two at-risk customers (R2 F4 M1, FM 5) with 499
    // each. At-risk share is 998 / 2998, about 0.33, which is above 0.2.
    const champion = row({ totalRevenue: 2000 });
    const atRisk = (id: string) =>
      row({ customerId: id, lastPurchaseDate: "2026-05-01", totalPurchases: 6, totalRevenue: 499 });
    const { kpis, segments } = run([champion, atRisk("C2"), atRisk("C3")]).outputs.dashboard;
    expect(segments.find((s) => s.segment === "at-risk")?.customers).toBe(2);
    expect(kpis.find((k) => k.kpi === "championRevenueShare")?.band).toBe("healthy");
    const share = kpis.find((k) => k.kpi === "atRiskRevenueShare");
    expect(share?.value).toBeCloseTo(998 / 2998, 10);
    expect(share?.band).toBe("critical");
  });

  it("shows the average composite with no band (F6)", () => {
    const line = run([row()]).outputs.dashboard.kpis.find((k) => k.kpi === "avgComposite");
    expect(line?.value).toBe(15);
    expect(line?.band).toBeNull();
  });

  it("lists the planner defaults and actions for every segment in order", () => {
    const { planner, dashboard } = run([row()]).outputs;
    expect(planner.map((p) => p.segment)).toEqual([...SEGMENTS]);
    for (const line of planner) expect(line).toMatchObject(PLANNER_DEFAULTS[line.segment]);
    expect(dashboard.segments.map((s) => s.action)).toEqual(SEGMENTS.map((s) => SEGMENT_ACTION[s]));
    expect(dashboard.distribution.map((d) => d.segment)).toEqual(SEGMENTS.slice(0, 5));
  });
});

// ---- cut points from the data (F3) -------------------------------------------------------------

describe("cut points (F3)", () => {
  // 1 to n orders, revenue 100 per order step, all bought today so recency is not in play.
  const customers = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      row({ customerId: `C${i + 1}`, totalPurchases: i + 1, totalRevenue: (i + 1) * 100 }),
    );

  it("uses the sheet cuts and says so with fewer than 30 ready rows", () => {
    const result = run(customers(29));
    expect(result.outputs.cutPoints.frequency.source).toBe("sheet-default");
    expect(result.outputs.cutPoints.frequency.cuts).toEqual([10, 6, 3, 2]);
    const notes = result.warnings.filter((w) => w.row === null);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.message).toContain("Only 29 customers");
  });

  it("sets them from the 80th, 60th, 40th and 20th percentiles with 30 rows", () => {
    // Orders 1 to 30 and revenue 100 to 3,000 in steps of 100, PERCENTILE.INC.
    const result = run(customers(30));
    const { frequency, monetary } = result.outputs.cutPoints;
    expect(frequency.source).toBe("data");
    [24.2, 18.4, 12.6, 6.8].forEach((v, i) => {
      expect(frequency.cuts[i]).toBeCloseTo(v, 9);
    });
    [2420, 1840, 1260, 680].forEach((v, i) => {
      expect(monetary.cuts[i]).toBeCloseTo(v, 9);
    });
    expect(result.warnings).toEqual([]);
  });

  it("gives the better score to a value equal to a cut point, and allows equal cuts", () => {
    const same = Array.from({ length: 30 }, (_, i) =>
      row({ customerId: `C${i + 1}`, totalPurchases: 4, totalRevenue: 100 }),
    );
    const result = run(same);
    expect(result.outputs.cutPoints.frequency.cuts).toEqual([4, 4, 4, 4]);
    expect(result.outputs.rows.every((r) => r.fScore === 5)).toBe(true);
  });

  it("lets a typed cut override the data and keeps recency on the sheet days", () => {
    const result = runRfm(customers(30), {
      asOfDate: AS_OF,
      thresholds: { frequency: [5, 4, 3, 2] },
    });
    const { recency, frequency, monetary } = result.outputs.cutPoints;
    expect(frequency).toEqual({ cuts: [5, 4, 3, 2], source: "user" });
    expect(monetary.source).toBe("data");
    expect(recency).toEqual({ cuts: [30, 60, 90, 180], source: "sheet-default" });
  });

  it("does not warn about cut points for an empty run", () => {
    expect(run([]).warnings).toEqual([]);
  });
});
