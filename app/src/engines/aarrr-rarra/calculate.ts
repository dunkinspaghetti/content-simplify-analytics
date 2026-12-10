// AARRR Calculations of the Founder script with the F3 to F11 rules of docs/specs/aarrr-rarra.md:
// pooled rates, bands, Weakest Stage, Health Score, the cohort table, revenue by period, the RARRA
// signal, the channel table and the period trends.

import { dayNumberToIso } from "../shared/dates.ts";
import { ratio } from "../shared/numbers.ts";
import type { Band } from "../shared/run-result.ts";
import { type CleanedCohort, channelKey } from "./clean.ts";
import {
  AARRR_ORDER,
  type AarrrStage,
  HEALTH_HEALTHY_FROM,
  HEALTH_MONITOR_FROM,
  RARRA_ORDER,
  RARRA_RETENTION_FROM,
  RARRA_RUN_NEEDED,
  RATED_STAGES,
  type RetentionWindow,
  STAGE_LINES,
} from "./constants.ts";
import type {
  AarrrFigures,
  AarrrOptions,
  AarrrRow,
  ChannelRow,
  CohortPeriodRow,
  RarraSignal,
  RevenueByPeriod,
  Trend,
  TrendMetric,
} from "./types.ts";

// ---- one row -------------------------------------------------------------------------------

export function bandOf(stage: AarrrStage, rate: number | null): Band | null {
  if (rate === null) return null;
  const line = STAGE_LINES[stage];
  if (line.lowerIsBetter) {
    return rate <= line.healthy ? "healthy" : rate <= line.monitor ? "monitor" : "critical";
  }
  return rate >= line.healthy ? "healthy" : rate >= line.monitor ? "monitor" : "critical";
}

const SEVERITY: Record<Band, number> = { critical: 0, monitor: 1, healthy: 2 };

// F6: how far a rate sits from its Healthy line, lowest is furthest. Churn is turned round, so
// 0% churn is infinitely far on the good side.
function distance(stage: AarrrStage, rate: number): number {
  const line = STAGE_LINES[stage];
  if (line.lowerIsBetter) return rate === 0 ? Number.POSITIVE_INFINITY : line.healthy / rate;
  return rate / line.healthy;
}

// F6: the stage in the worst band, then the furthest from its Healthy line. A stage with no data
// is skipped. A tie goes to the earlier stage.
export function weakestOf(
  rates: Record<AarrrStage, number | null>,
  bands: Record<AarrrStage, Band | null>,
): AarrrStage | null {
  let best: { stage: AarrrStage; severity: number; dist: number } | null = null;
  for (const stage of RATED_STAGES) {
    const rate = rates[stage];
    const band = bands[stage];
    if (rate === null || band === null) continue;
    const candidate = { stage, severity: SEVERITY[band], dist: distance(stage, rate) };
    if (
      best === null ||
      candidate.severity < best.severity ||
      (candidate.severity === best.severity && candidate.dist < best.dist)
    ) {
      best = candidate;
    }
  }
  return best?.stage ?? null;
}

// F7: the sheet's points, out of the points of the stages that have data, scaled to 100.
export function healthOf(bands: Record<AarrrStage, Band | null>): number | null {
  let earned = 0;
  let max = 0;
  for (const stage of RATED_STAGES) {
    const band = bands[stage];
    if (band === null) continue;
    const line = STAGE_LINES[stage];
    max += line.points;
    earned += band === "healthy" ? line.points : band === "monitor" ? line.monitorPoints : 0;
  }
  return max === 0 ? null : Math.round((earned / max) * 100);
}

export function healthBandOf(score: number): Band {
  return score >= HEALTH_HEALTHY_FROM
    ? "healthy"
    : score >= HEALTH_MONITOR_FROM
      ? "monitor"
      : "critical";
}

type RateMap = Record<AarrrStage, number | null>;

export function buildRow(c: CleanedCohort): AarrrRow {
  const flag = c.reasons.length > 0 ? "flagged" : c.tooRecent ? "partial" : "ready";
  const activation = ratio(c.activated, c.newUsers);
  const retention = ratio(c.retained, c.activated);
  const referral = c.referralsSent === null ? null : ratio(c.referralsSent, c.retained);
  const referralCvr =
    c.referralsSent === null || c.referralConversions === null
      ? null
      : ratio(c.referralConversions, c.referralsSent);
  const monetization = ratio(c.paying, c.newUsers);
  const churn = c.churned === null ? null : ratio(c.churned, c.activated);
  const arpu = ratio(c.revenue, c.paying);

  let bands: AarrrRow["bands"] = null;
  let weakestStage: AarrrStage | null = null;
  let healthScore: number | null = null;
  if (flag === "ready") {
    const rates: RateMap = { activation, retention, referral, monetization, churn };
    bands = {
      activation: bandOf("activation", activation),
      retention: bandOf("retention", retention),
      referral: bandOf("referral", referral),
      monetization: bandOf("monetization", monetization),
      churn: bandOf("churn", churn),
    };
    weakestStage = weakestOf(rates, bands);
    healthScore = healthOf(bands);
  }
  return {
    sourceRow: c.sourceRow,
    flag,
    flagReasons: c.reasons,
    flagFields: c.fields,
    cohortPeriod: c.day === null ? null : dayNumberToIso(c.day),
    channel: c.channel,
    newUsers: c.newUsers,
    activated: c.activated,
    retained: c.retained,
    referralsSent: c.referralsSent,
    referralConversions: c.referralConversions,
    paying: c.paying,
    revenue: c.revenue,
    churned: c.churned,
    activation,
    retention,
    referral,
    referralCvr,
    monetization,
    churn,
    arpu,
    bands,
    weakestStage,
    healthScore,
  };
}

