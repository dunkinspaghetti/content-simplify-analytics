import type { RawCell } from "../shared/numbers.ts";
import type { Band, RunResult } from "../shared/run-result.ts";
import type { AidaStage } from "./constants.ts";

export type { RawCell };

// One survey response. The sheet's 34 columns reduce to these 17 fields (docs/specs/aida.md section
// 4). Gender, Location, the multiple choice answers that feed no figure and the four open answers
// are never read, so they never reach a result, the prompt summary or analytics.
export interface AidaInputRow {
  responseId?: RawCell;
  timestamp?: RawCell;
  ageRange?: RawCell;
  customerType?: RawCell;
  discoveryChannel?: RawCell;
  findability: RawCell;
  knowledge?: RawCell;
  contentEngagement: RawCell;
  benefitComm: RawCell;
  productFit: RawCell;
  priceInfluence: RawCell;
  emotionalConnection: RawCell;
  actionTaken: RawCell;
  purchaseEase: RawCell;
  decisionTimeline?: RawCell;
  wouldRecommend?: RawCell;
  satisfaction: RawCell;
}

export interface AidaOptions {
  // YYYY-MM-DD. Stamped on the result. No figure uses it.
  asOfDate: string;
  currency?: string;
}

export type AidaFlag = "ready" | "flagged";
export type AidaOutcome = "converted" | "noAction" | "other";

// The eight 1 to 5 answers, after cleaning. Null when blank or not a whole number from 1 to 5.
export interface AidaAnswers {
  findability: number | null;
  contentEngagement: number | null;
  benefitComm: number | null;
  productFit: number | null;
  priceInfluence: number | null;
  emotionalConnection: number | null;
  purchaseEase: number | null;
  satisfaction: number | null;
}

export interface AidaRow {
  // 1-based position of the row in the input, header excluded.
  sourceRow: number;
  // Trimmed and upper case. Blank when the row has none.
  responseId: string;
  // YYYY-MM-DD, null when blank or not a date. Display only.
  timestamp: string | null;
  ageRange: string;
  customerType: string;
  discoveryChannel: string;
  actionTaken: string;
  answers: AidaAnswers;
  // F7. Null when the answer is blank or not one of the four.
  knowledge: number | null;
  // Set for any row with an Action Taken answer, READY or not, so a data check can count them.
  outcome: AidaOutcome | null;
  // Decision Speed, 1 to 5.
  decisionSpeed: number | null;
  wouldRecommend: boolean | null;
  cleanedFlag: AidaFlag;
  flagReasons: string[];
  // Column labels behind a bad or missing answer.
  flagFields: string[];
  // READY rows only below.
  scores: Record<AidaStage, number> | null;
  overall: number | null;
  band: Band | null;
  weak: Record<AidaStage, boolean> | null;
  priceLed: boolean | null;
}

export interface Share {
  count: number;
  // Fraction of READY responses, null when there are none.
  share: number | null;
}

export type Bottleneck =
  | { kind: "single"; stage: AidaStage }
  // The stages within LEVEL_GAP of the lowest, lowest first.
  | { kind: "level"; stages: AidaStage[] };

export interface SegmentRow {
  label: string;
  count: number;
  // Null when the group has fewer than MIN_GROUP responses.
  conversion: number | null;
  meanOverall: number | null;
  tooFew: boolean;
}

export interface AidaFigures {
  responses: number;
  flaggedRows: number;
  flaggedByReason: Record<string, number>;
  stageMeans: Record<AidaStage, number | null>;
  stageBands: Record<AidaStage, Band | null>;
  overallMean: number | null;
  overallBand: Band | null;
  weak: Record<AidaStage, Share>;
  converted: Share;
  noAction: Share;
  otherAction: Share;
  wouldRecommend: { yes: number; no: number; pct: number | null };
  priceLed: Share;
  meanDecisionSpeed: number | null;
  bottleneck: Bottleneck | null;
  // The channel or channels with the most READY responses.
  topChannel: { labels: string[]; count: number } | null;
  bandCounts: Record<Band, number>;
  // READY rows whose Awareness is Findability alone because Pre-Engagement Awareness was not usable.
  knowledgeUnknownRows: number;
  ageRange: SegmentRow[];
  customerType: SegmentRow[];
  discoveryChannel: SegmentRow[];
  bestConvertingChannel: { label: string; conversion: number; count: number } | null;
}

export interface AidaOutputs {
  rows: AidaRow[];
  figures: AidaFigures;
}

export type AidaRunResult = RunResult<AidaOutputs>;
