// Calculations and Dashboard logic of the Founder script with the accepted fixes (D-63).
// Pure: cleaned rows in, rows and figures out. Null stands for the sheet's empty string.

import { percentileInc } from "../rfm/cuts.ts";
import { dayNumberToIso } from "../shared/dates.ts";
import { mean, ratio, sum } from "../shared/numbers.ts";
import type { Band } from "../shared/run-result.ts";
import type { CleanedCustomer, CleanedResponse } from "./clean.ts";
import { idKey } from "./clean.ts";
import {
  type ClvSegment,
  NPS_GOOD,
  NPS_WATCH,
  PAYBACK_GOOD,
  PAYBACK_WATCH,
  POINTS,
  RATIO_GOOD,
  RATIO_WATCH,
  SEGMENT_PRIORITY,
  SEGMENTS,
  THIRD_HIGH,
  THIRD_LOW,
} from "./constants.ts";
import type {
  ClvGroupFigures,
  ClvMatrix,
  ClvPlannerLine,
  ClvResponseRow,
  ClvRow,
  ClvTrendPoint,
  NpsCategory,
} from "./types.ts";

// Higher is better: Good at `good` or more, Monitor at `watch` or more.
function bandUp(value: number | null, good: number, watch: number): Band | null {
  if (value === null) return null;
  return value >= good ? "healthy" : value >= watch ? "monitor" : "critical";
}

// Lower is better (payback months): Good at `good` or less, Monitor at `watch` or less.
function bandDown(value: number | null, good: number, watch: number): Band | null {
  if (value === null) return null;
  return value <= good ? "healthy" : value <= watch ? "monitor" : "critical";
}

export const ratioBand = (v: number | null) => bandUp(v, RATIO_GOOD, RATIO_WATCH);
export const paybackBand = (v: number | null) => bandDown(v, PAYBACK_GOOD, PAYBACK_WATCH);
export const npsBand = (v: number | null) => bandUp(v, NPS_GOOD, NPS_WATCH);

// ---- customers -------------------------------------------------------------------------------

export interface BuiltCustomers {
  rows: ClvRow[];
  derived: boolean;
  cuts: { low: number; high: number } | null;
}

// F10: with no label on any row the segment comes from margin CLV thirds (PERCENTILE.INC).
// With some labels and some blanks, the blank rows are flagged.
export function buildCustomers(cleaned: readonly CleanedCustomer[]): BuiltCustomers {
  const derived = cleaned.every((c) => c.segmentRead.kind === "blank");
  const parts = cleaned.map((c) => {
    const { aov, frequency, lifespan, margin, cac } = c;
    const basicClv =
      aov !== null && frequency !== null && lifespan !== null ? aov * frequency * lifespan : null;
    const marginClv = basicClv !== null && margin !== null ? (basicClv * margin) / 100 : null;
    const monthlyMargin =
      aov !== null && frequency !== null && margin !== null
        ? (aov * frequency * margin) / 100 / 12
        : null;
    // F4: paid back from gross margin. A zero margin never pays back, so it has no payback.
    const payback =
      cac !== null && cac > 0 && monthlyMargin !== null && monthlyMargin > 0
        ? cac / monthlyMargin
        : null;
    const ratioValue = cac !== null && cac > 0 ? ratio(marginClv, cac) : null;
    return { c, basicClv, marginClv, monthlyMargin, payback, ratioValue };
  });

  let cuts: { low: number; high: number } | null = null;
  if (derived) {
    const sorted = parts
      .filter((p) => p.c.reasons.length === 0 && p.marginClv !== null)
      .map((p) => p.marginClv as number)
      .sort((a, b) => a - b);
    if (sorted.length > 0) {
      cuts = { low: percentileInc(sorted, THIRD_LOW), high: percentileInc(sorted, THIRD_HIGH) };
    }
  }

  const rows = parts.map(({ c, basicClv, marginClv, monthlyMargin, payback, ratioValue }) => {
    const reasons = [...c.reasons];
    let segment: ClvSegment | null = null;
    if (derived) {
      if (c.reasons.length === 0 && marginClv !== null && cuts) {
        segment = marginClv >= cuts.high ? "high" : marginClv < cuts.low ? "low" : "mid";
      }
    } else if (c.segmentRead.kind === "segment") segment = c.segmentRead.segment;
    else if (c.segmentRead.kind === "blank") reasons.push("Customer Segment is blank");
    else reasons.push("Customer Segment is not High, Mid or Low Value");

    const ready = reasons.length === 0 && segment !== null;
    const poor =
      ratioValue === null && payback === null
        ? null
        : (ratioValue !== null && ratioValue < RATIO_WATCH) ||
          (payback !== null && payback > PAYBACK_WATCH);
    const row: ClvRow = {
      sourceRow: c.sourceRow,
      customerId: c.customerId,
      segment,
      segmentSource: derived ? "clv" : "label",
      aov: c.aov,
      frequency: c.frequency,
      lifespan: c.lifespan,
      margin: c.margin,
      cac: c.cac,
      basicClv,
      marginClv,
      monthlyMargin,
      payback,
      ratio: ratioValue,
      poorReturn: ready ? poor : null,
      ratioBand: ready ? ratioBand(ratioValue) : null,
      paybackBand: ready ? paybackBand(payback) : null,
      npsBand: null,
      healthScore: null,
      rowHealth: null,
      cleanedFlag: ready ? "ready" : "flagged",
      flagReasons: reasons,
    };
    return row;
  });
  return { rows, derived, cuts };
}

