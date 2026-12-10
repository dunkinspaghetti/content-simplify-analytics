import type { RawCell } from "../shared/numbers.ts";
import type { Band, RunResult } from "../shared/run-result.ts";
import type { ClvSegment } from "./constants.ts";

export type { RawCell };

// One row of the Raw Customer Data tab (columns A to F), with the optional Customer ID of F8.
export interface ClvCustomerInputRow {
  customerId?: RawCell;
  segment?: RawCell;
  aov: RawCell;
  frequency: RawCell;
  lifespan: RawCell;
  margin: RawCell;
  cac?: RawCell;
}

// One row of the NPS Responses tab (columns A, B, C and G), with the optional Customer ID of F8.
export interface ClvResponseInputRow {
  responseDate?: RawCell;
  segment?: RawCell;
  score: RawCell;
  verbatim?: RawCell;
  customerId?: RawCell;
}

export interface ClvNpsOptions {
  // YYYY-MM-DD. The sheet reads TODAY(), so the caller supplies it.
  asOfDate: string;
  currency?: string;
  // F6, percent of revenue at risk assumed recoverable. Default 60.
  recoveryRate?: number;
}

export type CleanedFlag = "ready" | "flagged";
export type NpsCategory = "promoter" | "passive" | "detractor";

// Where a row's segment came from (F10): the typed label, or the margin CLV thirds.
export type SegmentSource = "label" | "clv";

// Data Cleaning columns A to L plus the Calculations health columns. Null is an empty cell.
export interface ClvRow {
  // 1-based position of the row in the input, header excluded.
  sourceRow: number;
  customerId: string;
  segment: ClvSegment | null;
  segmentSource: SegmentSource;
  aov: number | null;
  frequency: number | null;
  lifespan: number | null;
  margin: number | null;
  cac: number | null;
  basicClv: number | null;
  marginClv: number | null;
  monthlyMargin: number | null;
  // Months (F4, on gross margin). Null without a CAC.
  payback: number | null;
  ratio: number | null;
  // F7. Null when the row has neither ratio nor payback.
  poorReturn: boolean | null;
  ratioBand: Band | null;
  paybackBand: Band | null;
  npsBand: Band | null;
  // 0 to 100.
  healthScore: number | null;
  rowHealth: Band | null;
  cleanedFlag: CleanedFlag;
  flagReasons: string[];
}

export interface ClvResponseRow {
  sourceRow: number;
  // YYYY-MM-DD, null when the date is missing or not a date.
  date: string | null;
  segment: ClvSegment | null;
  score: number | null;
  category: NpsCategory | null;
  customerId: string;
  // Shown on screen only. Never in the prompt summary.
  verbatim: string;
  cleanedFlag: CleanedFlag;
  flagReasons: string[];
}

// Figures for all customers or one segment. READY rows and responses only.
export interface ClvGroupFigures {
  customers: number;
  meanAov: number | null;
  meanFrequency: number | null;
  meanLifespan: number | null;
  meanMargin: number | null;
  meanBasicClv: number | null;
  meanMarginClv: number | null;
  totalMarginClv: number;
  // F5, from totals over READY rows with a CAC.
  cacRows: number;
  clvCac: number | null;
  clvCacBand: Band | null;
  payback: number | null;
  paybackBand: Band | null;
  // F6, F7.
  poorReturnCount: number;
  revenueAtRisk: number;
  recoverable: number;
  // F2, F3.
  responses: number;
  promoters: number;
  passives: number;
  detractors: number;
  // Fractions of the READY responses.
  promoterPct: number | null;
  passivePct: number | null;
  detractorPct: number | null;
  nps: number | null;
  npsBand: Band | null;
  meanRating: number | null;
  // Segment NPS minus overall NPS, null for the overall group.
  npsVsOverall: number | null;
  rowHealth: { healthy: number; monitor: number; critical: number };
}

export interface ClvTrendPoint {
  // YYYY-MM.
  month: string;
  nps: number;
  responses: number;
}

export interface ClvMatrixCell {
  count: number;
  avgMarginClv: number | null;
}

// F8. Customers by segment and by the category of their latest linked response.
export interface ClvMatrix {
  linkedCustomers: number;
  cells: Record<ClvSegment, Record<NpsCategory, ClvMatrixCell>>;
}

export interface ClvPlannerLine {
  segment: ClvSegment;
  priority: string;
  when: string;
  poorReturnCount: number;
  revenueAtRisk: number;
  recoverable: number;
}

export interface ClvNpsOutputs {
  customers: ClvRow[];
  responses: ClvResponseRow[];
  overall: ClvGroupFigures;
  segments: Record<ClvSegment, ClvGroupFigures>;
  trend: ClvTrendPoint[];
  // Null when no response links to a customer.
  matrix: ClvMatrix | null;
  planner: ClvPlannerLine[];
  recoveryRate: number;
  // True when the segments came from the margin CLV thirds (F10).
  segmentsDerived: boolean;
  // Margin CLV cut points of the thirds, set when segmentsDerived.
  segmentCuts: { low: number; high: number } | null;
}

export type ClvNpsRunResult = RunResult<ClvNpsOutputs>;
