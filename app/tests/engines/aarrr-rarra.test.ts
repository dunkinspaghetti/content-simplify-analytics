import { describe, expect, it } from "vitest";
import { bandOf, healthOf, weakestOf } from "../../src/engines/aarrr-rarra/calculate.ts";
import { AARRR_COLUMNS } from "../../src/engines/aarrr-rarra/columns.ts";
import { RATED_STAGES } from "../../src/engines/aarrr-rarra/constants.ts";
import { aarrrContract, aarrrPromptSummary } from "../../src/engines/aarrr-rarra/contract.ts";
import { runAarrrRarra } from "../../src/engines/aarrr-rarra/index.ts";
import type {
  AarrrInputRow,
  AarrrRow,
  AarrrRunResult,
} from "../../src/engines/aarrr-rarra/types.ts";
import { matchColumn } from "../../src/engines/shared/contract.ts";
import type { Band } from "../../src/engines/shared/run-result.ts";
import { RESULT_SCHEMA_VERSION } from "../../src/version.ts";
import { readCsv } from "../helpers/csv.ts";
import { closeTo, describeMismatch, parseDisplayed } from "../helpers/displayed.ts";

const AS_OF = "2026-11-21";

// ---- loading inputs: through the column matcher, so the schema and the files cannot drift ----

function inputOf(ds: string): AarrrInputRow[] {
  const [header = [], ...body] = readCsv(`golden/aarrr-rarra/${ds}/input.csv`);
  const fields = header.map((h) => matchColumn(AARRR_COLUMNS, h));
  return body
    .filter((r) => r.some((c) => c !== ""))
    .map(
      (r) =>
        Object.fromEntries(
          fields.flatMap((f, i) => (f === undefined ? [] : [[f, r[i] ?? ""]])),
        ) as unknown as AarrrInputRow,
    );
}

const runGolden = (ds: string): AarrrRunResult => runAarrrRarra(inputOf(ds), { asOfDate: AS_OF });

function expectDisplayed(what: string, actual: number | null, text: string) {
  const expected = parseDisplayed(text);
  expect(closeTo(actual, expected), describeMismatch(what, actual, text)).toBe(true);
}

const pct1 = (v: number | null) => (v === null ? null : Math.round(v * 1000) / 10);
const LIGHT: Record<string, Band> = { "🟢": "healthy", "🟡": "monitor", "🔴": "critical" };

// ---- small fixtures --------------------------------------------------------------------------

const basic = (o: Partial<AarrrInputRow> = {}): AarrrInputRow => ({
  cohortPeriod: "2025-01-06",
  channel: "Email",
  newUsers: 1000,
  activated: 450,
  retained: 120,
  referralsSent: 30,
  referralConversions: 6,
  paying: 60,
  revenue: 120000,
  churned: 40,
  ...o,
});
const run = (rows: AarrrInputRow[], o: { window?: "D7" | "D30" } = {}) =>
  runAarrrRarra(
    rows,
    o.window ? { asOfDate: AS_OF, retentionWindow: o.window } : { asOfDate: AS_OF },
  );
const only = (o: Partial<AarrrInputRow>) => run([basic(o)]).outputs.rows[0] as AarrrRow;

// ---- golden: sheet match on everything the fixes leave alone ---------------------------------

