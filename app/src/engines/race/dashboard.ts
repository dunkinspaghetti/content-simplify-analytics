// Dashboard panels of the Founder script (buildDashboardSheet) as data. Display text, colours,
// sparklines and TEXT() formatting belong to the UI. Null is the sheet's "–".
// Engine 2.0.0 (D-51): every rate is pooled (F3), the channel table lists the channels in the data
// (F4), periods group by month (F5), Reach has no band (F6) and the drop-off follows the stage
// chain (F7).

import { mean, ratio, sum } from "../shared/numbers.ts";
import { metricBand, pooledKpis, readyRows } from "./calculate.ts";
import { KPI_THRESHOLDS, TARGET_CLOSE_PROGRESS, TARGET_MET_PROGRESS } from "./constants.ts";
import type {
  RaceChannelRow,
  RaceControlRow,
  RaceDashboard,
  RaceDropOff,
  RaceFunnelStage,
  RaceKpiName,
  RaceKpiPanelRow,
  RacePeriodPoint,
  RaceRow,
  RaceStage,
  RaceSummary,
  RaceTargets,
  RaceTopChannel,
  TargetStatus,
} from "./types.ts";

// The sheet's SUMIFS and AVERAGEIFS match text without regard to case.
export function sameChannel(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

// Distinct channel names among READY rows, in order of first appearance, ignoring case. The first
// spelling is kept.
export function distinctChannels(ready: readonly RaceRow[]): string[] {
  const out: string[] = [];
  for (const r of ready) {
    if (r.channel !== "" && !out.some((c) => sameChannel(c, r.channel))) out.push(r.channel);
  }
  return out;
}

function channelRow(channel: string, ready: readonly RaceRow[]): RaceChannelRow {
  const rows = ready.filter((r) => sameChannel(r.channel, channel));
  const rates = pooledKpis(rows);
  return {
    channel,
    totalReach: sum(rows.map((r) => r.reach)),
    actRate: rates.actRate,
    microCvr: rates.microCvr,
    macroCvr: rates.macroCvr,
    totalRevenue: sum(rows.map((r) => r.revenue)),
    roas: rates.roas,
    loyaltyRate: rates.loyaltyRate,
    avgHealthScore: mean(rows.map((r) => r.healthScore)),
  };
}

// Funnel "Top Channel" columns H to J. The sheet formula is
//   INDEX(Cleaned!B, MATCH(MAX(AVERAGEIFS(Calc!C, Calc!B, Cleaned!B, Calc!P, "✅ READY")), AVERAGEIFS(...), 0))
// which is meant to pick the best channel for the stage but, outside an ARRAYFORMULA, evaluates
// only the first row and so always names the first row's channel (decision D-24). This returns
// the intended channel: the highest total reach (Reach) or highest pooled stage rate, ties to the
// channel that appears first.
function topChannel(
  stage: RaceStage,
  ready: readonly RaceRow[],
  channels: readonly RaceChannelRow[],
): RaceTopChannel | null {
  let best: RaceTopChannel | null = null;
  let bestMetric = Number.NEGATIVE_INFINITY;
  for (const row of channels) {
    const rows = ready.filter((r) => sameChannel(r.channel, row.channel));
    let metric: number | null;
    let volume: number;
    if (stage === "reach") {
      metric = row.totalReach;
      volume = row.totalReach;
    } else if (stage === "act") {
      metric = row.actRate;
      volume = sum(rows.map((r) => r.interactions));
    } else if (stage === "convert") {
      metric = row.macroCvr;
      volume = sum(rows.map((r) => r.macroConv));
    } else {
      metric = row.loyaltyRate;
      volume = sum(rows.map((r) => r.repeatInteractions));
    }
    if (metric !== null && metric > bestMetric) {
      bestMetric = metric;
      best = { channel: row.channel, volume, rate: stage === "reach" ? row.actRate : metric };
    }
  }
  return best;
}

// Funnel rows 7 to 10. Reach carries no band (F6): Act Rate, measured against reach, carries the
// health signal for that stage, and a reach target belongs to the SOSTAC control row.
function funnel(
  ready: readonly RaceRow[],
  summary: RaceSummary,
  avgReach: number | null,
  channels: readonly RaceChannelRow[],
): RaceFunnelStage[] {
  return [
    {
      stage: "reach",
      totalVolume: summary.totalReach,
      value: avgReach,
      band: null,
      topChannel: topChannel("reach", ready, channels),
    },
    {
      stage: "act",
      totalVolume: sum(ready.map((r) => r.interactions)),
      value: summary.actRate,
      band: metricBand(summary.actRate, KPI_THRESHOLDS.actRate),
      topChannel: topChannel("act", ready, channels),
    },
    {
      stage: "convert",
      totalVolume: sum(ready.map((r) => r.macroConv)),
      value: summary.macroCvr,
      band: metricBand(summary.macroCvr, KPI_THRESHOLDS.macroCvr),
      topChannel: topChannel("convert", ready, channels),
    },
    {
      stage: "engage",
      totalVolume: sum(ready.map((r) => r.repeatInteractions)),
      value: summary.loyaltyRate,
      band: metricBand(summary.loyaltyRate, KPI_THRESHOLDS.loyaltyRate),
      topChannel: topChannel("engage", ready, channels),
    },
  ];
}

// Drop-off row 12 (F7): the share that did not move to the next step along Reach, Act, Lead,
// Sale. The three steps multiply back to sales per reach. Engage is the repeat rate.
function dropOff(summary: RaceSummary): RaceDropOff {
  const lost = (rate: number | null) => (rate === null ? null : 1 - rate);
  return {
    reachToAct: lost(summary.actRate),
    actToLead: lost(summary.microCvr),
    leadToSale: lost(summary.macroCvr),
    repeatRate: summary.loyaltyRate,
  };
}

// KPI panel rows 18 to 22. Target cells divide the typed percent by 100 for rates.
//   Target  =IFERROR(IF(SOSTACActRateTarget="","–",SOSTACActRateTarget/100),"–")
//   vs      =IFERROR(IF(OR(E18="",E18="–"),"–",IF(B18>=E18,"✅ Above","⚠️ Below")),"–")
function kpiPanel(summary: RaceSummary, targets: RaceTargets): RaceKpiPanelRow[] {
  const pct = (v: number | null | undefined) => (v === null || v === undefined ? null : v / 100);
  const defs: { kpi: RaceKpiName; value: number | null; target: number | null }[] = [
    { kpi: "actRate", value: summary.actRate, target: pct(targets.actRatePct) },
    { kpi: "microCvr", value: summary.microCvr, target: pct(targets.microCvrPct) },
    { kpi: "macroCvr", value: summary.macroCvr, target: pct(targets.macroCvrPct) },
    { kpi: "roas", value: summary.roas, target: targets.roas ?? null },
    { kpi: "loyaltyRate", value: summary.loyaltyRate, target: pct(targets.loyaltyPct) },
  ];
  return defs.map(({ kpi, value, target }) => ({
    kpi,
    value,
    band: metricBand(value, KPI_THRESHOLDS[kpi]),
    target,
    vsTarget: value === null || target === null ? null : value >= target ? "above" : "below",
  }));
}

function trendPoint(period: string, rows: readonly RaceRow[]): RacePeriodPoint {
  const rates = pooledKpis(rows);
  return {
    period,
    rows: rows.length,
    reach: sum(rows.map((r) => r.reach)),
    actRate: rates.actRate,
    macroCvr: rates.macroCvr,
    roas: rates.roas,
    loyaltyRate: rates.loyaltyRate,
    healthScore: mean(rows.map((r) => r.healthScore)),
  };
}

// Period trend (F5). When every READY row's Period is a date (the engine has already rewritten it
// as YYYY-MM-DD), one point per calendar month in date order. Otherwise one point per Period text
// in order of first appearance.
function periodTrend(ready: readonly RaceRow[], asMonths: boolean): RacePeriodPoint[] {
  const key = (r: RaceRow) => (asMonths ? r.period.slice(0, 7) : r.period);
  const keys = [...new Set(ready.map(key))];
  if (asMonths) keys.sort();
  return keys.map((k) =>
    trendPoint(
      k,
      ready.filter((r) => key(r) === k),
    ),
  );
}

function targetStatus(progress: number): TargetStatus {
  if (progress >= TARGET_MET_PROGRESS) return "met";
  if (progress >= TARGET_CLOSE_PROGRESS) return "close";
  return "behind";
}

// progress = actual / target, 0 when either is missing or the division fails:
//   IFERROR(IF(ISNUMBER(C51)*ISNUMBER(B51),C51/B51,0),0)
function plainProgress(actual: number | null, target: number | null | undefined): number {
  if (actual === null || target === null || target === undefined) return 0;
  return ratio(actual, target) ?? 0;
}

// SOSTAC control rows 51 to 54.
// Macro-CVR: the sheet puts TEXT(...) and a "%" string in the cells, so ISNUMBER fails and the row
// is always Behind. The target is a typed percent and the actual a fraction, so progress here is
// actual * 100 / target (decision D-25), now on the pooled rate.
// NPS: progress = (actual+100)/(target+100), actual is the average NPS of READY rows (F8, the
// sheet averaged every row).
function control(
  summary: RaceSummary,
  ready: readonly RaceRow[],
  targets: RaceTargets,
): RaceControlRow[] {
  const npsActual = mean(ready.map((r) => r.nps));
  const revenueProgress = plainProgress(summary.totalRevenue, targets.revenue);
  const reachProgress = plainProgress(summary.totalReach, targets.reach);
  const macroProgress =
    summary.macroCvr === null ? 0 : plainProgress(summary.macroCvr * 100, targets.macroCvrPct);
  const npsTarget = targets.nps ?? null;
  const npsProgress =
    npsActual === null || npsTarget === null ? 0 : (ratio(npsActual + 100, npsTarget + 100) ?? 0);
  return [
    {
      kpi: "revenue",
      target: targets.revenue ?? null,
      actual: summary.totalRevenue,
      progress: revenueProgress,
      status: targetStatus(revenueProgress),
    },
    {
      kpi: "reach",
      target: targets.reach ?? null,
      actual: summary.totalReach,
      progress: reachProgress,
      status: targetStatus(reachProgress),
    },
    {
      kpi: "macroCvr",
      target: targets.macroCvrPct ?? null,
      actual: summary.macroCvr,
      progress: macroProgress,
      status: targetStatus(macroProgress),
    },
    {
      kpi: "nps",
      target: npsTarget,
      actual: npsActual,
      progress: npsProgress,
      status: targetStatus(npsProgress),
    },
  ];
}

export function buildDashboard(
  rows: readonly RaceRow[],
  summary: RaceSummary,
  targets: RaceTargets,
  periodsAreDates: boolean,
): RaceDashboard {
  const ready = readyRows(rows);
  const avgReach = mean(ready.map((r) => r.reach));
  const channels = distinctChannels(ready).map((c) => channelRow(c, ready));
  // F4: highest revenue first. The sort is stable, so ties keep the order of first appearance.
  const table = [...channels].sort((a, b) => b.totalRevenue - a.totalRevenue);
  return {
    readyRows: summary.totalReady,
    periodKind: periodsAreDates ? "month" : "text",
    funnel: funnel(ready, summary, avgReach, channels),
    dropOff: dropOff(summary),
    kpiPanel: kpiPanel(summary, targets),
    channels: table,
    periodTrend: periodTrend(ready, periodsAreDates),
    avgReach,
    control: control(summary, ready, targets),
  };
}
