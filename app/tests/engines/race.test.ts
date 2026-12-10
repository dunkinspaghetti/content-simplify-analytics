import { describe, expect, it } from "vitest";
import { runRace } from "../../src/engines/race/index.ts";
import type {
  RaceInputRow,
  RaceRow,
  RaceRunResult,
  RaceTargets,
  WeakestStage,
} from "../../src/engines/race/types.ts";
import { RESULT_SCHEMA_VERSION } from "../../src/version.ts";
import { buildRows, mapHeaders } from "../../src/web/headers.ts";
import { templateTable } from "../../src/web/template.ts";
import { readCsv } from "../helpers/csv.ts";
import { closeTo, describeMismatch, parseDisplayed } from "../helpers/displayed.ts";

const AS_OF = "2026-10-01";

// ---- loading inputs -------------------------------------------------------------------------

// F9: the golden test reads every input through the app's column matcher, so the two cannot drift.
function loadRows(path: string): RaceInputRow[] {
  const [header = [], ...body] = readCsv(path);
  const map = mapHeaders(header);
  expect(map.missing, `${path} missing columns`).toEqual([]);
  expect(map.ignored, `${path} ignored columns`).toEqual([]);
  return buildRows(map, body);
}

function run(rows: RaceInputRow[], targets: RaceTargets = {}): RaceRunResult {
  return runRace(rows, { asOfDate: AS_OF, targets });
}