describe.each(["normal", "messy"])("AARRR-RARRA golden: %s", (ds) => {
  const result = runGolden(ds);
  const { rows, figures } = result.outputs;
  const clean = readCsv(`golden/aarrr-rarra/${ds}/expected/data-cleaning.csv`).slice(3);
  const calc = readCsv(`golden/aarrr-rarra/${ds}/expected/aarrr-calculations.csv`).slice(3);
  const n = ds === "normal" ? 180 : 150;

  it("stamps the engine identity and keeps every row", () => {
    expect(result).toMatchObject({
      engineId: "aarrr-rarra",
      engineVersion: "2.0.0",
      schemaVersion: RESULT_SCHEMA_VERSION,
      asOfDate: AS_OF,
      inputRowCount: n,
    });
    expect(rows).toHaveLength(n);
    expect(figures.rowsReady + figures.rowsFlagged).toBe(n);
    for (const r of rows) {
      expect(r.flag === "flagged").toBe(r.flagReasons.length > 0);
    }
  });

  it("matches the Data Cleaning rates on every row the sheet reads as READY", () => {
    let compared = 0;
    rows.forEach((r, i) => {
      const sheet = clean[i];
      if (r.flag !== "ready" || sheet === undefined || !sheet[18]?.includes("READY")) return;
      compared += 1;
      const at = `row ${i + 1}`;
      expectDisplayed(`${at} activation`, r.activation, sheet[11] ?? "");
      expectDisplayed(`${at} retention`, r.retention, sheet[12] ?? "");
      // A blank Referrals Sent reads as 0.0% in the sheet (W6), and as not measured here (F2).
      if (r.referralsSent !== null) expectDisplayed(`${at} referral`, r.referral, sheet[13] ?? "");
      expectDisplayed(`${at} referral CVR`, r.referralCvr, sheet[14] ?? "");
      expectDisplayed(`${at} ARPU`, r.arpu, sheet[16] ?? "");
    });
    expect(compared).toBeGreaterThan(ds === "normal" ? 179 : 100);
  });

  it("matches the sheet's Activation, Retention and Referral lights and its Health Score points", () => {
    let lights = 0;
    let scores = 0;
    rows.forEach((r, i) => {
      const sheet = calc[i];
      if (r.flag !== "ready" || r.bands === null || !sheet?.[18]) return;
      const sheetBands = [18, 19, 20, 21, 22].map((c) => LIGHT[sheet[c] ?? ""] ?? null);
      expect(r.bands.activation, `row ${i + 1} activation light`).toBe(sheetBands[0]);
      expect(r.bands.retention, `row ${i + 1} retention light`).toBe(sheetBands[1]);
      if (r.referralsSent !== null) {
        expect(r.bands.referral, `row ${i + 1} referral light`).toBe(sheetBands[2]);
      }
      lights += 1;
      // The sheet's own lights through the engine's points table give the sheet's own score
      // (every stage present, so the scaling to 100 changes nothing).
      const [act, ret, ref, mon, chu] = sheetBands;
      if (act && ret && ref && mon && chu && sheet[23] !== "") {
        const score = healthOf({
          activation: act,
          retention: ret,
          referral: ref,
          monetization: mon,
          churn: chu,
        });
        expect(score, `row ${i + 1} health score`).toBe(Number(sheet[23]));
        scores += 1;
      }
    });
    expect(lights).toBeGreaterThan(ds === "normal" ? 179 : 100);
    expect(scores).toBeGreaterThan(ds === "normal" ? 179 : 100);
  });

  it("re-applies the sheet's Monetization and Churn lights from the old bases", () => {
    // The sheet divides by Retained (W3, W4). The band lines are unchanged, only the base moves (F4, F5).
    let compared = 0;
    rows.forEach((r, i) => {
      const sheet = calc[i];
      if (r.flag !== "ready" || !sheet?.[18]) return;
      const old = (n: number | null, d: number | null) => (n === null || !d ? null : n / d);
      expect(bandOf("monetization", old(r.paying, r.retained)), `row ${i + 1} monetization`).toBe(
        LIGHT[sheet[21] ?? ""] ?? null,
      );
      expect(bandOf("churn", old(r.churned, r.retained)), `row ${i + 1} churn`).toBe(
        LIGHT[sheet[22] ?? ""] ?? null,
      );
      compared += 1;
    });
    expect(compared).toBeGreaterThan(100);
  });
});

