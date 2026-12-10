// Aggregates of the Founder script: the RFM Scoring summary block (row 1006), the Segment Summary
// dashboard and the Campaign Planner counts. Only READY rows count, as every COUNTIFS and SUMIFS
// in the sheet filters on the Data Flag.

import { mean, sum } from "../shared/numbers.ts";
import type { Band } from "../shared/run-result.ts";
import {
  KPI_HIGHER_IS_BETTER,
  KPI_LOWER_IS_BETTER,
  PLANNER_DEFAULTS,
  type RfmKpiId,
  type RfmSegment,
  SEGMENT_ACTION,
  SEGMENTS,
} from "./constants.ts";
import type {
  RfmDashboard,
  RfmKpiLine,
  RfmPlannerLine,
  RfmRow,
  RfmSegmentLine,
  RfmSummary,
} from "./types.ts";

function perSegment<T>(make: (segment: RfmSegment) => T): Record<RfmSegment, T> {
  return Object.fromEntries(SEGMENTS.map((s) => [s, make(s)])) as Record<RfmSegment, T>;
}

// Sheet pattern: IFERROR(a/b,0).
function shareOf(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

export function summarise(rows: readonly RfmRow[]): RfmSummary {
  const ready = rows.filter((r) => r.cleanedFlag === "ready");
  const inSegment = (segment: RfmSegment) => ready.filter((r) => r.segment === segment);
  return {
    totalReady: ready.length,
    // B1006:H1006, COUNTIFS(flag, READY, segment, label)
    segmentCounts: perSegment((s) => inSegment(s).length),
    // SUMIFS(revenue, flag, READY, segment, label)
    segmentRevenue: perSegment((s) => sum(inSegment(s).map((r) => r.totalRevenue))),
    // AVERAGEIFS(composite, segment, label, flag, READY)
    segmentAvgComposite: perSegment((s) => mean(inSegment(s).map((r) => r.composite))),
    // I1006, AVERAGEIF(flag, READY, composite)
    avgComposite: mean(ready.map((r) => r.composite)),
    totalRevenue: sum(ready.map((r) => r.totalRevenue)),
    highChurnCount: ready.filter((r) => r.churnRisk === "high").length,
    avgRScore: mean(ready.map((r) => r.rScore)),
    avgFScore: mean(ready.map((r) => r.fScore)),
  };
}

// Status of a "higher is better" KPI:
//   IF(J>=healthy,"🟢 Healthy",IF(J>=monitor,"🟡 Monitor","🔴 Critical"))
// The sheet compares the dash it shows for "no ready rows" as text, and text is above every number
// there, so it answers Healthy. The engine gives no status instead (D-32).
function higherIsBetter(
  value: number | null,
  rule: { healthy: number; monitor: number },
): Band | null {
  if (value === null) return null;
  if (value >= rule.healthy) return "healthy";
  return value >= rule.monitor ? "monitor" : "critical";
}

// Status of a "lower is better" KPI:
//   IF(J>critical,"🔴 Critical",IF(J>monitor,"🟡 Monitor","🟢 Healthy"))
function lowerIsBetter(value: number, rule: { critical: number; monitor: number }): Band {
  if (value > rule.critical) return "critical";
  return value > rule.monitor ? "monitor" : "healthy";
}

export function buildDashboard(
  rows: readonly RfmRow[],
  summary: RfmSummary,
  rawRows: number,
  mergedRows: number,
): RfmDashboard {
  const total = summary.totalReady;
  const totalRevenue = summary.totalRevenue;

  const segments: RfmSegmentLine[] = SEGMENTS.map((segment) => {
    const revenue = summary.segmentRevenue[segment];
    return {
      segment,
      customers: summary.segmentCounts[segment],
      pctOfTotal: shareOf(summary.segmentCounts[segment], total),
      revenue,
      revenuePct: shareOf(revenue, totalRevenue),
      action: SEGMENT_ACTION[segment],
    };
  });

  const championShare = shareOf(summary.segmentRevenue.champion, totalRevenue);
  const atRiskShare = shareOf(summary.segmentRevenue["at-risk"], totalRevenue);
  const atRiskPlusLost = summary.segmentRevenue["at-risk"] + summary.segmentRevenue.lost;

  const kpi = (id: RfmKpiId, value: number | null, band: Band | null): RfmKpiLine => ({
    kpi: id,
    value,
    band,
  });
  const kpis: RfmKpiLine[] = [
    kpi("totalCustomers", total, null),
    // F6: shown with no band.
    kpi("avgComposite", summary.avgComposite, null),
    kpi("totalRevenue", totalRevenue, null),
    kpi(
      "championRevenueShare",
      championShare,
      higherIsBetter(championShare, KPI_HIGHER_IS_BETTER.championRevenueShare),
    ),
    kpi(
      "atRiskRevenueShare",
      atRiskShare,
      lowerIsBetter(atRiskShare, KPI_LOWER_IS_BETTER.atRiskRevenueShare),
    ),
    kpi("highChurnCustomers", summary.highChurnCount, null),
    kpi(
      "avgRecencyScore",
      summary.avgRScore,
      higherIsBetter(summary.avgRScore, KPI_HIGHER_IS_BETTER.avgRecencyScore),
    ),
    kpi(
      "avgFrequencyScore",
      summary.avgFScore,
      higherIsBetter(summary.avgFScore, KPI_HIGHER_IS_BETTER.avgFrequencyScore),
    ),
  ];

  return {
    segments,
    kpis,
    // Panel 3 lists the five segments above Hibernating.
    distribution: SEGMENTS.slice(0, 5).map((segment) => ({
      segment,
      avgComposite: summary.segmentAvgComposite[segment],
    })),
    revenueConcentration: {
      championRevenue: summary.segmentRevenue.champion,
      championRevenuePct: championShare,
      atRiskPlusLostRevenue: atRiskPlusLost,
      atRiskPlusLostPct: shareOf(atRiskPlusLost, totalRevenue),
      totalRevenue,
    },
    dataQuality: {
      customersScored: total,
      // COUNTIF(Raw A, "<>"): every row that has a Customer ID.
      rawRows,
      // COUNTIF(Data Cleaning N, "⚠️ FLAGGED")
      flaggedRows: rows.length - total,
      mergedRows,
      highChurnCustomers: summary.highChurnCount,
    },
  };
}

export function buildPlanner(summary: RfmSummary): RfmPlannerLine[] {
  return SEGMENTS.map((segment) => ({
    segment,
    customers: summary.segmentCounts[segment],
    ...PLANNER_DEFAULTS[segment],
  }));
}