function row(overrides: Partial<RaceInputRow> = {}): RaceInputRow {
  return {
    period: "2025-01-01",
    channel: "Email",
    reach: 10000,
    interactions: 500,
    microConv: 100,
    macroConv: 20,
    adSpend: 100,
    revenue: 600,
    repeatInteractions: 6,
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

function flagOf(text: string) {
  return text.includes("READY") ? "ready" : "flagged";
}

function expectDisplayed(what: string, actual: number | null, text: string) {
  const expected = parseDisplayed(text);
  expect(closeTo(actual, expected), describeMismatch(what, actual, text)).toBe(true);
}

// ---- golden: race/sample --------------------------------------------------------------------

describe("RACE golden: sample", () => {
  const input = loadRows("golden/race/sample/input.csv");
  const result = run(input);
  const rows = result.outputs.rows;

  it("reads all 108 rows and reports no warnings", () => {
    expect(input).toHaveLength(108);
    expect(result.inputRowCount).toBe(108);
    expect(rows).toHaveLength(108);
    expect(result.warnings).toEqual([]);
  });

  it("stamps the engine identity", () => {
    expect(result.engineId).toBe("race");
    expect(result.schemaVersion).toBe(RESULT_SCHEMA_VERSION);
    expect(result.asOfDate).toBe(AS_OF);
  });

  it("matches the Data Cleaning tab", () => {
    const expected = readCsv("golden/race/sample/expected/data-cleaning.csv")
      .slice(2)
      .filter((r) => r[0] !== "");
    expect(expected).toHaveLength(rows.length);
    expected.forEach((e, i) => {
      const r = rows[i] as RaceRow;
      const at = `Data Cleaning row ${i + 3}`;
      expect(r.period, at).toBe(e[0]);
      expect(r.channel, at).toBe(e[1]);
      expect(r.campaignName, at).toBe(e[2]);
      const numbers: [string, number | null, number][] = [
        ["Reach", r.reach, 3],
        ["% New Audience", r.newAudience, 4],
        ["Ad Spend", r.adSpend, 5],
        ["Interactions", r.interactions, 6],
        ["Micro-Conv", r.microConv, 7],
        ["Macro-Conv", r.macroConv, 8],
        ["Revenue", r.revenue, 9],
        ["Avg Order Value", r.avgOrderValue, 10],
        ["Repeat", r.repeatInteractions, 11],
        ["Community Growth", r.communityGrowth, 12],
        ["NPS", r.nps, 13],
        ["Act Rate", r.actRate, 14],
        ["Micro-CVR", r.microCvr, 15],
        ["Macro-CVR", r.macroCvr, 16],
        ["ROAS", r.roas, 17],
        ["Loyalty", r.loyaltyRate, 18],
      ];
      for (const [label, actual, col] of numbers) {
        expectDisplayed(`${at} ${label}`, actual, e[col] ?? "");
      }
      expect(r.cleanedFlag, at).toBe(flagOf(e[20] ?? ""));
    });
  });

  it("matches the Calculations tab rows", () => {
    const expected = readCsv("golden/race/sample/expected/calculations.csv")
      .slice(2)
      .filter((r) => r[0] !== "" && r[0] !== " ")
      .slice(0, rows.length);
    expect(expected).toHaveLength(rows.length);
    expected.forEach((e, i) => {
      const r = rows[i] as RaceRow;
      const at = `Calculations row ${i + 3}`;
      expect(r.period, at).toBe(e[0]);
      expect(r.channel, at).toBe(e[1]);
      expectDisplayed(`${at} Act Rate`, r.actRate, e[2] ?? "");
      expectDisplayed(`${at} Micro-CVR`, r.microCvr, e[3] ?? "");
      expectDisplayed(`${at} Macro-CVR`, r.macroCvr, e[4] ?? "");
      expectDisplayed(`${at} ROAS`, r.roas, e[5] ?? "");
      expectDisplayed(`${at} Loyalty`, r.loyaltyRate, e[6] ?? "");
      expectDisplayed(`${at} Health Score`, r.healthScore, e[8] ?? "");
      expect(r.metricBands.actRate, at).toBe(bandOf(e[9] ?? ""));
      expect(r.metricBands.microCvr, at).toBe(bandOf(e[10] ?? ""));
      expect(r.metricBands.macroCvr, at).toBe(bandOf(e[11] ?? ""));
      expect(r.metricBands.roas, at).toBe(bandOf(e[12] ?? ""));
      expect(r.metricBands.loyaltyRate, at).toBe(bandOf(e[13] ?? ""));
      expect(r.rowHealth, at).toBe(bandOf(e[14] ?? ""));
      expect(r.cleanedFlag, at).toBe(flagOf(e[15] ?? ""));
    });
  });

  it("matches the Calculations summary block that the fixes leave alone", () => {
    const sheet = readCsv("golden/race/sample/expected/calculations.csv");
    const cell = (label: string) => sheet.find((r) => r[0] === label)?.[1] ?? "";
    const s = result.outputs.summary;
    expectDisplayed("Total Rows", s.totalReady, cell("Total Rows (READY)"));
    expectDisplayed("Total Revenue", s.totalRevenue, cell("Total Revenue"));
    expectDisplayed("Total Ad Spend", s.totalAdSpend, cell("Total Ad Spend"));
    // The sample has no row without ad spend, so the pooled ROAS equals the sheet's Overall ROAS.
    expectDisplayed("Overall ROAS", s.roas, cell("Overall ROAS (Revenue/Spend)"));
    expectDisplayed("Avg Health Score", s.avgHealthScore, cell("Avg Health Score"));
    expectDisplayed("Healthy rows", s.countHealthy, cell("Count 🟢 Healthy Rows"));
    expectDisplayed("Monitor rows", s.countMonitor, cell("Count 🟡 Monitor Rows"));
    expectDisplayed("Critical rows", s.countCritical, cell("Count 🔴 Critical Rows"));
  });

  // F1, F3 and F7: these replace the sheet's weakest stage and averages (hand-checked, spec 6).
  it("pools the rates and finds the weakest stages (F1, F3)", () => {
    const s = result.outputs.summary;
    expect(s.actRate).toBeCloseTo(0.0486, 4);
    expect(s.microCvr).toBeCloseTo(0.28, 4);
    expect(s.macroCvr).toBeCloseTo(0.2974, 4);
    expect(s.roas).toBeCloseTo(3.9, 2);
    expect(s.loyaltyRate).toBeCloseTo(0.3071, 4);
    const count = (stage: WeakestStage | null) =>
      rows.filter((r) => r.weakestStage === stage).length;
    expect({ engage: count("engage"), convert: count("convert"), reach: count("reach") }).toEqual({
      engage: 44,
      convert: 40,
      reach: 24,
    });
    expect(count("act")).toBe(0);
  });

  describe("Dashboard tab", () => {
    const sheet = readCsv("golden/race/sample/expected/dashboard.csv");
    const d = result.outputs.dashboard;

    // Rows after the panel header whose first cell starts with `prefix`, skipping the sub header.
    function panel(prefix: string, count: number): string[][] {
      const at = sheet.findIndex((r) => r[0]?.startsWith(prefix));
      expect(at, `panel ${prefix}`).toBeGreaterThanOrEqual(0);
      return sheet.slice(at + 2, at + 2 + count);
    }

    it("matches the ready row count", () => {
      expect(sheet[2]?.[7]).toBe(`Ready rows: ${d.readyRows}`);
    });

    it("matches the funnel volumes, and the bands that the fixes leave alone", () => {
      panel("📡 RACE FUNNEL", 4).forEach((e, i) => {
        const f = d.funnel[i];
        expect(f).toBeDefined();
        if (!f) return;
        expectDisplayed(`${f.stage} volume`, f.totalVolume, e[1] ?? "");
        // F6: Reach has no band. The other three bands are healthy in the capture and still are.
        if (f.stage === "reach") expect(f.band).toBeNull();
        else expect(f.band, `${f.stage} health`).toBe(bandOf(e[4] ?? ""));
      });
      expectDisplayed("average reach", d.avgReach, panel("📡 RACE FUNNEL", 4)[0]?.[2] ?? "");
    });

    // D-24: the sheet's Top Channel formula always names the first row's channel. The engine
    // returns the real best channel, so columns H to J are not compared. The test pins both facts.
    it("keeps the Top Channel deviation D-24, now on pooled rates", () => {
      const stages = panel("📡 RACE FUNNEL", 4);
      const firstChannel = rows[0]?.channel;
      for (const e of stages) expect(e[7]).toBe(firstChannel);
      const top = d.funnel.map((f) => f.topChannel?.channel);
      expect(top).toEqual(["OOH & Print", "WhatsApp & SMS", "Mixed", "Direct"]);
      expectDisplayed("reach top volume", d.funnel[0]?.topChannel?.volume ?? null, "347,500");
      expectDisplayed("act top rate", d.funnel[1]?.topChannel?.rate ?? null, "60.00%");
    });

    it("follows the stage chain in the drop-off (F7)", () => {
      expect(d.dropOff.reachToAct).toBeCloseTo(0.9514, 4);
      expect(d.dropOff.actToLead).toBeCloseTo(0.72, 4);
      expect(d.dropOff.leadToSale).toBeCloseTo(0.7026, 4);
      expect(d.dropOff.repeatRate).toBeCloseTo(0.3071, 4);
    });

    it("matches the revenue line", () => {
      const line = sheet.find((r) => r[0]?.startsWith("Total Revenue:"))?.[0] ?? "";
      const s = result.outputs.summary;
      const m =
        /Revenue: ([\d,.]+) {2}\| {2}Total Spend: ([\d,.]+) {2}\| {2}Overall ROAS: ([\d.]+)x/.exec(
          line,
        );
      expectDisplayed("revenue", s.totalRevenue, m?.[1] ?? "");
      expectDisplayed("spend", s.totalAdSpend, m?.[2] ?? "");
      expectDisplayed("overall ROAS", s.roas, `${m?.[3] ?? ""}x`);
    });

    it("rates the KPI panel on the pooled rates", () => {
      expect(d.kpiPanel.map((k) => [k.kpi, k.band])).toEqual([
        ["actRate", "healthy"],
        ["microCvr", "healthy"],
        ["macroCvr", "healthy"],
        ["roas", "monitor"],
        ["loyaltyRate", "healthy"],
      ]);
      for (const k of d.kpiPanel) {
        expect(k.target).toBeNull();
        expect(k.vsTarget).toBeNull();
      }
    });

    it("lists the nine channels by revenue (F4) with the sheet's reach, revenue and health", () => {
      expect(d.channels.map((c) => c.channel)).toEqual([
        "Mixed",
        "Email",
        "Referral",
        "WhatsApp & SMS",
        "SEO & Content",
        "Paid Social",
        "Influencer",
        "Direct",
        "OOH & Print",
      ]);
      const absent = panel("📊 CHANNEL PERFORMANCE", 10)
        .filter((e) => !d.channels.some((c) => c.channel === e[0]))
        .map((e) => e[0]);
      expect(absent).toEqual(["Events & Sponsorship"]);
      for (const e of panel("📊 CHANNEL PERFORMANCE", 10)) {
        const c = d.channels.find((x) => x.channel === e[0]);
        if (!c) continue;
        expectDisplayed(`${c.channel} reach`, c.totalReach, e[1] ?? "");
        expectDisplayed(`${c.channel} revenue`, c.totalRevenue, e[5] ?? "");
        expectDisplayed(`${c.channel} health`, c.avgHealthScore, e[8] ?? "");
      }
      const roas = (name: string) => d.channels.find((c) => c.channel === name);
      expect(roas("Paid Social")?.roas).toBeCloseTo(1.41, 2);
      expect(roas("OOH & Print")?.roas).toBeCloseTo(1.25, 2);
      expect(roas("WhatsApp & SMS")?.roas).toBeCloseTo(18.09, 2);
      expect(Math.max(...d.channels.map((c) => c.roas ?? 0))).toBe(roas("WhatsApp & SMS")?.roas);
    });

    it("groups the trend by month, 2025-01 to 2025-12 (F5)", () => {
      expect(d.periodKind).toBe("month");
      expect(d.periodTrend).toHaveLength(12);
      expect(d.periodTrend[0]?.period).toBe("2025-01");
      expect(d.periodTrend[11]?.period).toBe("2025-12");
      // The Period Trend sparklines hold no values in the export (D-23). The row health score
      // average beside them is unchanged.
      const health = panel("📈 PERIOD TREND", 6)[5];
      expectDisplayed(
        "trend health overall",
        result.outputs.summary.avgHealthScore,
        health?.[4] ?? "",
      );
    });

    it("matches the SOSTAC control rows with no targets set", () => {
      panel("🎯 SOSTAC CONTROL", 4).forEach((e, i) => {
        const c = d.control[i];
        expect(c).toBeDefined();
        if (!c) return;
        expect(c.status, c.kpi).toBe("behind");
        expect(e[4]).toContain("Behind");
        // Macro-CVR is the one actual the fixes change (F3). Revenue, Reach and NPS still match.
        if (c.kpi === "macroCvr") return;
        if (e[2] !== "–") expectDisplayed(`${c.kpi} actual`, c.actual, e[2] ?? "");
        else expect(c.actual).toBeNull();
      });
    });

    it("matches the row distribution", () => {
      const cell = (label: string) => sheet.find((r) => r[0] === label)?.[1] ?? "";
      const s = result.outputs.summary;
      expectDisplayed("healthy rows", s.countHealthy, cell("🟢 Healthy Rows"));
      expectDisplayed("monitor rows", s.countMonitor, cell("🟡 Monitor Rows"));
      expectDisplayed("critical rows", s.countCritical, cell("🔴 Critical Rows"));
      expectDisplayed("avg health", s.avgHealthScore, cell("Avg Health Score"));
    });
  });
});

// ---- other datasets: no expected files, so structure plus the spec's hand-checked values -------

describe("RACE datasets without golden output", () => {
  for (const name of ["normal", "messy"]) {
    it(`runs ${name} without throwing and accounts for every input row`, () => {
      const input = loadRows(`golden/race/${name}/input.csv`);
      const result = run(input);
      expect(result.inputRowCount).toBe(input.length);
      expect(result.outputs.rows.length).toBeLessThanOrEqual(input.length);
      expect(result.outputs.summary.totalReady).toBeGreaterThan(0);
      for (const w of result.warnings) {
        expect(w.row === null || (w.row >= 1 && w.row <= input.length)).toBe(true);
      }
      expect(run(input)).toEqual(result);
    });
  }

  it("reports problems in the messy dataset instead of throwing", () => {
    const result = run(loadRows("golden/race/messy/input.csv"));
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  const countBy = <T>(items: readonly T[], key: (item: T) => string | null) => {
    const out: Record<string, number> = {};
    for (const item of items) {
      const k = key(item) ?? "none";
      out[k] = (out[k] ?? 0) + 1;
    }
    return out;
  };

  it("normal: six channels, ten months, a weakest stage that is not always Reach (F1, F2, F4, F5)", () => {
    const result = run(loadRows("golden/race/normal/input.csv"));
    const d = result.outputs.dashboard;
    expect(d.channels).toHaveLength(6);
    expect(d.channels[0]?.channel).toBe("Daraz Sponsored");
    expect(d.channels[0]?.totalRevenue).toBe(13078686);
    expect(d.channels[0]?.roas).toBeCloseTo(10.07, 2);
    expect(d.periodTrend).toHaveLength(10);
    expect(d.periodTrend[0]?.period).toBe("2024-01");
    expect(d.periodTrend[9]?.period).toBe("2024-10");
    const rows = result.outputs.rows;
    expect(countBy(rows, (r) => r.weakestStage)).toEqual({
      convert: 115,
      engage: 55,
      reach: 43,
      act: 27,
    });
    expect(countBy(rows, (r) => r.metricBands.macroCvr)).toEqual({
      healthy: 137,
      monitor: 102,
      critical: 1,
    });
    expect(result.outputs.summary.roas).toBeCloseTo(6.97, 2);
    expect(d.control[3]?.actual).toBeCloseTo(52.08, 2);
    expect(result.warnings.filter((w) => w.row === null)).toEqual([]);
  });

  it("messy: eight months, one warning for day first slash dates, NPS 49.70 (F5, F8)", () => {
    const result = run(loadRows("golden/race/messy/input.csv"));
    const d = result.outputs.dashboard;
    expect(d.channels).toHaveLength(6);
    expect(d.periodTrend.map((p) => p.period)).toEqual([
      "2024-01",
      "2024-02",
      "2024-03",
      "2024-04",
      "2024-05",
      "2024-06",
      "2024-07",
      "2024-08",
    ]);
    const note = result.warnings.filter((w) => w.row === null);
    expect(note).toHaveLength(1);
    expect(note[0]?.message).toContain("21 dates written with slashes");
    expect(d.control[3]?.actual).toBeCloseTo(49.7, 2);
  });

  it("handles the 1500 row fixture and the header-only file", () => {
    const big = loadRows("fixtures/race-1500-rows.csv");
    expect(big).toHaveLength(1500);
    expect(run(big).inputRowCount).toBe(1500);
    const none = run(loadRows("fixtures/race-header-only.csv"));
    expect(none.inputRowCount).toBe(0);
    expect(none.outputs.rows).toEqual([]);
  });
});

describe("RACE header sets (F9)", () => {
  const fieldsOf = (header: string[]) => {
    const map = mapHeaders(header);
    expect(map.missing).toEqual([]);
    expect(map.ignored).toEqual([]);
    return map.fields;
  };

  it("maps every field of the sample's 10 headers, the raw tab's 14 and the template's 14", () => {
    const sample = fieldsOf(readCsv("golden/race/sample/input.csv")[0] ?? []);
    const raw = fieldsOf(readCsv("golden/race/normal/input.csv")[0] ?? []);
    const template = fieldsOf(templateTable("race")[0] ?? []);
    expect(sample).toHaveLength(10);
    expect(new Set(raw).size).toBe(14);
    expect(new Set(template).size).toBe(14);
    expect(template).toEqual(raw.length === 14 ? template : raw);
  });
});

describe("RACE cleaning", () => {
  it("computes the KPIs for a clean row", () => {
    const [r] = run([row()]).outputs.rows;
    expect(r?.cleanedFlag).toBe("ready");
    expect(r?.actRate).toBeCloseTo(0.05);
    expect(r?.microCvr).toBeCloseTo(0.2);
    expect(r?.macroCvr).toBeCloseTo(0.2);
    expect(r?.roas).toBeCloseTo(6);
    expect(r?.loyaltyRate).toBeCloseTo(0.3);
    expect(r?.avgOrderValue).toBeCloseTo(30);
    expect(r?.healthScore).toBeCloseTo(100);
    expect(r?.rowHealth).toBe("healthy");
  });

  it("gives a ratio of nothing for zero spend", () => {
    const [r] = run([row({ adSpend: 0 })]).outputs.rows;
    expect(r?.roas).toBeNull();
    expect(r?.metricBands.roas).toBeNull();
    // Four KPIs present, all full marks.
    expect(r?.healthScore).toBeCloseTo(100);
  });

  it("treats a blank ad spend as zero", () => {
    const [r] = run([row({ adSpend: "" })]).outputs.rows;
    expect(r?.adSpend).toBe(0);
    expect(r?.roas).toBeNull();
  });

  it("gives no act rate for zero reach and keeps the row ready", () => {
    const [r] = run([row({ reach: 0 })]).outputs.rows;
    expect(r?.cleanedFlag).toBe("ready");
    expect(r?.actRate).toBeNull();
    // No Act Rate to judge, so the weakest of the rest is Convert (F1).
    expect(r?.weakestStage).toBe("convert");
  });

  it("flags a row with text in a required number column and names the row", () => {
    const result = run([row(), row({ reach: "lots" })]);
    const flagged = result.outputs.rows[1];
    expect(flagged?.cleanedFlag).toBe("flagged");
    expect(flagged?.reach).toBeNull();
    expect(flagged?.flagReasons).toEqual(["Reach is missing or invalid"]);
    expect(result.warnings.some((w) => w.row === 2 && w.message.includes("Reach"))).toBe(true);
    expect(result.outputs.summary.totalReady).toBe(1);
  });

  it("flags a blank required column (D-26)", () => {
    const [r] = run([row({ interactions: "" })]).outputs.rows;
    expect(r?.cleanedFlag).toBe("flagged");
  });

  it("flags negative required values and leaves optional negatives empty", () => {
    const [r] = run([row({ macroConv: -3, revenue: -5 })]).outputs.rows;
    expect(r?.cleanedFlag).toBe("flagged");
    expect(r?.revenue).toBeNull();
  });

  it("leaves text in an optional column empty and still ready", () => {
    const result = run([row({ revenue: "n/a", newAudiencePct: "n/a" })]);
    const [r] = result.outputs.rows;
    expect(r?.cleanedFlag).toBe("ready");
    expect(r?.revenue).toBeNull();
    expect(r?.newAudience).toBeNull();
    expect(result.warnings.map((w) => w.row)).toEqual([1, 1]);
  });

  it("reads numbers sent as text, with thousands commas", () => {
    const [r] = run([row({ reach: " 10,000 ", interactions: "500", newAudiencePct: "50" })]).outputs
      .rows;
    expect(r?.reach).toBe(10000);
    expect(r?.interactions).toBe(500);
    expect(r?.newAudience).toBe(0.5);
  });

  it("rejects percent signs and out of range percentages and NPS", () => {
    const [pct] = run([row({ newAudiencePct: "50%" })]).outputs.rows;
    expect(pct?.newAudience).toBeNull();
    const [range] = run([row({ newAudiencePct: 120, npsScore: 101 })]).outputs.rows;
    expect(range?.newAudience).toBeNull();
    expect(range?.nps).toBeNull();
  });

  it("defaults community growth to zero and keeps negatives", () => {
    const rows = run([row(), row({ communityGrowth: -4 })]).outputs.rows;
    expect(rows[0]?.communityGrowth).toBe(0);
    expect(rows[1]?.communityGrowth).toBe(-4);
  });

  it("prefers a supplied average order value", () => {
    const [r] = run([row({ avgOrderValue: "42.5" })]).outputs.rows;
    expect(r?.avgOrderValue).toBe(42.5);
  });

  it("trims period and channel text", () => {
    const [r] = run([row({ period: "  2025-01-01 ", channel: " Email " })]).outputs.rows;
    expect(r?.period).toBe("2025-01-01");
    expect(r?.channel).toBe("Email");
  });
});

describe("RACE blank rows", () => {
  it("skips a fully blank row without a warning", () => {
    const blank = { period: "", channel: "", reach: "", interactions: "", macroConv: "" };
    const result = run([row(), blank, row({ period: null, channel: undefined })]);
    expect(result.inputRowCount).toBe(3);
    expect(result.outputs.rows).toHaveLength(1);
    expect(result.warnings.filter((w) => w.row === 2 || w.row === 3)).toEqual([
      expect.objectContaining({ row: 3 }),
    ]);
  });

  it("skips a row that has data but no period and says so", () => {
    const result = run([row({ period: "" })]);
    expect(result.outputs.rows).toEqual([]);
    expect(result.warnings).toEqual([{ row: 1, message: "Period is blank, row skipped." }]);
  });

  it("returns empty aggregates for empty input", () => {
    const result = run([]);
    const { summary, dashboard } = result.outputs;
    expect(result.inputRowCount).toBe(0);
    expect(summary.totalReady).toBe(0);
    expect(summary.actRate).toBeNull();
    expect(summary.roas).toBeNull();
    expect(summary.totalRevenue).toBe(0);
    expect(dashboard.funnel.every((f) => f.band === null && f.topChannel === null)).toBe(true);
    expect(dashboard.channels).toEqual([]);
    expect(dashboard.periodTrend).toEqual([]);
  });
});

describe("RACE weakest stage and health (F1, F8)", () => {
  const stage = (o: Partial<RaceInputRow>) => run([row(o)]).outputs.rows[0]?.weakestStage;

  it("picks the stage furthest below its own healthy line", () => {
    // act 5% (1.67 of its line), micro 20% (2), macro 20% (1), loyalty 30% (1.5)
    expect(stage({})).toBe("convert");
    // Reach 10,000, Interactions 200, Micro 10, Macro 3, Repeat 1: Act Rate 2% is 0.67 of its
    // line, Micro-CVR 5% is 0.5, Macro-CVR 30% is 1.5, Loyalty 33% is 1.67. The old rule said Reach.
    expect(
      stage({
        reach: 10000,
        interactions: 200,
        microConv: 10,
        macroConv: 3,
        repeatInteractions: 1,
      }),
    ).toBe("act");
    // act 0.5 (16.7), micro 0.5 (5), macro 0.5 (2.5), loyalty 0.1 (0.5)
    expect(
      stage({
        reach: 1000,
        interactions: 500,
        microConv: 250,
        macroConv: 125,
        repeatInteractions: 12.5,
      }),
    ).toBe("engage");
    // act 0.001 is far below its line while the others pass
    expect(stage({ reach: 100000, interactions: 100 })).toBe("reach");
  });

  it("sends a tie to the earlier stage", () => {
    // Every rate exactly on its healthy line: 3%, 10%, 20%, 20%.
    expect(
      stage({
        reach: 100000,
        interactions: 3000,
        microConv: 300,
        macroConv: 60,
        repeatInteractions: 12,
      }),
    ).toBe("reach");
  });

  it("skips a missing rate, and gives a row with no rate no weakest stage", () => {
    // No reach, so no Act Rate. The rest are macro 1.0, micro 2.0, loyalty 1.5: Convert.
    expect(stage({ reach: 0 })).toBe("convert");
    const [r] = run([row({ reach: 0, interactions: 0, microConv: null, macroConv: 0, adSpend: 0 })])
      .outputs.rows;
    expect(r?.cleanedFlag).toBe("ready");
    expect(r?.weakestStage).toBeNull();
  });

  it("scores half marks in the monitor zone and zero below it", () => {
    // act 0.02 monitor, micro 0.2, macro 0.2, roas 1 critical, loyalty 0.3
    const [r] = run([row({ reach: 25000, adSpend: 600 })]).outputs.rows;
    expect(r?.metricBands.actRate).toBe("monitor");
    expect(r?.metricBands.roas).toBe("critical");
    expect(r?.healthScore).toBeCloseTo(((10 + 20 + 20 + 0 + 20) / 100) * 100);
    expect(r?.rowHealth).toBe("critical");
  });

  it("gives a row with no KPI at all no health score and no row health (F8)", () => {
    const [r] = run([row({ reach: 0, interactions: 0, microConv: 0, macroConv: 0, adSpend: 0 })])
      .outputs.rows;
    expect(r?.cleanedFlag).toBe("ready");
    expect(r?.healthScore).toBeNull();
    expect(r?.rowHealth).toBeNull();
    expect(r?.weakestStage).toBeNull();
  });

  it("counts the health classes over READY rows only (F8)", () => {
    const result = run([row(), row({ reach: "x" })]);
    const s = result.outputs.summary;
    expect(s.totalReady).toBe(1);
    expect(s.countHealthy + s.countMonitor + s.countCritical).toBe(1);
    expect(result.outputs.rows).toHaveLength(2);
  });

  it("rates Macro-CVR as a lead to sale rate (F2)", () => {
    const bandOfMacro = (macro: number) =>
      run([row({ microConv: 100, macroConv: macro })]).outputs.rows[0]?.metricBands.macroCvr;
    expect(bandOfMacro(20)).toBe("healthy");
    expect(bandOfMacro(19)).toBe("monitor");
    expect(bandOfMacro(10)).toBe("monitor");
    expect(bandOfMacro(9)).toBe("critical");
  });
});

describe("RACE pooled rates and drop-off (F3, F7)", () => {
  it("weights a big row more than a small one", () => {
    // Row A: reach 100, 50 interactions (50%). Row B: reach 10,000, 100 interactions (1%).
    const result = run([
      row({ reach: 100, interactions: 50, microConv: 5, macroConv: 1 }),
      row({ reach: 10000, interactions: 100, microConv: 5, macroConv: 1 }),
    ]);
    const s = result.outputs.summary;
    expect(s.actRate).toBeCloseTo(150 / 10100, 6);
    expect(result.outputs.dashboard.kpiPanel[0]?.band).toBe("monitor");
    // The row mean would have been 25.5%, healthy.
    const mean = (50 / 100 + 100 / 10000) / 2;
    expect(mean).toBeCloseTo(0.255, 3);
  });

  it("leaves a row out of a rate only when its own denominator is blank or 0", () => {
    const result = run([row(), row({ adSpend: 0, revenue: 500 })]);
    const s = result.outputs.summary;
    // ROAS pools the row with spend only (600 / 100), while total revenue counts both rows.
    expect(s.roas).toBeCloseTo(6);
    expect(s.totalRevenue).toBe(1100);
    // Act Rate pools both rows.
    expect(s.actRate).toBeCloseTo(0.05);
  });

  it("walks the stage chain in the drop-off", () => {
    const result = run([row()]);
    const d = result.outputs.dashboard.dropOff;
    // Reach 10,000, Interactions 500, Micro 100, Macro 20, Repeat 6.
    expect(d.reachToAct).toBeCloseTo(0.95);
    expect(d.actToLead).toBeCloseTo(0.8);
    expect(d.leadToSale).toBeCloseTo(0.8);
    expect(d.repeatRate).toBeCloseTo(0.3);
  });
});

describe("RACE dashboard", () => {
  it("gives any channel its own row and no warning (F4)", () => {
    const result = run([row({ channel: "Google Ads" })]);
    expect(result.warnings).toEqual([]);
    expect(result.outputs.dashboard.channels.map((c) => c.channel)).toEqual(["Google Ads"]);
  });

  it("matches channels without regard to case and keeps the first spelling", () => {
    const result = run([row({ channel: "TikTok" }), row({ channel: "tiktok" }), row()]);
    const channels = result.outputs.dashboard.channels;
    expect(channels.map((c) => c.channel).sort()).toEqual(["Email", "TikTok"]);
    expect(channels.find((c) => c.channel === "TikTok")?.totalReach).toBe(20000);
  });

  it("sorts the channels by revenue, ties by first appearance (F4)", () => {
    const result = run([
      row({ channel: "A", revenue: 100 }),
      row({ channel: "B", revenue: 300 }),
      row({ channel: "C", revenue: 100 }),
    ]);
    expect(result.outputs.dashboard.channels.map((c) => c.channel)).toEqual(["B", "A", "C"]);
  });

  it("builds one trend point per calendar month, in date order (F5)", () => {
    const result = run([
      row({ period: "2025-02-01" }),
      row({ period: "2025-01-15" }),
      row({ period: "2025-01-31" }),
    ]);
    const d = result.outputs.dashboard;
    expect(d.periodKind).toBe("month");
    expect(d.periodTrend.map((p) => [p.period, p.rows])).toEqual([
      ["2025-01", 2],
      ["2025-02", 1],
    ]);
    expect(result.outputs.rows.map((r) => r.period)).toEqual([
      "2025-02-01",
      "2025-01-15",
      "2025-01-31",
    ]);
  });

  it("reads slash dates day first and says so once", () => {
    const result = run([row({ period: "07/04/2025" }), row({ period: "08/04/2025" })]);
    expect(result.outputs.rows.map((r) => r.period)).toEqual(["2025-04-07", "2025-04-08"]);
    expect(result.warnings.filter((w) => w.row === null)).toHaveLength(1);
    expect(result.outputs.dashboard.periodTrend.map((p) => p.period)).toEqual(["2025-04"]);
  });

  it("keeps text periods in order of first appearance with one warning (F5)", () => {
    const result = run([row({ period: "Q1" }), row({ period: "Q2" }), row({ period: "Q1" })]);
    const d = result.outputs.dashboard;
    expect(d.periodKind).toBe("text");
    expect(d.periodTrend.map((p) => p.period)).toEqual(["Q1", "Q2"]);
    const notes = result.warnings.filter((w) => w.row === null);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.message).toContain("3 periods are not dates");
    expect(result.outputs.rows.map((r) => r.period)).toEqual(["Q1", "Q2", "Q1"]);
  });

  it("gives Reach no band (F6)", () => {
    const f = run([row()]).outputs.dashboard.funnel[0];
    expect(f?.stage).toBe("reach");
    expect(f?.value).toBe(10000);
    expect(f?.band).toBeNull();
  });

  it("compares the pooled rates with the typed targets", () => {
    const result = run([row()], { actRatePct: 4, microCvrPct: 25, roas: 6 });
    const panel = result.outputs.dashboard.kpiPanel;
    expect(panel[0]).toMatchObject({ kpi: "actRate", vsTarget: "above" });
    expect(panel[0]?.target).toBeCloseTo(0.04);
    expect(panel[1]).toMatchObject({ kpi: "microCvr", vsTarget: "below" });
    expect(panel[3]).toMatchObject({ kpi: "roas", target: 6, vsTarget: "above" });
    expect(panel[2]?.vsTarget).toBeNull();
  });

  it("rates SOSTAC progress met, close and behind", () => {
    // revenue 600, reach 10000, macro-CVR 20%, no NPS
    const result = run([row()], { revenue: 600, reach: 12500, macroCvrPct: 20 });
    const [revenue, reach, macro, nps] = result.outputs.dashboard.control;
    expect(revenue).toMatchObject({ status: "met", progress: 1 });
    expect(reach).toMatchObject({ status: "close", progress: 0.8 });
    // D-25: the sheet always says Behind for Macro-CVR, the engine compares the percentages.
    expect(macro?.status).toBe("met");
    expect(nps).toMatchObject({ status: "behind", progress: 0, actual: null });
  });

  it("scores NPS progress on a 0 to 200 scale over READY rows only (F8)", () => {
    const result = run([row({ npsScore: 50 }), row({ reach: "x", npsScore: 30 })], { nps: 40 });
    const nps = result.outputs.dashboard.control[3];
    expect(nps?.actual).toBe(50);
    expect(nps?.progress).toBeCloseTo(150 / 140);
    expect(nps?.status).toBe("met");
  });

  it("gives no progress for a zero or missing target", () => {
    const result = run([row()], { revenue: 0, nps: -100 });
    expect(result.outputs.dashboard.control[0]?.progress).toBe(0);
    expect(result.outputs.dashboard.control[1]?.progress).toBe(0);
  });

  it("is deterministic and has no hidden state", () => {
    const input = loadRows("golden/race/sample/input.csv");
    expect(run(input)).toEqual(run(input));
  });
});