describe("AARRR-RARRA golden: normal, summary against the sheet", () => {
  const { figures } = runGolden("normal").outputs;
  const ga = readCsv("golden/aarrr-rarra/normal/expected/growth-accounting.csv");
  const find = (label: string) => ga.find((r) => r[1] === label);

  it("matches total New Users, total Revenue and the revenue of the latest period", () => {
    const funnel = ga.find((r) => r[1] === "1,104,501");
    expectDisplayed("new users", figures.totalNewUsers, funnel?.[1] ?? "");
    expectDisplayed("revenue", figures.totalRevenue, funnel?.[9]?.replace("USD ", "") ?? "");
    expectDisplayed(
      "latest period revenue (sheet New MRR)",
      figures.revenueByPeriod.latestRevenue,
      find("New MRR")?.[2]?.replace("USD ", "") ?? "",
    );
  });

  it("matches the channel table New Users and Revenue (the sheet lists ten fixed channels)", () => {
    for (const channel of figures.channels) {
      const sheet = find(channel.channel);
      expect(sheet, channel.channel).toBeDefined();
      expectDisplayed(`${channel.channel} users`, channel.newUsers, sheet?.[2] ?? "");
      expectDisplayed(
        `${channel.channel} revenue`,
        channel.revenue,
        sheet?.[6]?.replace("USD ", "") ?? "",
      );
    }
  });

  it("matches the cohort table: Cohort Size, Period 0 (Activation) and Period 1 (Retention)", () => {
    const m = readCsv("golden/aarrr-rarra/normal/expected/cohort-retention-matrix.csv");
    const start = m.findIndex((r) => r[0] === "Cohort Period") + 1;
    const matrix = m.slice(start).filter((r) => r[1] === "All Channels");
    expect(matrix).toHaveLength(figures.cohorts.length);
    figures.cohorts.forEach((c, i) => {
      const sheet = matrix[i] ?? [];
      expectDisplayed(`period ${i + 1} size`, c.size, sheet[18] ?? "");
      expectDisplayed(`period ${i + 1} activation`, c.activation, sheet[2] ?? "");
      expectDisplayed(`period ${i + 1} retention`, c.retention, sheet[3] ?? "");
    });
  });
});

// ---- golden: hand-checked values of spec section 6 -------------------------------------------

describe("AARRR-RARRA golden: normal, engine 2.0.0 values", () => {
  const result = runGolden("normal");
  const f = result.outputs.figures;

  it("reads every row and the totals", () => {
    expect(f.rowsReady).toBe(180);
    expect(f.rowsFlagged).toBe(0);
    expect(f.rowsPartial).toBe(0);
    expect(result.warnings).toEqual([]);
    expect(f.totalNewUsers).toBe(1_104_501);
    expect(f.totalRevenue).toBe(163_841_427);
    expect(Math.round(f.arpu ?? 0)).toBe(2304);
  });

  it("rates are totals over totals (F3) on the F4 and F5 bases, with their bands", () => {
    expect(RATED_STAGES.map((s) => pct1(f.stages[s].rate))).toEqual([44.3, 39.5, 32.0, 6.4, 19.0]);
    expect(RATED_STAGES.map((s) => f.stages[s].band)).toEqual([
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "critical",
    ]);
  });

  it("Weakest Stage is Churn, headline and per row (F6), and Health Score by band (F7)", () => {
    expect(f.weakestStage).toBe("churn");
    expect(RATED_STAGES.map((s) => f.stages[s].weakRows)).toEqual([3, 0, 1, 8, 168]);
    expect(f.health.score).toBe(90);
    expect(f.health.band).toBe("healthy");
    expect(f.health.counts).toEqual({ healthy: 119, monitor: 60, critical: 1 });
  });

  it("cohort table, revenue by period, RARRA signal, channels and trends", () => {
    expect(f.cohorts).toHaveLength(30);
    expect(f.cohorts[0]?.period).toBe("2024-01-01");
    expect(f.cohorts.at(-1)?.period).toBe("2024-08-08");
    expect(f.cohorts[0]?.size).toBe(36_981);
    expect(f.revenueByPeriod).toMatchObject({
      latestPeriod: "2024-08-08",
      latestRevenue: 5_101_707,
      priorPeriod: "2024-08-01",
      priorRevenue: 7_980_915,
    });
    expect(pct1(f.revenueByPeriod.changePct)).toBe(-36.1);
    expect(f.rarra).toMatchObject({ run: 30, met: true, viewUsed: "rarra" });
    expect(f.rarra.order[0]).toBe("retention");
    expect(f.channels).toHaveLength(6);
    expect(f.channels[0]).toMatchObject({ channel: "Paid Social", newUsers: 203_011 });
    expect(f.trends.activation.series).toHaveLength(30);
    expect(
      [f.trends.activation, f.trends.retention, f.trends.monetization].map((t) => [
        pct1(t.latest),
        pct1(t.prior),
        pct1(t.delta),
      ]),
    ).toEqual([
      [49.1, 55.0, -5.8],
      [41.2, 49.1, -7.9],
      [4.3, 8.7, -4.5],
    ]);
    expect(f.trends.activation.direction).toBe("down");
  });
});