// ---- pooled rates (F3) ---------------------------------------------------------------------

interface Pool {
  rows: number;
  newUsers: number;
  activated: number;
  retained: number;
  paying: number;
  revenue: number;
  // Referral: rows with Referrals Sent present, over their Retained.
  sent: number;
  sentRetained: number;
  // Referral CVR: rows with both referral counts present.
  cvrSent: number;
  conversions: number;
  // Churn: rows with Churned present, over their Activated.
  churned: number;
  churnActivated: number;
}

function newPool(): Pool {
  return {
    rows: 0,
    newUsers: 0,
    activated: 0,
    retained: 0,
    paying: 0,
    revenue: 0,
    sent: 0,
    sentRetained: 0,
    cvrSent: 0,
    conversions: 0,
    churned: 0,
    churnActivated: 0,
  };
}

// READY rows only: their counts are all present.
function addRow(p: Pool, r: AarrrRow): void {
  p.rows += 1;
  p.newUsers += r.newUsers ?? 0;
  p.activated += r.activated ?? 0;
  p.retained += r.retained ?? 0;
  p.paying += r.paying ?? 0;
  p.revenue += r.revenue ?? 0;
  if (r.referralsSent !== null) {
    p.sent += r.referralsSent;
    p.sentRetained += r.retained ?? 0;
    if (r.referralConversions !== null) {
      p.cvrSent += r.referralsSent;
      p.conversions += r.referralConversions;
    }
  }
  if (r.churned !== null) {
    p.churned += r.churned;
    p.churnActivated += r.activated ?? 0;
  }
}

function poolOf(rows: readonly AarrrRow[]): Pool {
  const p = newPool();
  for (const r of rows) addRow(p, r);
  return p;
}

function ratesOf(p: Pool) {
  return {
    activation: ratio(p.activated, p.newUsers),
    retention: ratio(p.retained, p.activated),
    referral: ratio(p.sent, p.sentRetained),
    referralCvr: ratio(p.conversions, p.cvrSent),
    monetization: ratio(p.paying, p.newUsers),
    churn: ratio(p.churned, p.churnActivated),
    arpu: ratio(p.revenue, p.paying),
  };
}

// ---- figures -------------------------------------------------------------------------------

function trendOf(periods: readonly { period: string; value: number | null }[]): Trend {
  const latest = periods.at(-1)?.value ?? null;
  const prior = periods.at(-2)?.value ?? null;
  const delta = latest === null || prior === null ? null : latest - prior;
  const direction =
    delta === null ? null : Math.abs(delta) < 1e-12 ? "flat" : delta > 0 ? "up" : "down";
  return { series: [...periods], latest, prior, delta, direction };
}

