import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { runRace } from "../../src/engines/race/index.ts";
import type { RaceInputRow } from "../../src/engines/race/types.ts";
import { SEGMENTS } from "../../src/engines/rfm/constants.ts";
import { runRfm } from "../../src/engines/rfm/index.ts";
import type { RfmInputRow } from "../../src/engines/rfm/types.ts";
import { EXAMPLE_AS_OF_DATE, exampleTable } from "../../src/web/examples.ts";
import {
  PRIORITY_TEXT,
  RACE_COLUMN_TEXT,
  RACE_STAGE_ORDER,
  RACE_STAGE_TEXT,
  RACE_TILE_TEXT,
  RFM_COLUMN_TEXT,
  RFM_SEGMENT_TEXT,
  RFM_TILE_TEXT,
  ROW_STATUS_TEXT,
  STATUS_TEXT,
} from "../../src/web/glossary.ts";
import { rowsFromTable } from "../../src/web/run-table.ts";
import { raceSummary, rfmSummary } from "../../src/web/summary.ts";
import { parseCsv } from "../helpers/csv.ts";

function golden(path: string): string[][] {
  const url = new URL(`../golden/${path}/input.csv`, import.meta.url);
  return parseCsv(readFileSync(fileURLToPath(url), "utf8"));
}

const KPI_IDS = ["actRate", "microCvr", "macroCvr", "roas", "loyaltyRate"] as const;
const RFM_KPI_IDS = [
  "totalCustomers",
  "avgComposite",
  "totalRevenue",
  "championRevenueShare",
  "atRiskRevenueShare",
  "highChurnCustomers",
  "avgRecencyScore",
  "avgFrequencyScore",
] as const;

function raceFrom(table: string[][], asOfDate: string) {
  return runRace(rowsFromTable("race", table) as RaceInputRow[], { asOfDate, currency: "NPR" });
}

function rfmFrom(table: string[][], asOfDate: string) {
  return runRfm(rowsFromTable("rfm", table) as RfmInputRow[], { asOfDate, currency: "NPR" });
}

describe("glossary", () => {
  it("has a complete entry for every KPI, stage, segment and status", () => {
    const entries = [
      ...Object.values(RACE_TILE_TEXT),
      ...Object.values(RACE_STAGE_TEXT),
      ...Object.values(RFM_TILE_TEXT),
      ...Object.values(RFM_SEGMENT_TEXT),
      ...Object.values(STATUS_TEXT),
      ...Object.values(ROW_STATUS_TEXT),
    ];
    for (const e of entries) {
      expect(e.plain.length).toBeGreaterThan(0);
      expect(e.meaning.length).toBeGreaterThan(0);
      expect(e.good.length).toBeGreaterThan(0);
    }
    for (const id of KPI_IDS) expect(RACE_TILE_TEXT[id]).toBeDefined();
    for (const id of RFM_KPI_IDS) expect(RFM_TILE_TEXT[id]).toBeDefined();
    for (const id of SEGMENTS) expect(RFM_SEGMENT_TEXT[id]).toBeDefined();
    for (const id of RACE_STAGE_ORDER) expect(RACE_STAGE_TEXT[id]).toBeDefined();
    expect(Object.keys(PRIORITY_TEXT)).toEqual(["high", "medium", "low"]);
  });

  it("has a note for every result table column", () => {
    for (const e of [...Object.values(RACE_COLUMN_TEXT), ...Object.values(RFM_COLUMN_TEXT)]) {
      expect(e.plain.length).toBeGreaterThan(0);
      expect(e.short.length).toBeGreaterThan(0);
    }
  });

  it("uses no em dash and no bold marks", () => {
    const all = JSON.stringify([
      RACE_TILE_TEXT,
      RACE_STAGE_TEXT,
      RFM_TILE_TEXT,
      RFM_SEGMENT_TEXT,
      STATUS_TEXT,
      ROW_STATUS_TEXT,
      RACE_COLUMN_TEXT,
      RFM_COLUMN_TEXT,
    ]);
    expect(all).not.toContain("—");
    expect(all).not.toContain("**");
  });
});