describe("AARRR-RARRA golden: messy, engine 2.0.0 values", () => {
  const result = runGolden("messy");
  const f = result.outputs.figures;
  const { rows } = result.outputs;

  it("reads 138 of 150 and flags 12 with their reasons, none lost (F1, F2)", () => {
    expect(f.rowsReady).toBe(138);
    expect(f.rowsFlagged).toBe(12);
    const reasons = rows.filter((r) => r.flag === "flagged").flatMap((r) => r.flagReasons);
    const count = (text: string) => reasons.filter((r) => r === text).length;
    expect(count("Missing New Users")).toBe(2);
    expect(count("New Users is 0")).toBe(2);
    expect(count("New Users is not a whole number above 0")).toBe(1);
    expect(count("Activated Users is not a whole number of 0 or more")).toBe(2);
    expect(count("Retained Users is not a whole number of 0 or more")).toBe(1);
    expect(count("Referral Conversions is not a whole number of 0 or more")).toBe(2);
    expect(count("Churned Users is not a whole number of 0 or more")).toBe(1);
    expect(count("Missing Paying Users")).toBe(1);
    expect(reasons).toHaveLength(12);
  });

  it("reads the 18 slash dates day first, with one warning, and none of them is flagged for it", () => {
    expect(f.slashDateRows).toBe(18);
    const slash = result.warnings.filter((w) => w.row === null && w.message.includes("slashes"));
    expect(slash).toHaveLength(1);
    expect(slash[0]?.message).toContain("18 dates");
    expect(rows.some((r) => r.flagReasons.some((x) => x.includes("Cohort Period")))).toBe(false);
  });

  it("warns once per flagged row with the 1-based row number", () => {
    const perRow = result.warnings.filter((w) => w.row !== null);
    expect(perRow).toHaveLength(12);
    expect(perRow[0]).toMatchObject({ row: 3 });
    expect(perRow[0]?.message).toContain("Missing New Users");
  });

  it("totals, rates, bands, Weakest Stage and Health Score", () => {
    expect(f.totalNewUsers).toBe(854_127);
    expect(f.totalRevenue).toBe(115_776_371);
    expect(Math.round(f.arpu ?? 0)).toBe(2184);
    expect(RATED_STAGES.map((s) => pct1(f.stages[s].rate))).toEqual([45.5, 41.7, 29.8, 6.2, 17.5]);
    expect(RATED_STAGES.map((s) => f.stages[s].band)).toEqual([
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "critical",
    ]);
    expect(f.weakestStage).toBe("churn");
    expect(f.health.score).toBe(90);
    expect(f.health.counts).toEqual({ healthy: 91, monitor: 46, critical: 1 });
  });

  it("25 cohort periods to 1 Jul 2024, revenue by period, RARRA run and trends", () => {
    expect(f.cohorts).toHaveLength(25);
    expect(f.cohorts[0]?.period).toBe("2024-01-01");
    expect(f.cohorts.at(-1)?.period).toBe("2024-07-01");
    expect(f.revenueByPeriod).toMatchObject({ latestRevenue: 5_329_583, priorRevenue: 3_749_681 });
    expect(pct1(f.revenueByPeriod.changePct)).toBe(42.1);
    expect(f.rarra).toMatchObject({ run: 25, met: true });
    expect(
      [f.trends.activation, f.trends.retention, f.trends.monetization].map((t) => [
        pct1(t.latest),
        pct1(t.prior),
        pct1(t.delta),
      ]),
    ).toEqual([
      [49.7, 45.8, 4.0],
      [46.1, 46.6, -0.5],
      [8.1, 9.1, -1.0],
    ]);
  });
});