export function figuresOf(
  rows: readonly AarrrRow[],
  options: AarrrOptions,
  retentionWindow: RetentionWindow,
  windowDays: number,
  slashDateRows: number,
): AarrrFigures {
  const ready = rows.filter((r) => r.flag === "ready");
  const partial = rows.filter((r) => r.flag === "partial");
  const total = poolOf(ready);
  const rates = ratesOf(total);

  // Stage bands from the group rates, Weakest Stage and Health Score likewise.
  const stageRates: RateMap = {
    activation: rates.activation,
    retention: rates.retention,
    referral: rates.referral,
    monetization: rates.monetization,
    churn: rates.churn,
  };
  const stageBands = Object.fromEntries(
    RATED_STAGES.map((s) => [s, bandOf(s, stageRates[s])]),
  ) as Record<AarrrStage, Band | null>;
  const stages = Object.fromEntries(
    RATED_STAGES.map((s) => [
      s,
      {
        rate: stageRates[s],
        band: stageBands[s],
        weakRows: ready.filter((r) => r.weakestStage === s).length,
      },
    ]),
  ) as AarrrFigures["stages"];
  const headlineScore = ready.length === 0 ? null : healthOf(stageBands);

  const counts = { healthy: 0, monitor: 0, critical: 0 };
  for (const r of ready) {
    if (r.healthScore !== null) counts[healthBandOf(r.healthScore)] += 1;
  }

  // F8: one row per cohort period, oldest first. A period with no READY row but a PARTIAL one shows
  // its size and Activation only.
  const byPeriod = new Map<string, { ready: AarrrRow[]; partial: AarrrRow[] }>();
  for (const r of [...ready, ...partial]) {
    if (r.cohortPeriod === null) continue;
    const slot = byPeriod.get(r.cohortPeriod) ?? { ready: [], partial: [] };
    (r.flag === "ready" ? slot.ready : slot.partial).push(r);
    byPeriod.set(r.cohortPeriod, slot);
  }
  const cohorts: CohortPeriodRow[] = [...byPeriod.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([period, slot]) => {
      if (slot.ready.length > 0) {
        const p = poolOf(slot.ready);
        const r = ratesOf(p);
        return {
          period,
          rows: p.rows,
          size: p.newUsers,
          activation: r.activation,
          retentionState: "measured" as const,
          retention: r.retention,
          referral: r.referral,
          monetization: r.monetization,
          arpu: r.arpu,
          revenue: p.revenue,
        };
      }
      const size = slot.partial.reduce((s, r) => s + (r.newUsers ?? 0), 0);
      const activated = slot.partial.reduce((s, r) => s + (r.activated ?? 0), 0);
      return {
        period,
        rows: slot.partial.length,
        size,
        activation: ratio(activated, size),
        retentionState: "notMeasured" as const,
        retention: null,
        referral: null,
        monetization: null,
        arpu: null,
        revenue: null,
      };
    });
  const measured = cohorts.filter((c) => c.retentionState === "measured");

  // F9: the two most recent READY periods.
  const latest = measured.at(-1);
  const prior = measured.at(-2);
  const revenueByPeriod: RevenueByPeriod = {
    latestPeriod: latest?.period ?? null,
    latestRevenue: latest?.revenue ?? null,
    priorPeriod: prior?.period ?? null,
    priorRevenue: prior?.revenue ?? null,
    change:
      latest?.revenue != null && prior?.revenue != null ? latest.revenue - prior.revenue : null,
    changePct:
      latest?.revenue != null && prior?.revenue != null && prior.revenue > 0
        ? (latest.revenue - prior.revenue) / prior.revenue
        : null,
    latestArpu: latest?.arpu ?? null,
  };

  // F10: the run of latest periods with Retention at or above the line, and the order it picks.
  let run = 0;
  for (let i = measured.length - 1; i >= 0; i--) {
    const retention = measured[i]?.retention ?? null;
    if (retention === null || retention < RARRA_RETENTION_FROM) break;
    run += 1;
  }
  const met = run >= RARRA_RUN_NEEDED;
  const requested = options.view ?? "auto";
  const viewUsed: "aarrr" | "rarra" = requested === "auto" ? (met ? "rarra" : "aarrr") : requested;
  const rarra: RarraSignal = {
    run,
    met,
    retentionFrom: RARRA_RETENTION_FROM,
    runNeeded: RARRA_RUN_NEEDED,
    viewRequested: requested,
    viewUsed,
    order: viewUsed === "rarra" ? RARRA_ORDER : AARRR_ORDER,
  };

  // F11: channels as entered, most new users first (a tie keeps the order first seen).
  const channelMap = new Map<string, { name: string; rows: AarrrRow[] }>();
  for (const r of ready) {
    const key = channelKey(r.channel);
    const slot = channelMap.get(key) ?? { name: r.channel, rows: [] };
    slot.rows.push(r);
    channelMap.set(key, slot);
  }
  const channels: ChannelRow[] = [...channelMap.values()]
    .map((slot) => {
      const p = poolOf(slot.rows);
      const r = ratesOf(p);
      return {
        channel: slot.name,
        rows: p.rows,
        newUsers: p.newUsers,
        activation: r.activation,
        retention: r.retention,
        monetization: r.monetization,
        revenue: p.revenue,
        arpu: r.arpu,
      };
    })
    .sort((a, b) => b.newUsers - a.newUsers);

  const series = (metric: TrendMetric) =>
    trendOf(measured.map((c) => ({ period: c.period, value: c[metric] })));

  return {
    rowsRead: rows.length,
    rowsReady: ready.length,
    rowsPartial: partial.length,
    rowsFlagged: rows.length - ready.length - partial.length,
    slashDateRows,
    retentionWindow,
    windowDays,
    totalNewUsers: total.newUsers,
    totalRevenue: total.revenue,
    totalPaying: total.paying,
    arpu: rates.arpu,
    stages,
    referralCvr: rates.referralCvr,
    weakestStage: ready.length === 0 ? null : weakestOf(stageRates, stageBands),
    health: {
      score: headlineScore,
      band: headlineScore === null ? null : healthBandOf(headlineScore),
      counts,
    },
    cohorts,
    cohortTotal:
      ready.length === 0
        ? null
        : {
            rows: total.rows,
            size: total.newUsers,
            activation: rates.activation,
            retention: rates.retention,
            referral: rates.referral,
            monetization: rates.monetization,
            arpu: rates.arpu,
          },
    revenueByPeriod,
    rarra,
    channels,
    trends: {
      activation: series("activation"),
      retention: series("retention"),
      monetization: series("monetization"),
      arpu: series("arpu"),
    },
  };
}