describe("example data", () => {
  it("RACE example runs with no warnings", () => {
    const result = raceFrom(exampleTable("race"), EXAMPLE_AS_OF_DATE);
    expect(result.warnings).toEqual([]);
    expect(result.outputs.summary.totalReady).toBe(result.inputRowCount);
    expect(result.inputRowCount).toBeGreaterThanOrEqual(12);
  });

  it("RFM example runs with no warnings and has more than one group of customers", () => {
    const result = rfmFrom(exampleTable("rfm"), EXAMPLE_AS_OF_DATE);
    expect(result.warnings).toEqual([]);
    expect(result.outputs.summary.totalReady).toBe(result.inputRowCount);
    const groups = SEGMENTS.filter((s) => result.outputs.summary.segmentCounts[s] > 0);
    expect(groups.length).toBeGreaterThanOrEqual(4);
  });

  it("returns a fresh copy each time", () => {
    const a = exampleTable("rfm");
    a[1] = ["changed"];
    expect(exampleTable("rfm")[1]?.[0]).not.toBe("changed");
  });
});

describe("plain summaries", () => {
  it("RACE sample golden: headline and three lines filled from the result", () => {
    const result = raceFrom(golden("race/sample"), "2026-10-01");
    const s = raceSummary(result);
    const { dashboard } = result.outputs;
    const good = dashboard.kpiPanel.filter((k) => k.band === "healthy").length;
    expect(s.headline).toBe(`${good} of your 5 marketing measures are in the good range.`);
    expect(s.lines).toHaveLength(3);
    expect(s.lines[0]).toMatch(
      /^(Look at this first: .* is .*\.|Every measure is in the good range\.)/,
    );
    expect(s.lines[1]).toMatch(
      /^You spent NPR [\d,]+ on ads and made NPR [\d,]+ in sales, which is [\d.]+x for each 1 spent\.$/,
    );
    expect(s.lines[2]).toMatch(/^.+ brought in the most sales, NPR [\d,]+\.$/);
  });

  it("RACE example: the best channel line names the channel with the most sales", () => {
    const result = raceFrom(exampleTable("race"), EXAMPLE_AS_OF_DATE);
    const top = [...result.outputs.dashboard.channels].sort(
      (a, b) => b.totalRevenue - a.totalRevenue,
    )[0];
    expect(raceSummary(result).lines.at(-1)).toContain(top?.channel ?? "none");
  });

  it("RACE messy golden still gives a summary without throwing", () => {
    const result = raceFrom(golden("race/messy"), "2026-10-01");
    const s = raceSummary(result);
    expect(s.headline.length).toBeGreaterThan(0);
    expect(s.lines.length).toBeLessThanOrEqual(3);
  });

  it("RACE with nothing usable says so plainly", () => {
    const result = raceFrom(
      [
        ["Period", "Channel", "Reach", "Interactions", "Macro-Conversions (Sales)"],
        ["", "", "", "", ""],
      ],
      "2026-10-01",
    );
    expect(raceSummary(result).headline).toBe(
      "There was not enough information to rate your marketing.",
    );
  });

  it("RFM normal golden: headline and lines filled from the result", () => {
    const result = rfmFrom(golden("rfm/normal"), "2026-10-01");
    const s = rfmSummary(result);
    expect(s.headline).toBe("200 customers were counted and 0 of them are your best customers.");
    expect(s.lines[0]).toBe("Your best customers bring in 0.0% of your sales.");
    // Engine 2.0.0 (D-50): every customer has been silent for a year, so 70% of sales sit with
    // At Risk and Lost customers and all 200 are likely to leave.
    expect(s.lines[1]).toMatch(
      /^70\.0% of your sales \(NPR 10,358,141\) comes from customers who are slipping away or already lost\.$/,
    );
    expect(s.lines[2]).toBe(
      "200 customers may leave soon. They have not bought for a long time and rarely buy.",
    );
  });

  it("RFM example: counts the best customers and the customers likely to leave", () => {
    const result = rfmFrom(exampleTable("rfm"), EXAMPLE_AS_OF_DATE);
    const s = rfmSummary(result);
    const best = result.outputs.summary.segmentCounts.champion;
    expect(s.headline).toBe(
      `36 customers were counted and ${best} of them are your best customers.`,
    );
    const churn = result.outputs.dashboard.dataQuality.highChurnCustomers;
    const last = s.lines.at(-1) ?? "";
    expect(last).toBe(
      churn === 1
        ? "1 customer may leave soon. They have not bought for a long time and rarely buy."
        : churn > 1
          ? `${churn} customers may leave soon. They have not bought for a long time and rarely buy.`
          : "No customer looks likely to leave soon.",
    );
  });

  it("RFM with no customers says so plainly", () => {
    const result = rfmFrom(
      [
        ["Customer ID", "Last Purchase Date", "Total Purchases", "Total Revenue"],
        ["", "", "", ""],
      ],
      "2026-10-01",
    );
    expect(rfmSummary(result).headline).toBe("There were no customers to score.");
  });
});