// ---- small fixtures of spec section 6 --------------------------------------------------------

describe("AARRR-RARRA fixtures", () => {
  it("basic row", () => {
    const r = only({});
    expect(r.flag).toBe("ready");
    expect([r.activation, r.retention, r.referral, r.monetization].map(pct1)).toEqual([
      45.0, 26.7, 25.0, 6.0,
    ]);
    expect(pct1(r.churn)).toBe(8.9);
    expect(r.bands?.churn).toBe("monitor");
    expect(r.referralCvr).toBeCloseTo(0.2, 9);
    expect(r.arpu).toBe(2000);
    expect(r.healthScore).toBe(95);
    expect(r.weakestStage).toBe("churn");
  });

  it("optional counts blank: not measured, Health Score over the measured stages", () => {
    const r = only({ referralsSent: "", referralConversions: "", churned: "" });
    expect(r.flag).toBe("ready");
    expect([r.referral, r.referralCvr, r.churn]).toEqual([null, null, null]);
    expect(r.bands?.referral).toBeNull();
    expect(r.healthScore).toBe(100);
    expect(r.weakestStage).toBe("retention");
  });

  it("dates: day first, names, ISO, month and year; an impossible date is flagged", () => {
    const rows = [
      "03/07/2025",
      "3 Jul 2025",
      "2025-07-03",
      "Jul 2025",
      "January 2025",
      "31/02/2025",
    ];
    const result = run(rows.map((cohortPeriod) => basic({ cohortPeriod })));
    expect(result.outputs.rows.map((r) => r.cohortPeriod)).toEqual([
      "2025-07-03",
      "2025-07-03",
      "2025-07-03",
      "2025-07-01",
      "2025-01-01",
      null,
    ]);
    expect(result.outputs.rows[5]).toMatchObject({
      flag: "flagged",
      flagReasons: ["Cohort Period is not a date"],
    });
    expect(result.outputs.figures.slashDateRows).toBe(1);
    expect(result.warnings.filter((w) => w.message.includes("slashes"))).toHaveLength(1);
    expect(only({ cohortPeriod: "" }).flagReasons).toEqual(["Missing Cohort Period"]);
  });

  it("bad counts are flagged with their own reason", () => {
    expect(only({ activated: "n/a" }).flagReasons).toEqual([
      "Activated Users is not a whole number of 0 or more",
    ]);
    expect(only({ paying: "" }).flagReasons).toEqual(["Missing Paying Users"]);
    expect(only({ retained: -5 }).flagReasons).toEqual([
      "Retained Users is not a whole number of 0 or more",
    ]);
    expect(only({ newUsers: 0 }).flagReasons).toEqual(["New Users is 0"]);
    expect(only({ activated: 10.5 }).flag).toBe("flagged");
    expect(only({ revenue: "-3" }).flagReasons).toEqual(["Revenue is not a number of 0 or more"]);
    expect(only({ revenue: "" }).flagReasons).toEqual(["Missing Revenue"]);
  });

  it("trims numbers first, and a flagged row stays out of every figure", () => {
    expect(only({ newUsers: " 1,000 ", activated: " 450 " }).activated).toBe(450);
    const result = run([basic(), basic({ paying: "" })]);
    const f = result.outputs.figures;
    expect(f.rowsReady).toBe(1);
    expect(f.rowsFlagged).toBe(1);
    expect(f.totalNewUsers).toBe(1000);
  });

  it("funnel order: each step at most the one before it", () => {
    expect(only({ newUsers: 400, activated: 500 }).flagReasons).toEqual([
      "Activated is more than New Users",
    ]);
    expect(only({ retained: 451 }).flagReasons).toEqual(["Retained is more than Activated"]);
    expect(only({ churned: 451 }).flagReasons).toEqual(["Churned is more than Activated"]);
    expect(only({ referralsSent: 5, referralConversions: 10 }).flagReasons).toEqual([
      "Referral Conversions is more than Referrals Sent",
    ]);
    expect(only({ referralsSent: "", referralConversions: 10 }).flag).toBe("ready");
  });

  it("rates are totals, not averages of row rates (F3)", () => {
    const result = run([
      basic({ newUsers: 100, activated: 50, retained: 10, paying: 5, revenue: 500 }),
      basic({
        cohortPeriod: "2025-01-13",
        newUsers: 1000,
        activated: 100,
        retained: 20,
        paying: 50,
        revenue: 5000,
      }),
    ]);
    expect(pct1(result.outputs.figures.stages.activation.rate)).toBe(13.6);
  });

  it("an optional rate uses only the rows where its count is present, on both sides", () => {
    const result = run([
      basic({ referralsSent: 30, retained: 100 }),
      basic({
        cohortPeriod: "2025-01-13",
        referralsSent: "",
        referralConversions: "",
        retained: 300,
      }),
    ]);
    // Row 2 has no Referrals Sent, so its 300 Retained stay out of the base: 30 / 100.
    expect(result.outputs.figures.stages.referral.rate).toBeCloseTo(0.3, 9);
  });

  it("a cohort younger than the window is PARTIAL, outside the figures, and counted", () => {
    const result = run([basic(), basic({ cohortPeriod: "2026-11-11" })]);
    const f = result.outputs.figures;
    expect(result.outputs.rows[1]).toMatchObject({
      flag: "partial",
      bands: null,
      healthScore: null,
    });
    expect(f).toMatchObject({ rowsReady: 1, rowsPartial: 1, totalNewUsers: 1000 });
    expect(result.warnings.some((w) => w.message.includes("younger than the D30 window"))).toBe(
      true,
    );
    // The cohort table shows its size and Activation, with Retention not yet measured (F8).
    expect(f.cohorts.at(-1)).toMatchObject({
      period: "2026-11-11",
      size: 1000,
      retentionState: "notMeasured",
      retention: null,
    });
    expect(pct1(f.cohorts.at(-1)?.activation ?? null)).toBe(45);
    // The latest measured period is still the READY one.
    expect(f.revenueByPeriod.latestPeriod).toBe("2025-01-06");
  });

  it("a too-recent cohort may leave Retained, Paying and Revenue blank (D-69), a bad value still flags", () => {
    const blank = { retained: "", paying: "", revenue: "", churned: "" };
    expect(only({ cohortPeriod: "2026-11-11", ...blank }).flag).toBe("partial");
    expect(only({ cohortPeriod: "2025-01-06", ...blank }).flagReasons).toEqual([
      "Missing Retained Users",
      "Missing Paying Users",
      "Missing Revenue",
    ]);
    expect(only({ cohortPeriod: "2026-11-11", retained: "n/a" }).flag).toBe("flagged");
    expect(only({ cohortPeriod: "2026-11-11", ...blank, activated: "" }).flagReasons).toEqual([
      "Missing Activated Users",
    ]);
  });

  it("the retention window option moves the PARTIAL line", () => {
    const row = basic({ cohortPeriod: "2026-11-11" });
    expect(run([row], { window: "D7" }).outputs.rows[0]?.flag).toBe("ready");
    expect(run([row], { window: "D30" }).outputs.rows[0]?.flag).toBe("partial");
  });

  it("Weakest Stage: the worst band first, then the furthest from its line (F6)", () => {
    // Both Monitor: Activation 30% is 0.75 of its line, Retention 15% is 0.60 of its line.
    const rates = {
      activation: 0.3,
      retention: 0.15,
      referral: null,
      monetization: null,
      churn: null,
    };
    const bands = {
      activation: bandOf("activation", 0.3),
      retention: bandOf("retention", 0.15),
      referral: null,
      monetization: null,
      churn: null,
    };
    expect(weakestOf(rates, bands)).toBe("retention");
    // A Critical beats a Monitor that is further from its line.
    const critical = { ...rates, monetization: 0.01 };
    expect(weakestOf(critical, { ...bands, monetization: bandOf("monetization", 0.01) })).toBe(
      "monetization",
    );
    // Churn is turned round: 9% against a 5% line is 0.56, worse than Activation 30% at 0.75.
    const withChurn = { ...rates, churn: 0.09 };
    expect(weakestOf(withChurn, { ...bands, churn: bandOf("churn", 0.09) })).toBe("churn");
    expect(
      weakestOf(
        { activation: null, retention: null, referral: null, monetization: null, churn: null },
        { activation: null, retention: null, referral: null, monetization: null, churn: null },
      ),
    ).toBeNull();
  });

  it("band lines sit at or on the Healthy side (churn at or below)", () => {
    expect(bandOf("activation", 0.4)).toBe("healthy");
    expect(bandOf("activation", 0.2)).toBe("monitor");
    expect(bandOf("activation", 0.199)).toBe("critical");
    expect(bandOf("churn", 0.05)).toBe("healthy");
    expect(bandOf("churn", 0.1)).toBe("monitor");
    expect(bandOf("churn", 0.101)).toBe("critical");
    expect(bandOf("churn", null)).toBeNull();
  });

  it("RARRA signal: the run of latest periods at 20% Retention or more", () => {
    const retentions = [25, 18, 22, 21, 30];
    const rows = retentions.map((ret, i) =>
      basic({
        cohortPeriod: `2025-01-${String(6 + i).padStart(2, "0")}`,
        activated: 100,
        retained: ret,
        churned: "",
      }),
    );
    const f = run(rows).outputs.figures;
    expect(f.rarra).toMatchObject({ run: 3, met: true, viewUsed: "rarra" });
    // One period short, or a gap, does not meet it.
    const short = run(rows.slice(0, 3)).outputs.figures.rarra;
    expect(short).toMatchObject({ run: 1, met: false, viewUsed: "aarrr" });
    expect(short.order[0]).toBe("acquisition");
  });

  it("view option: a fixed order overrides the signal, auto follows it", () => {
    const rows = [basic()];
    const view = (v: "auto" | "aarrr" | "rarra") =>
      runAarrrRarra(rows, { asOfDate: AS_OF, view: v }).outputs.figures.rarra;
    expect(view("auto")).toMatchObject({ met: false, viewUsed: "aarrr" });
    expect(view("rarra")).toMatchObject({ met: false, viewUsed: "rarra", viewRequested: "rarra" });
    expect(view("aarrr").order).toEqual([
      "acquisition",
      "activation",
      "retention",
      "referral",
      "revenue",
    ]);
    expect(view("rarra").order).toEqual([
      "retention",
      "activation",
      "referral",
      "revenue",
      "acquisition",
    ]);
  });

  it("channels are read loosely and the first spelling is kept", () => {
    const f = run([
      basic({ channel: "paid social" }),
      basic({ channel: " Paid  Social ", cohortPeriod: "2025-01-13" }),
      basic({
        channel: "",
        cohortPeriod: "2025-01-13",
        newUsers: 5000,
        activated: 2000,
        retained: 900,
      }),
    ]).outputs.figures;
    expect(f.channels.map((c) => [c.channel, c.rows, c.newUsers])).toEqual([
      ["Unknown", 1, 5000],
      ["paid social", 2, 2000],
    ]);
  });

  it("revenue by period with one period, and with a prior of zero", () => {
    const one = run([basic()]).outputs.figures.revenueByPeriod;
    expect(one).toMatchObject({
      latestRevenue: 120000,
      priorPeriod: null,
      change: null,
      changePct: null,
    });
    const zero = run([basic({ paying: 0, revenue: 0 }), basic({ cohortPeriod: "2025-01-13" })])
      .outputs.figures.revenueByPeriod;
    expect(zero).toMatchObject({ priorRevenue: 0, change: 120000, changePct: null });
  });

  it("two rows with the same period and channel are both kept (section 7)", () => {
    const f = run([basic(), basic()]).outputs.figures;
    expect(f.rowsReady).toBe(2);
    expect(f.cohorts).toHaveLength(1);
    expect(f.cohorts[0]?.rows).toBe(2);
    expect(f.cohorts[0]?.size).toBe(2000);
  });

  it("empty rows are skipped, a zero denominator is blank, and an empty file does not throw", () => {
    const result = run([{} as AarrrInputRow, basic({ activated: 0, retained: 0, churned: 0 })]);
    expect(result.inputRowCount).toBe(2);
    expect(result.outputs.rows).toHaveLength(1);
    const r = result.outputs.rows[0] as AarrrRow;
    expect(r.retention).toBeNull();
    expect(r.churn).toBeNull();
    const empty = run([]);
    expect(empty.outputs.figures.rowsReady).toBe(0);
    expect(empty.outputs.figures.weakestStage).toBeNull();
    expect(empty.outputs.figures.health.score).toBeNull();
    expect(empty.outputs.figures.cohortTotal).toBeNull();
    const allBad = run([basic({ paying: "" })]);
    expect(allBad.warnings.some((w) => w.message.includes("No row is complete"))).toBe(true);
  });

  it("a bad report date is a programmer error, a bad window too", () => {
    expect(() => runAarrrRarra([], { asOfDate: "21/11/2026" })).toThrow(/asOfDate/);
    expect(() => runAarrrRarra([], { asOfDate: AS_OF, retentionWindow: "D45" as never })).toThrow(
      /retentionWindow/,
    );
  });
});

