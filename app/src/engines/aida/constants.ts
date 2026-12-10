// Thresholds and choices for the AIDA engine (docs/specs/aida.md, D-64).
// Source: engines/AIDA Model/02-Code/GSCode/AIDA MODEL Bundle Script Founders Final.md
// (buildRawDataSheet dropdowns, buildDataCleaningSheet, buildCalculationsSheet, buildDashboardSheet).

export const AIDA_ENGINE_VERSION = "2.0.0";

export const STAGES = ["awareness", "interest", "desire", "action"] as const;
export type AidaStage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<AidaStage, string> = {
  awareness: "Awareness",
  interest: "Interest",
  desire: "Desire",
  action: "Action",
};

// F1: the sheet's own weights.
export const STAGE_WEIGHT: Record<AidaStage, number> = {
  awareness: 0.2,
  interest: 0.25,
  desire: 0.3,
  action: 0.25,
};

// F10: Good at 4 or more, Watch at 2.5 or more, else Act. Codes follow the shared Band type:
// healthy is Good, monitor is Watch, critical is Act. The words belong to the UI.
export const BAND_GOOD = 4;
export const BAND_WATCH = 2.5;

// F4: a stage score below 3, the middle of the scale, is weak.
export const WEAK_BELOW = 3;

// F3: another stage less than this above the lowest stage is level with it.
export const LEVEL_GAP = 0.1;

// F11: conversion and mean need this many READY responses in a group.
export const MIN_GROUP = 5;

// F6: a Price Influence answer of 4 or 5 is price-led.
export const PRICE_LED_FROM = 4;

// Likert answers are whole numbers from 1 to 5 (F8).
export const LIKERT_MIN = 1;
export const LIKERT_MAX = 5;

// F7: Pre-Engagement Awareness on a 1 to 5 scale in equal steps. Keys are written the way
// normalisedAnswer() reads a cell: lower case, spaces collapsed, dashes plain.
export const KNOWLEDGE_SCORE: Record<string, number> = {
  "no idea what you sold": 1,
  "vague idea": 1 + 4 / 3,
  "knew product/service category": 1 + 8 / 3,
  "knew specifics": 5,
};

// The sheet's Decision Speed (1 to 5), unchanged.
export const TIMELINE_SCORE: Record<string, number> = {
  "same day": 5,
  "2-3 days": 4,
  "1 week": 3,
  "2-4 weeks": 2,
  "more than a month": 1,
};

// Action Taken answers that count as converted. "No action yet" is its own outcome, anything else
// is Other action (the sheet's rule, kept).
export const CONVERTED_ACTIONS = [
  "made a purchase",
  "booked appointment / consultation",
  "submitted inquiry / quote request",
] as const;
export const NO_ACTION = "no action yet";

// Reasons a row is left out of every figure (F8, F9).
export const REASON_BAD_ANSWER = "Answer is not a whole number from 1 to 5";
export const REASON_MISSING_ANSWER = "Missing answer";
export const REASON_MISSING_ACTION = "Missing Action Taken";
export const REASON_REPEATED_ID = "Repeated Response ID";
