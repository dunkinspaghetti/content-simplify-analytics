import { describe, expect, it } from "vitest";
import { DEFAULT_THRESHOLDS } from "../../src/engines/rfm/constants.ts";
import {
  actionCards,
  draftFrom,
  filterRows,
  groupsByCount,
  heatGrid,
  many,
  parseDraft,
  pct,
  shareParts,
  thresholdsError,
  toDraft,
} from "../../src/web/dashboard/rfm-view.ts";
import { EXAMPLE_AS_OF_DATE, exampleTable } from "../../src/web/examples.ts";
import { runTable } from "../../src/web/run-table.ts";

function exampleRun(thresholds?: typeof DEFAULT_THRESHOLDS) {
  const out = runTable({
    engine: "rfm",
    table: exampleTable("rfm"),
    currency: "USD",
    asOfDate: EXAMPLE_AS_OF_DATE,
    ...(thresholds ? { thresholds } : {}),
  });
  if (out.engine !== "rfm") throw new Error("expected an RFM run");
  return out.result;
}

describe("RFM dashboard numbers", () => {
  const result = exampleRun();
  const { summary } = result.outputs;

  it("the five parts of the sales bar add up to all of the sales", () => {
    const parts = shareParts(result);
    expect(parts).toHaveLength(5);
    expect(parts.reduce((t, p) => t + p.revenue, 0)).toBeCloseTo(summary.totalRevenue, 6);
    expect(parts.reduce((t, p) => t + p.share, 0)).toBeCloseTo(1, 6);
  });

  it("the ranked bar lists only groups with customers, biggest first", () => {
    const groups = groupsByCount(result);
    expect(groups.every((g) => g.customers > 0)).toBe(true);
    const counts = groups.map((g) => g.customers);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(counts.reduce((t, c) => t + c, 0)).toBe(summary.totalReady);
  });

  it("action cards only appear for groups that have customers and rest on that group's sales", () => {
    const cards = actionCards(result);
    for (const c of cards) {
      expect(summary.segmentCounts[c.segment]).toBeGreaterThan(0);
      expect(c.rests).toBe(summary.segmentRevenue[c.segment]);
    }
    const word: Record<string, string> = { "at-risk": "Act", potential: "Watch", champion: "Good" };
    expect(cards.map((c) => c.word)).toEqual(cards.map((c) => word[c.segment]));
  });

  it("the score map counts every scored customer once", () => {
    const { grid } = heatGrid(result.outputs.rows);
    const total = [...grid.values()].reduce((t, c) => t + c, 0);
    const scored = result.outputs.rows.filter((r) => r.rScore && r.fScore).length;
    expect(total).toBe(scored);
  });

  it("the group filter keeps matching rows and can show the rows left out", () => {
    const rows = result.outputs.rows;
    expect(filterRows(rows, "all")).toHaveLength(rows.length);
    expect(filterRows(rows, "champion").every((r) => r.segment === "champion")).toBe(true);
    expect(filterRows(rows, "left-out").every((r) => r.segment === null)).toBe(true);
  });

  it("small text helpers", () => {
    expect(pct(0.004)).toBe("<1%");
    expect(pct(0)).toBe("0%");
    expect(pct(0.456)).toBe("46%");
    expect(pct(null)).toBe("n/a");
    expect(many(1, "customer")).toBe("1 customer");
    expect(many(2, "customer")).toBe("2 customers");
  });
});

describe("cut point editor", () => {
  it("starts from the cut points the engine used", () => {
    const result = exampleRun();
    const draft = draftFrom(result);
    expect(draft.recency.map(Number)).toEqual(result.outputs.cutPoints.recency.cuts);
    expect(thresholdsError(parseDraft(draft))).toBeNull();
  });

  it("accepts the standard cut points and refuses wrong order, negatives and blanks", () => {
    expect(thresholdsError(DEFAULT_THRESHOLDS)).toBeNull();
    expect(thresholdsError({ ...DEFAULT_THRESHOLDS, recency: [90, 60, 30, 180] })).toMatch(
      /Days since last order.*not be smaller/,
    );
    expect(thresholdsError({ ...DEFAULT_THRESHOLDS, frequency: [2, 3, 6, 10] })).toMatch(
      /Number of orders.*not be larger/,
    );
    expect(thresholdsError({ ...DEFAULT_THRESHOLDS, monetary: [5000, 2000, 1000, -1] })).toMatch(
      /Total spent.*0 or more/,
    );
    expect(
      thresholdsError({ ...DEFAULT_THRESHOLDS, monetary: [5000, 2000, 1000, Number.NaN] }),
    ).toMatch(/Total spent/);
  });

  it("equal neighbours are accepted, as the engine's own data cut points often have them", () => {
    expect(thresholdsError({ ...DEFAULT_THRESHOLDS, frequency: [3, 1, 1, 1] })).toBeNull();
    expect(thresholdsError({ ...DEFAULT_THRESHOLDS, recency: [30, 30, 90, 180] })).toBeNull();
  });

  it("a half typed or blank box is refused, and a long decimal is rounded for the boxes", () => {
    const d = draftFrom(exampleRun());
    expect(thresholdsError(parseDraft({ ...d, monetary: ["5000", "2000", "1000", ""] }))).toMatch(
      /Total spent/,
    );
    expect(thresholdsError(parseDraft({ ...d, monetary: ["5000", "2000", "1000", "-"] }))).toMatch(
      /Total spent/,
    );
    expect(
      toDraft({ ...DEFAULT_THRESHOLDS, frequency: [3.2000000000003, 1, 1, 1] }).frequency[0],
    ).toBe("3.2");
  });

  it("typing new cut points runs the same engine and moves the groups", () => {
    const base = exampleRun();
    const strict = exampleRun({ ...DEFAULT_THRESHOLDS, recency: [3, 6, 9, 12] });
    expect(strict.outputs.cutPoints.recency.source).toBe("user");
    expect(strict.outputs.cutPoints.recency.cuts).toEqual([3, 6, 9, 12]);
    expect(strict.outputs.summary.segmentCounts).not.toEqual(base.outputs.summary.segmentCounts);
    // Same customers, only scored differently.
    expect(strict.outputs.summary.totalReady).toBe(base.outputs.summary.totalReady);
  });
});