// ---- contract: schema and prompt summary -----------------------------------------------------

describe("AARRR-RARRA contract", () => {
  it("reads the sheet's own headers, with or without the window, and ignores the rest", () => {
    const header = (h: string) => matchColumn(AARRR_COLUMNS, h);
    expect(header("Retained Users (D30)")).toBe("retained");
    expect(header("Retained Users")).toBe("retained");
    expect(header("New Visitors / Installs")).toBe("newUsers");
    expect(header("Referral Conv")).toBe("referralConversions");
    expect(header("Referrals Sent")).toBe("referralsSent");
    expect(header("acquisition_channel")).toBe("channel");
    expect(header("Cohort")).toBe("cohortPeriod");
    expect(header("Notes")).toBeUndefined();
    expect(header("Product Name")).toBeUndefined();
    expect(AARRR_COLUMNS.filter((c) => c.required).map((c) => c.field)).toEqual([
      "cohortPeriod",
      "newUsers",
      "activated",
      "retained",
      "paying",
      "revenue",
    ]);
  });

  it("exposes the engine through the shared contract", () => {
    expect(aarrrContract).toMatchObject({ id: "aarrr-rarra", version: "2.0.0" });
    expect(aarrrContract.columns).toBe(AARRR_COLUMNS);
    const result = aarrrContract.run(inputOf("normal"), { asOfDate: AS_OF });
    expect(result.engineId).toBe("aarrr-rarra");
  });

  it("the prompt summary holds aggregates only: no channel, no note, no raw cell", () => {
    const result = runGolden("messy");
    const summary = aarrrPromptSummary(result);
    expect(summary).toMatchObject({
      engineId: "aarrr-rarra",
      engineVersion: "2.0.0",
      inputRows: 150,
      usedRows: 138,
      flaggedRows: 12,
    });
    expect(summary.metrics.find((m) => m.id === "churnRate")).toMatchObject({ band: "critical" });
    expect(summary.metrics.find((m) => m.id === "healthScore")).toMatchObject({
      value: 90,
      band: "healthy",
    });
    const weak = summary.groups.find((g) => g.kind === "weakStage");
    expect(weak?.items.find((i) => i.id === "churn")).toMatchObject({ count: 125 });
    const text = JSON.stringify(summary);
    for (const name of ["Paid Social", "Email", "Festival", "Organic"]) {
      expect(text).not.toContain(name);
    }
  });
});