// ---- responses -------------------------------------------------------------------------------

function category(score: number): NpsCategory {
  return score >= 9 ? "promoter" : score >= 7 ? "passive" : "detractor";
}

export function buildResponses(
  cleaned: readonly CleanedResponse[],
  customers: readonly ClvRow[],
): ClvResponseRow[] {
  // F8: the first READY customer row with each Customer ID.
  const segmentById = new Map<string, ClvSegment>();
  for (const r of customers) {
    if (r.cleanedFlag === "ready" && r.customerId !== "" && r.segment) {
      const key = idKey(r.customerId);
      if (!segmentById.has(key)) segmentById.set(key, r.segment);
    }
  }
  return cleaned.map((c) => {
    const reasons: string[] = [];
    let segment: ClvSegment | null = null;
    if (c.segmentRead.kind === "segment") segment = c.segmentRead.segment;
    else if (c.segmentRead.kind === "unknown") {
      reasons.push("Segment is not High, Mid or Low Value");
    } else {
      segment = c.customerId === "" ? null : (segmentById.get(idKey(c.customerId)) ?? null);
      if (segment === null) reasons.push("Segment is blank and no Customer ID links to a customer");
    }
    if (c.scoreReason) reasons.push(c.scoreReason);
    const ready = reasons.length === 0 && segment !== null && c.score !== null;
    return {
      sourceRow: c.sourceRow,
      date: c.dateDay === null ? null : dayNumberToIso(c.dateDay),
      segment,
      score: c.score,
      category: ready && c.score !== null ? category(c.score) : null,
      customerId: c.customerId,
      verbatim: c.verbatim,
      cleanedFlag: ready ? "ready" : "flagged",
      flagReasons: reasons,
    };
  });
}

// ---- figures ---------------------------------------------------------------------------------

export function groupFigures(
  rows: readonly ClvRow[],
  responses: readonly ClvResponseRow[],
  recoveryRate: number,
): ClvGroupFigures {
  const withCac = rows.filter((r) => r.cac !== null && r.cac > 0);
  const cacTotal = sum(withCac.map((r) => r.cac));
  const monthlyTotal = sum(withCac.map((r) => r.monthlyMargin));
  const clvCac = cacTotal > 0 ? sum(withCac.map((r) => r.marginClv)) / cacTotal : null;
  const payback = cacTotal > 0 && monthlyTotal > 0 ? cacTotal / monthlyTotal : null;
  const atRisk = rows.filter((r) => r.poorReturn === true);
  const revenueAtRisk = sum(atRisk.map((r) => r.marginClv));

  const n = responses.length;
  const count = (c: NpsCategory) => responses.filter((r) => r.category === c).length;
  const promoters = count("promoter");
  const passives = count("passive");
  const detractors = count("detractor");
  const pct = (k: number) => (n === 0 ? null : k / n);
  const nps = n === 0 ? null : ((promoters - detractors) / n) * 100;

  const health = { healthy: 0, monitor: 0, critical: 0 };
  for (const r of rows) if (r.rowHealth) health[r.rowHealth] += 1;

  return {
    customers: rows.length,
    meanAov: mean(rows.map((r) => r.aov)),
    meanFrequency: mean(rows.map((r) => r.frequency)),
    meanLifespan: mean(rows.map((r) => r.lifespan)),
    meanMargin: mean(rows.map((r) => r.margin)),
    meanBasicClv: mean(rows.map((r) => r.basicClv)),
    meanMarginClv: mean(rows.map((r) => r.marginClv)),
    totalMarginClv: sum(rows.map((r) => r.marginClv)),
    cacRows: withCac.length,
    clvCac,
    clvCacBand: ratioBand(clvCac),
    payback,
    paybackBand: paybackBand(payback),
    poorReturnCount: atRisk.length,
    revenueAtRisk,
    recoverable: (revenueAtRisk * recoveryRate) / 100,
    responses: n,
    promoters,
    passives,
    detractors,
    promoterPct: pct(promoters),
    passivePct: pct(passives),
    detractorPct: pct(detractors),
    nps,
    npsBand: npsBand(nps),
    meanRating: mean(responses.map((r) => r.score)),
    npsVsOverall: null,
    rowHealth: health,
  };
}

