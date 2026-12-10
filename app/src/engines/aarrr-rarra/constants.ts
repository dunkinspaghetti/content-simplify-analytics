// Thresholds and choices for the AARRR-RARRA engine (docs/specs/aarrr-rarra.md, D-65).
// Source: engines/AARRR-RARRA Model/02-Code/GSCode/AARRR-RARRA MODEL Bundle Script Final.md
// (buildDataCleaningSheet lines, buildAARRRCalculationsSheet lights and Health Score, Control Center).

export const AARRR_ENGINE_VERSION = "2.0.0";

// The five rated stages. Acquisition is a volume and Revenue a total, so neither has a band.
export const RATED_STAGES = [
  "activation",
  "retention",
  "referral",
  "monetization",
  "churn",
] as const;
export type AarrrStage = (typeof RATED_STAGES)[number];

export const STAGE_LABEL: Record<AarrrStage, string> = {
  activation: "Activation",
  retention: "Retention",
  referral: "Referral",
  monetization: "Monetization",
  churn: "Churn",
};

export interface StageLine {
  // Healthy at or above this (at or below for churn).
  healthy: number;
  // Monitor at or above this (at or below for churn), else Critical.
  monitor: number;
  lowerIsBetter: boolean;
  // Health Score points for Healthy, and for Monitor. Critical scores 0 (the sheet's table).
  points: number;
  monitorPoints: number;
}

export const STAGE_LINES: Record<AarrrStage, StageLine> = {
  activation: { healthy: 0.4, monitor: 0.2, lowerIsBetter: false, points: 25, monitorPoints: 12 },
  retention: { healthy: 0.25, monitor: 0.1, lowerIsBetter: false, points: 30, monitorPoints: 15 },
  referral: { healthy: 0.15, monitor: 0.05, lowerIsBetter: false, points: 15, monitorPoints: 7 },
  monetization: {
    healthy: 0.05,
    monitor: 0.02,
    lowerIsBetter: false,
    points: 20,
    monitorPoints: 10,
  },
  churn: { healthy: 0.05, monitor: 0.1, lowerIsBetter: true, points: 10, monitorPoints: 5 },
};

// F7: the cohort counts and the headline use these Health Score lines.
export const HEALTH_HEALTHY_FROM = 70;
export const HEALTH_MONITOR_FROM = 40;

// The Retention Window option: how old a cohort must be before its retention count is complete.
export const RETENTION_WINDOW_DAYS = { D7: 7, D14: 14, D30: 30, D60: 60, D90: 90 } as const;
export type RetentionWindow = keyof typeof RETENTION_WINDOW_DAYS;
export const DEFAULT_WINDOW: RetentionWindow = "D30";

// F10: the RARRA signal is a run of this many latest periods with Retention at or above the line.
export const RARRA_RETENTION_FROM = 0.2;
export const RARRA_RUN_NEEDED = 3;

export type FunnelStage = "acquisition" | "activation" | "retention" | "referral" | "revenue";
export const AARRR_ORDER: readonly FunnelStage[] = [
  "acquisition",
  "activation",
  "retention",
  "referral",
  "revenue",
];
export const RARRA_ORDER: readonly FunnelStage[] = [
  "retention",
  "activation",
  "referral",
  "revenue",
  "acquisition",
];

// A channel typed with no value.
export const UNKNOWN_CHANNEL = "Unknown";

export const REASON_NOT_A_DATE = "Cohort Period is not a date";
export const REASON_MISSING_DATE = "Missing Cohort Period";
