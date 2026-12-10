// Thresholds and choices for the CLV-NPS engine (docs/specs/clv-nps.md, D-63).
// Source: engines/CLV-NPS Model/02-Code/GSCode/CLV-NPS MODEL Bundle Script Final.md
// (buildDataCleaningSheet, buildCalculationsSheet, buildDashboardSheet).

export const CLV_NPS_ENGINE_VERSION = "2.0.0";

export const SEGMENTS = ["high", "mid", "low"] as const;
export type ClvSegment = (typeof SEGMENTS)[number];

export const SEGMENT_LABEL: Record<ClvSegment, string> = {
  high: "High Value",
  mid: "Mid Value",
  low: "Low Value",
};

// Planner: the sheet's priorities by segment.
export const SEGMENT_PRIORITY: Record<ClvSegment, { priority: string; when: string }> = {
  high: { priority: "P1", when: "Immediate" },
  mid: { priority: "P2", when: "This quarter" },
  low: { priority: "P3", when: "Planned" },
};

// CLV:CAC bands: Good at 3 or more, Watch at 1.5 or more, else Act. Payback in months: Good at 12
// or less, Watch at 24 or less, else Act. NPS in points: Good at 50 or more, Watch at 10 or more.
export const RATIO_GOOD = 3;
export const RATIO_WATCH = 1.5;
export const PAYBACK_GOOD = 12;
export const PAYBACK_WATCH = 24;
export const NPS_GOOD = 50;
export const NPS_WATCH = 10;

// Health score points (good, watch) per dimension. The first number is also what the dimension
// adds to the points available.
export const POINTS = {
  ratio: { good: 34, watch: 17 },
  payback: { good: 33, watch: 16 },
  nps: { good: 33, watch: 16 },
} as const;

// F6: share of the revenue at risk that an intervention is assumed to recover, in percent.
export const DEFAULT_RECOVERY_RATE = 60;

// F10: segment from margin CLV thirds when the label column is missing or blank.
export const THIRD_LOW = 1 / 3;
export const THIRD_HIGH = 2 / 3;

// Orders shortcut (spec section 6).
export const YEAR_DAYS = 365;
export const LIFESPAN_CAP_YEARS = 10;
export const DEFAULT_LIFESPAN_YEARS = 3;
export const MIN_BASE_CUSTOMERS = 30;