// Health Score and Row Health for one READY row (Calculations N and O). A dimension with no value
// adds nothing to the points or to the points available.
export function applyHealth(row: ClvRow, segmentNps: Band | null): void {
  row.npsBand = segmentNps;
  const dims: [Band | null, { good: number; watch: number }][] = [
    [row.ratioBand, POINTS.ratio],
    [row.paybackBand, POINTS.payback],
    [segmentNps, POINTS.nps],
  ];
  let points = 0;
  let available = 0;
  for (const [band, p] of dims) {
    if (band === null) continue;
    available += p.good;
    points += band === "healthy" ? p.good : band === "monitor" ? p.watch : 0;
  }
  row.healthScore = available === 0 ? null : (points / available) * 100;
  const bands = dims.map(([b]) => b);
  row.rowHealth = bands.includes("critical")
    ? "critical"
    : bands.includes("monitor")
      ? "monitor"
      : bands.length > 0 && bands.some((b) => b === "healthy")
        ? "healthy"
        : null;
}

export function npsTrend(responses: readonly ClvResponseRow[]): ClvTrendPoint[] {
  const months = new Map<string, ClvResponseRow[]>();
  for (const r of responses) {
    if (r.date === null) continue;
    const key = r.date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), r]);
  }
  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, list]) => {
      const p = list.filter((r) => r.category === "promoter").length;
      const d = list.filter((r) => r.category === "detractor").length;
      return { month, nps: ((p - d) / list.length) * 100, responses: list.length };
    });
}

// F8: customers by segment and by the category of their latest linked response.
export function riskMatrix(
  rows: readonly ClvRow[],
  responses: readonly ClvResponseRow[],
): ClvMatrix | null {
  const latest = new Map<string, { day: string; category: NpsCategory }>();
  for (const r of responses) {
    if (r.customerId === "" || r.category === null) continue;
    const key = idKey(r.customerId);
    const prior = latest.get(key);
    // A later or equal date wins, an undated response loses to a dated one.
    if (!prior || (r.date ?? "") >= prior.day)
      latest.set(key, { day: r.date ?? "", category: r.category });
  }
  const cells = {} as ClvMatrix["cells"];
  const totals = {} as Record<string, number>;
  for (const s of SEGMENTS) {
    cells[s] = {
      promoter: { count: 0, avgMarginClv: null },
      passive: { count: 0, avgMarginClv: null },
      detractor: { count: 0, avgMarginClv: null },
    };
  }
  let linked = 0;
  for (const r of rows) {
    if (r.segment === null || r.customerId === "") continue;
    const hit = latest.get(idKey(r.customerId));
    if (!hit) continue;
    linked += 1;
    const cell = cells[r.segment][hit.category];
    const k = `${r.segment}/${hit.category}`;
    totals[k] = (totals[k] ?? 0) + (r.marginClv ?? 0);
    cell.count += 1;
    cell.avgMarginClv = (totals[k] ?? 0) / cell.count;
  }
  return linked === 0 ? null : { linkedCustomers: linked, cells };
}

export function plannerLines(segments: Record<ClvSegment, ClvGroupFigures>): ClvPlannerLine[] {
  return SEGMENTS.map((segment) => ({
    segment,
    ...SEGMENT_PRIORITY[segment],
    poorReturnCount: segments[segment].poorReturnCount,
    revenueAtRisk: segments[segment].revenueAtRisk,
    recoverable: segments[segment].recoverable,
  }));
}
