// Per-row KPIs, health score and the Calculations summary block of the Founder script
// (buildDataCleaningSheet columns O to T, buildCalculationsSheet). Null is the empty string.

import { mean, ratio, sum } from "../shared/numbers.ts";
import type { Band } from "../shared/run-result.ts";
import {
  HEALTH_POINTS_HEALTHY,
  HEALTH_POINTS_MONITOR,
  KPI_THRESHOLDS,
  type Threshold,
} from "./constants.ts";
import type {
  RaceCleanedFields,
  RaceKpiName,
  RaceKpis,
  RaceRow,
  RaceSummary,
  WeakestStage,
} from "./types.ts";

// O, Act Rate = Interactions / Reach. Pattern for O to S:
//   =ARRAYFORMULA(IF(A="","",IFERROR(IF((ISNUMBER(d))*(d>0),n/d,""),"")))
export function actRate(interactions: number | null, reach: number | null): number | null {
  return ratio(interactions, reach);
}

// P, Micro-CVR = Micro-Conv / Interactions.
export function microCvr(microConv: number | null, interactions: number | null): number | null {
  return ratio(microConv, interactions);
}

// Q, Macro-CVR = Macro-Conv / Micro-Conv (the Founder script divides by micro, not by clicks).
export function macroCvr(macroConv: number | null, microConv: number | null): number | null {
  return ratio(macroConv, microConv);
}

// R, ROAS = Revenue / Ad Spend.
export function roas(revenue: number | null, adSpend: number | null): number | null {
  return ratio(revenue, adSpend);
}

// S, Loyalty = Repeat Interactions / Macro-Conv.
export function loyaltyRate(repeat: number | null, macroConv: number | null): number | null {
  return ratio(repeat, macroConv);
}

export function computeKpis(c: RaceCleanedFields): RaceKpis {
  return {
    actRate: actRate(c.interactions, c.reach),
    microCvr: microCvr(c.microConv, c.interactions),
    macroCvr: macroCvr(c.macroConv, c.microConv),
    roas: roas(c.revenue, c.adSpend),
    loyaltyRate: loyaltyRate(c.repeatInteractions, c.macroConv),
  };
}

// T, Weakest RACE Stage (F1). The sheet took the lowest raw rate, which is nearly always Act Rate
// because it sits on a different scale. Each rate is now divided by its own healthy line and the
// lowest result is the weakest stage. A missing rate is skipped, ties go to the earlier stage, and
// a row with no rate has no weakest stage.
const STAGE_KPIS: readonly [WeakestStage, RaceKpiName][] = [
  ["reach", "actRate"],
  ["act", "microCvr"],
  ["convert", "macroCvr"],
  ["engage", "loyaltyRate"],
];

export function weakestStage(k: RaceKpis): WeakestStage | null {
  let best: WeakestStage | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const [stage, kpi] of STAGE_KPIS) {
    const value = k[kpi];
    if (value === null) continue;
    const score = value / KPI_THRESHOLDS[kpi].healthy;
    if (score < bestScore) {
      bestScore = score;
      best = stage;
    }
  }
  return best;
}

// J to N, metric flag: IF(NOT(ISNUMBER(x)),"–",IF(x>=healthy,"🟢",IF(x>=monitor,"🟡","🔴")))
export function metricBand(value: number | null, t: Threshold): Band | null {
  if (value === null) return null;
  if (value >= t.healthy) return "healthy";
  if (value >= t.monitor) return "monitor";
  return "critical";
}

function kpiPoints(value: number | null, t: Threshold): number {
  if (value === null) return 0;
  if (value >= t.healthy) return HEALTH_POINTS_HEALTHY;
  if (value >= t.monitor) return HEALTH_POINTS_MONITOR;
  return 0;
}

export const KPI_NAMES: readonly RaceKpiName[] = [
  "actRate",
  "microCvr",
  "macroCvr",
  "roas",
  "loyaltyRate",
];

// I, Health Score: points earned over points possible for the KPIs present, times 100.
//   IFERROR((pointsC+pointsD+pointsE+pointsF+pointsG)/(20*(ISNUMBER(C)+...+ISNUMBER(G)))*100,"")
export function healthScore(k: RaceKpis): number | null {
  let points = 0;
  let present = 0;
  for (const name of KPI_NAMES) {
    if (k[name] === null) continue;
    present += 1;
    points += kpiPoints(k[name], KPI_THRESHOLDS[name]);
  }
  if (present === 0) return null;
  return (points / (HEALTH_POINTS_HEALTHY * present)) * 100;
}

