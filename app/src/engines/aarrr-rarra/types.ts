import type { RawCell } from "../shared/numbers.ts";
import type { Band, RunResult } from "../shared/run-result.ts";
import type { AarrrStage, FunnelStage, RetentionWindow } from "./constants.ts";

export type { RawCell };

// One cohort: a start date and a channel, with a count for each stage. The sheet's Notes column and
// any other column are never read, so they never reach a result, the prompt summary or analytics.
export interface AarrrInputRow {
  cohortPeriod: RawCell;
  channel?: RawCell;
  newUsers: RawCell;
  activated: RawCell;
  retained: RawCell;
  referralsSent?: RawCell;
  referralConversions?: RawCell;
  paying: RawCell;
  revenue: RawCell;
  churned?: RawCell;
}

export interface AarrrOptions {
  // YYYY-MM-DD, the report date. It replaces the sheet's TODAY() in the PARTIAL age test.
  asOfDate: string;
  // Default D30.
  retentionWindow?: RetentionWindow;
  // F10. "auto" (default) uses the RARRA order once the signal is met.
  view?: "auto" | "aarrr" | "rarra";
  currency?: string;
}

export type AarrrFlag = "ready" | "partial" | "flagged";

export interface AarrrRow {
  // 1-based position of the row in the input, header excluded.
  sourceRow: number;
  flag: AarrrFlag;
  flagReasons: string[];
  flagFields: string[];
  // YYYY-MM-DD, null when blank or not a date.
  cohortPeriod: string | null;
  channel: string;
  newUsers: number | null;
  activated: number | null;
  retained: number | null;
  referralsSent: number | null;
  referralConversions: number | null;
  paying: number | null;
  revenue: number | null;
  churned: number | null;
  // Rates at full precision, null when not measured or the denominator is 0.
  activation: number | null;
  retention: number | null;
  referral: number | null;
  referralCvr: number | null;
  monetization: number | null;
  churn: number | null;
  arpu: number | null;
  // READY rows only, null otherwise.
  bands: Record<AarrrStage, Band | null> | null;
  weakestStage: AarrrStage | null;
  healthScore: number | null;
}

export interface StageFigure {
  rate: number | null;
  band: Band | null;
  // READY rows whose Weakest Stage is this one.
  weakRows: number;
}

export interface CohortPeriodRow {
  // YYYY-MM-DD.
  period: string;
  rows: number;
  size: number;
  activation: number | null;
  // "notMeasured" when every row of the period is PARTIAL.
  retentionState: "measured" | "notMeasured";
  retention: number | null;
  referral: number | null;
  monetization: number | null;
  arpu: number | null;
  revenue: number | null;
}

export interface CohortTotal {
  rows: number;
  size: number;
  activation: number | null;
  retention: number | null;
  referral: number | null;
  monetization: number | null;
  arpu: number | null;
}

export interface RevenueByPeriod {
  latestPeriod: string | null;
  latestRevenue: number | null;
  priorPeriod: string | null;
  priorRevenue: number | null;
  change: number | null;
  // Change over prior revenue, null when there is no prior or it is 0.
  changePct: number | null;
  latestArpu: number | null;
}

export interface RarraSignal {
  // The run of most recent measured periods with Retention at or above the line.
  run: number;
  met: boolean;
  retentionFrom: number;
  runNeeded: number;
  viewRequested: "auto" | "aarrr" | "rarra";
  viewUsed: "aarrr" | "rarra";
  order: readonly FunnelStage[];
}

export interface ChannelRow {
  // The first spelling seen.
  channel: string;
  rows: number;
  newUsers: number;
  activation: number | null;
  retention: number | null;
  monetization: number | null;
  revenue: number;
  arpu: number | null;
}

export type TrendMetric = "activation" | "retention" | "monetization" | "arpu";

export interface Trend {
  // One point per measured period, oldest first.
  series: { period: string; value: number | null }[];
  latest: number | null;
  prior: number | null;
  // latest minus prior: a share for a rate (-0.058 is down 5.8 points), an amount for ARPU.
  delta: number | null;
  direction: "up" | "down" | "flat" | null;
}

export interface AarrrFigures {
  rowsRead: number;
  rowsReady: number;
  rowsPartial: number;
  rowsFlagged: number;
  // Rows whose slash date could be month first and was read day first (F1).
  slashDateRows: number;
  retentionWindow: RetentionWindow;
  windowDays: number;
  totalNewUsers: number;
  totalRevenue: number;
  totalPaying: number;
  arpu: number | null;
  stages: Record<AarrrStage, StageFigure>;
  referralCvr: number | null;
  weakestStage: AarrrStage | null;
  health: {
    score: number | null;
    band: Band | null;
    counts: { healthy: number; monitor: number; critical: number };
  };
  cohorts: CohortPeriodRow[];
  cohortTotal: CohortTotal | null;
  revenueByPeriod: RevenueByPeriod;
  rarra: RarraSignal;
  channels: ChannelRow[];
  trends: Record<TrendMetric, Trend>;
}

export interface AarrrOutputs {
  rows: AarrrRow[];
  figures: AarrrFigures;
}

export type AarrrRunResult = RunResult<AarrrOutputs>;
