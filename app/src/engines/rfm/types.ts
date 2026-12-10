import type { RawCell } from "../shared/numbers.ts";
import type { Band, RunResult } from "../shared/run-result.ts";
import type { CutPoints, Priority, RfmKpiId, RfmSegment, RfmThresholds } from "./constants.ts";

export type { RawCell };

// One row of the Raw Transaction Data tab (columns A to E).
export interface RfmInputRow {
  customerId: RawCell;
  customerName?: RawCell;
  lastPurchaseDate: RawCell;
  totalPurchases: RawCell;
  totalRevenue: RawCell;
}

export interface RfmOptions {
  // YYYY-MM-DD. The sheet reads TODAY(), so the caller supplies it.
  asOfDate: string;
  // Label for money values, such as NPR. Defaults to DEFAULT_CURRENCY.
  currency?: string;
  // Cut points typed by the user. A ladder left out is set by the engine (F3): recency from the
  // sheet's days, frequency and money from the data with 30 or more customers.
  thresholds?: Partial<RfmThresholds>;
}

export type CleanedFlag = "ready" | "flagged";

// Where a ladder's cut points came from (F3).
export type RfmCutSource = "data" | "sheet-default" | "user";

export interface RfmCutPoints {
  recency: { cuts: CutPoints; source: RfmCutSource };
  frequency: { cuts: CutPoints; source: RfmCutSource };
  monetary: { cuts: CutPoints; source: RfmCutSource };
}
export type ChurnRisk = "high" | "stable";

// Data Cleaning columns A to N, then the RFM Scoring Health Flag and Row Health (ready rows only).
// Null stands for an empty cell.
export interface RfmRow {
  // 1-based position of the row in the input, header excluded. For a merged customer, the first
  // row with that Customer ID.
  sourceRow: number;
  customerId: string;
  customerName: string;
  // YYYY-MM-DD.
  lastPurchaseDate: string | null;
  totalPurchases: number | null;
  totalRevenue: number | null;
  aov: number | null;
  daysSince: number | null;
  rScore: number | null;
  fScore: number | null;
  mScore: number | null;
  composite: number | null;
  segment: RfmSegment | null;
  churnRisk: ChurnRisk;
  cleanedFlag: CleanedFlag;
  // Why the row is flagged, empty for ready rows.
  flagReasons: string[];
  healthFlag: Band | null;
  // 0 to 100.
  rowHealth: number | null;
}

// The RFM Scoring summary block (row 1006).
export interface RfmSummary {
  totalReady: number;
  segmentCounts: Record<RfmSegment, number>;
  segmentRevenue: Record<RfmSegment, number>;
  // Average composite of the ready rows in each segment, null when the segment is empty.
  segmentAvgComposite: Record<RfmSegment, number | null>;
  avgComposite: number | null;
  totalRevenue: number;
  highChurnCount: number;
  avgRScore: number | null;
  avgFScore: number | null;
}

export interface RfmSegmentLine {
  segment: RfmSegment;
  customers: number;
  // Fractions, 0.5 for 50%. Zero when the total is zero, as the sheet's IFERROR does.
  pctOfTotal: number;
  revenue: number;
  revenuePct: number;
  action: string;
}

export interface RfmKpiLine {
  kpi: RfmKpiId;
  value: number | null;
  // Null for the KPIs the sheet leaves without a status, and when there is no value.
  band: Band | null;
}

export interface RfmDashboard {
  segments: RfmSegmentLine[];
  kpis: RfmKpiLine[];
  // The five segments the sheet charts: champion, loyal, potential, recent, at-risk.
  distribution: { segment: RfmSegment; avgComposite: number | null }[];
  revenueConcentration: {
    championRevenue: number;
    championRevenuePct: number;
    atRiskPlusLostRevenue: number;
    atRiskPlusLostPct: number;
    totalRevenue: number;
  };
  dataQuality: {
    customersScored: number;
    // Input rows that had a Customer ID.
    rawRows: number;
    flaggedRows: number;
    // Rows folded into another row with the same Customer ID (F5).
    mergedRows: number;
    highChurnCustomers: number;
  };
}

export interface RfmPlannerLine {
  segment: RfmSegment;
  customers: number;
  channel: string;
  campaignType: string;
  offer: string;
  priority: Priority;
}

export interface RfmOutputs {
  rows: RfmRow[];
  summary: RfmSummary;
  dashboard: RfmDashboard;
  planner: RfmPlannerLine[];
  // The cut points the run used and where each ladder came from (F3).
  cutPoints: RfmCutPoints;
}

export type RfmRunResult = RunResult<RfmOutputs>;