// O, Overall Row Health: worst flag wins. A row with no KPI at all has no health (F8, it was
// healthy in the sheet).
//   IF(MMULT((J:N="🔴")*1,{1;1;1;1;1})>0,"🔴 Critical",IF(MMULT((J:N="🟡")*1,{1;1;1;1;1})>0,"🟡 Monitor","🟢 Healthy"))
export function rowHealth(bands: Record<RaceKpiName, Band | null>): Band | null {
  const all = KPI_NAMES.map((n) => bands[n]);
  if (all.includes("critical")) return "critical";
  if (all.includes("monitor")) return "monitor";
  return all.includes("healthy") ? "healthy" : null;
}

export function buildRow(cleaned: RaceCleanedFields, sourceRow: number): RaceRow {
  const kpis = computeKpis(cleaned);
  const metricBands = {
    actRate: metricBand(kpis.actRate, KPI_THRESHOLDS.actRate),
    microCvr: metricBand(kpis.microCvr, KPI_THRESHOLDS.microCvr),
    macroCvr: metricBand(kpis.macroCvr, KPI_THRESHOLDS.macroCvr),
    roas: metricBand(kpis.roas, KPI_THRESHOLDS.roas),
    loyaltyRate: metricBand(kpis.loyaltyRate, KPI_THRESHOLDS.loyaltyRate),
  };
  return {
    ...cleaned,
    ...kpis,
    sourceRow,
    weakestStage: weakestStage(kpis),
    healthScore: healthScore(kpis),
    metricBands,
    rowHealth: rowHealth(metricBands),
  };
}

export function readyRows(rows: readonly RaceRow[]): RaceRow[] {
  return rows.filter((r) => r.cleanedFlag === "ready");
}

// F3: a pooled rate is the total of its numerator over the total of its denominator across the
// rows given. A row whose denominator is blank or 0 (or whose numerator is blank) is left out of
// that rate only, which is exactly the rows where the row's own rate is empty.
function pooled(
  rows: readonly RaceRow[],
  num: (r: RaceRow) => number | null,
  den: (r: RaceRow) => number | null,
): number | null {
  let n = 0;
  let d = 0;
  for (const r of rows) {
    const a = num(r);
    const b = den(r);
    if (a === null || b === null || b <= 0) continue;
    n += a;
    d += b;
  }
  return ratio(n, d);
}

export function pooledKpis(rows: readonly RaceRow[]): RaceKpis {
  return {
    actRate: pooled(
      rows,
      (r) => r.interactions,
      (r) => r.reach,
    ),
    microCvr: pooled(
      rows,
      (r) => r.microConv,
      (r) => r.interactions,
    ),
    macroCvr: pooled(
      rows,
      (r) => r.macroConv,
      (r) => r.microConv,
    ),
    roas: pooled(
      rows,
      (r) => r.revenue,
      (r) => r.adSpend,
    ),
    loyaltyRate: pooled(
      rows,
      (r) => r.repeatInteractions,
      (r) => r.macroConv,
    ),
  };
}

// Summary block at SUMMARY_ROW, READY rows only. The sheet averaged the row rates (AVERAGEIF) and
// counted the health classes over every row. Both change (F3, F8).
//   Total Revenue       =SUMIF(CleanedFlag,"✅ READY",CleanedRevenue)
//   Count Healthy rows  =COUNTIF(O,"🟢 Healthy")  (now over READY rows)
export function summarise(rows: readonly RaceRow[]): RaceSummary {
  const ready = readyRows(rows);
  const rates = pooledKpis(ready);
  return {
    totalReady: ready.length,
    actRate: rates.actRate,
    microCvr: rates.microCvr,
    macroCvr: rates.macroCvr,
    roas: rates.roas,
    loyaltyRate: rates.loyaltyRate,
    totalRevenue: sum(ready.map((r) => r.revenue)),
    totalAdSpend: sum(ready.map((r) => r.adSpend)),
    totalReach: sum(ready.map((r) => r.reach)),
    avgHealthScore: mean(ready.map((r) => r.healthScore)),
    countHealthy: ready.filter((r) => r.rowHealth === "healthy").length,
    countMonitor: ready.filter((r) => r.rowHealth === "monitor").length,
    countCritical: ready.filter((r) => r.rowHealth === "critical").length,
  };
}
