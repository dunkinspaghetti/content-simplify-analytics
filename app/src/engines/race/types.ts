import type { RawCell } from "../shared/numbers.ts";
import type { Band, RunResult } from "../shared/run-result.ts";

export type { RawCell };

// One row of the Raw Campaign Data tab. Only period and channel are labels, the rest are
// numbers that may arrive as text. campaignName, avgOrderValue, communityGrowth and npsScore
// are optional columns in the raw tab.
export interface RaceInputRow {
  period: RawCell;
  channel: RawCell;
  campaignName?: RawCell;
  reach: RawCell;
  // 0 to 100, entered as a percent.
  newAudiencePct?: RawCell;
  adSpend?: RawCell;
  interactions: RawCell;
  microConv?: RawCell;
  macroConv: RawCell;
  revenue?: RawCell;
  avgOrderValue?: RawCell;
  repeatInteractions?: RawCell;
  communityGrowth?: RawCell;
  npsScore?: RawCell;
}

// Targets typed into the SOSTAC Planner. Null or missing means not set. Rates are percents
// (5 means 5%), as typed in the sheet.
export interface RaceTargets {
  revenue?: number | null;
  reach?: number | null;
  macroCvrPct?: number | null;
  nps?: number | null;
  actRatePct?: number | null;
  microCvrPct?: number | null;
  roas?: number | null;
  loyaltyPct?: number | null;
}

export interface RaceOptions {
  // YYYY-MM-DD. The sheet prints TODAY() as its report date, so the caller supplies it.
  asOfDate: string;
  // Label for money values, such as NPR. Defaults to DEFAULT_CURRENCY.
  currency?: string;
  targets?: RaceTargets;
}

export type CleanedFlag = "ready" | "flagged";
export type WeakestStage = "reach" | "act" | "convert" | "engage";

// Data Cleaning columns A to N, plus the flag. Null stands for an empty cell.
export interface RaceCleanedFields {
  period: string;
  channel: string;
  campaignName: string;
  reach: number | null;
  // Fraction, 0.5 for 50%.
  newAudience: number | null;
  adSpend: number | null;
  interactions: number | null;
  microConv: number | null;
  macroConv: number | null;
  revenue: number | null;
  avgOrderValue: number | null;
  repeatInteractions: number | null;
  communityGrowth: number | null;
  nps: number | null;
  cleanedFlag: CleanedFlag;
  // Why the row is flagged, empty for ready rows.
  flagReasons: string[];
}

export interface RaceKpis {
  actRate: number | null;
  microCvr: number | null;
  macroCvr: number | null;
  roas: number | null;
  loyaltyRate: number | null;
}

export type RaceKpiName = keyof RaceKpis;

// One output row: Data Cleaning and Calculations merged, in input order.
export interface RaceRow extends RaceCleanedFields, RaceKpis {
  // 1-based position in the input, header excluded.
  sourceRow: number;
  // Null when the row has no KPI at all (F1, F8).
  weakestStage: WeakestStage | null;
  healthScore: number | null;
  // Null where the KPI is empty.
  metricBands: Record<RaceKpiName, Band | null>;
  // Null when the row has no KPI at all (F8).
  rowHealth: Band | null;
}

// Calculations summary block, READY rows only. Every rate is pooled (F3): the total of its
// numerator over the total of its denominator, leaving out rows where the denominator is blank or 0.
export interface RaceSummary {
  totalReady: number;
  actRate: number | null;
  microCvr: number | null;
  macroCvr: number | null;
  // Total revenue over the ad spend of the rows that have spend.
  roas: number | null;
  loyaltyRate: number | null;
  totalRevenue: number;
  totalAdSpend: number;
  totalReach: number;
  // The mean of the row scores, a score per row and not a rate.
  avgHealthScore: number | null;
  countHealthy: number;
  countMonitor: number;
  countCritical: number;
}

export type RaceStage = "reach" | "act" | "convert" | "engage";

export interface RaceTopChannel {
  channel: string;
  volume: number;
  rate: number | null;
}

export interface RaceFunnelStage {
  stage: RaceStage;
  totalVolume: number;
  // Reach: average reach per READY row. The other stages: the pooled rate.
  value: number | null;
  // Null for Reach (F6) and when the rate is not available.
  band: Band | null;
  topChannel: RaceTopChannel | null;
}

// Share lost between steps of the chain (F7), and the repeat rate. Null when not available.
export interface RaceDropOff {
  reachToAct: number | null;
  actToLead: number | null;
  leadToSale: number | null;
  // Repeat buyers over sales. Engage is not a step that sales pass through, so it is not a loss.
  repeatRate: number | null;
}

export interface RaceKpiPanelRow {
  kpi: RaceKpiName;
  // The pooled rate.
  value: number | null;
  band: Band | null;
  // Same unit as value (a fraction for rates).
  target: number | null;
  vsTarget: "above" | "below" | null;
}

export interface RaceChannelRow {
  channel: string;
  totalReach: number;
  actRate: number | null;
  microCvr: number | null;
  macroCvr: number | null;
  totalRevenue: number;
  roas: number | null;
  loyaltyRate: number | null;
  avgHealthScore: number | null;
}

// A calendar month "YYYY-MM" when every READY row's Period reads as a date, else the Period text.
export interface RacePeriodPoint {
  period: string;
  rows: number;
  reach: number;
  actRate: number | null;
  macroCvr: number | null;
  roas: number | null;
  loyaltyRate: number | null;
  healthScore: number | null;
}

export type TargetStatus = "met" | "close" | "behind";

export interface RaceControlRow {
  kpi: "revenue" | "reach" | "macroCvr" | "nps";
  target: number | null;
  actual: number | null;
  // 0 when the target or the actual is missing.
  progress: number;
  status: TargetStatus;
}

export interface RaceDashboard {
  readyRows: number;
  // month: one point per calendar month in date order. text: Periods as typed (F5).
  periodKind: "month" | "text";
  funnel: RaceFunnelStage[];
  dropOff: RaceDropOff;
  kpiPanel: RaceKpiPanelRow[];
  channels: RaceChannelRow[];
  periodTrend: RacePeriodPoint[];
  avgReach: number | null;
  control: RaceControlRow[];
}

export interface RaceOutputs {
  rows: RaceRow[];
  summary: RaceSummary;
  dashboard: RaceDashboard;
}

export type RaceRunResult = RunResult<RaceOutputs>;
