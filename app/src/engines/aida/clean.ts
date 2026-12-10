// Data Cleaning logic of the Founder script (buildDataCleaningSheet) with the F7 to F9 rules of
// docs/specs/aida.md: whole 1 to 5 answers only, repeated Response IDs, the Knowledge mapping.

import { dayNumberToIso, parseDateCell } from "../shared/dates.ts";
import { parseNumberCell, type RawCell, trimCell } from "../shared/numbers.ts";
import {
  CONVERTED_ACTIONS,
  KNOWLEDGE_SCORE,
  LIKERT_MAX,
  LIKERT_MIN,
  NO_ACTION,
  REASON_BAD_ANSWER,
  REASON_MISSING_ACTION,
  REASON_MISSING_ANSWER,
  TIMELINE_SCORE,
} from "./constants.ts";
import type { AidaAnswers, AidaInputRow, AidaOutcome } from "./types.ts";

// Sheet TRIM: leading and trailing spaces go, runs of spaces become one.
export function cleanText(cell: RawCell): string {
  return trimCell(cell)
    .replace(/[\t\r\n]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

// For matching an answer: case ignored, dashes plain, spaces collapsed.
export function normalisedAnswer(cell: RawCell): string {
  return cleanText(cell)
    .toLowerCase()
    .replace(/[\u2013\u2014]/g, "-");
}

// F9: a Response ID matches ignoring case and surrounding spaces. Blank never matches.
export function idKey(id: string): string {
  return id.toLowerCase();
}

// F11: a segment value is read loosely, so "social media" and "Social Media" are one group.
export function segmentKey(label: string): string {
  return label.toLowerCase().replace(/[\u2013\u2014]/g, "-");
}

type LikertRead = { value: number } | { problem: "missing" | "bad" };

// F8: after trimming, a whole number from 1 to 5. "3.5", "0", "6", "n/a" are bad, a blank is missing.
export function readLikert(cell: RawCell): LikertRead {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return { problem: "missing" };
  if (parsed.kind === "invalid") return { problem: "bad" };
  const v = parsed.value;
  if (!Number.isInteger(v) || v < LIKERT_MIN || v > LIKERT_MAX) return { problem: "bad" };
  return { value: v };
}

export function readOutcome(cell: RawCell): AidaOutcome | null {
  const text = normalisedAnswer(cell);
  if (text === "") return null;
  if (text === NO_ACTION) return "noAction";
  return (CONVERTED_ACTIONS as readonly string[]).includes(text) ? "converted" : "other";
}

export function readKnowledge(cell: RawCell): number | null {
  return KNOWLEDGE_SCORE[normalisedAnswer(cell)] ?? null;
}

export function readTimeline(cell: RawCell): number | null {
  return TIMELINE_SCORE[normalisedAnswer(cell)] ?? null;
}

export function readYesNo(cell: RawCell): boolean | null {
  const text = normalisedAnswer(cell);
  return text === "yes" ? true : text === "no" ? false : null;
}

function readTimestamp(cell: RawCell): string | null {
  const read = parseDateCell(cell);
  return read.kind === "date" ? dayNumberToIso(read.day) : null;
}

export interface CleanedAida {
  sourceRow: number;
  responseId: string;
  timestamp: string | null;
  ageRange: string;
  customerType: string;
  discoveryChannel: string;
  actionTaken: string;
  answers: AidaAnswers;
  knowledge: number | null;
  outcome: AidaOutcome | null;
  decisionSpeed: number | null;
  wouldRecommend: boolean | null;
  // Reasons from the answers alone. Repeated IDs are added once every row is read.
  reasons: string[];
  fields: string[];
}

export function hasAnyData(row: object): boolean {
  return Object.values(row).some((cell) => trimCell(cell as RawCell) !== "");
}

const LIKERT_FIELDS = [
  ["findability", "Findability"],
  ["contentEngagement", "Content Engagement"],
  ["benefitComm", "Benefit Comm"],
  ["productFit", "Product Fit"],
  ["priceInfluence", "Price Influence"],
  ["emotionalConnection", "Emotional Connection"],
  ["purchaseEase", "Purchase Ease"],
  ["satisfaction", "Overall Satisfaction"],
] as const;

export function cleanRow(row: AidaInputRow, sourceRow: number): CleanedAida {
  const outcome = readOutcome(row.actionTaken);
  const answers = {} as AidaAnswers;
  const reasons: string[] = [];
  const fields: string[] = [];
  const add = (reason: string, field: string) => {
    if (!reasons.includes(reason)) reasons.push(reason);
    fields.push(field);
  };
  for (const [field, label] of LIKERT_FIELDS) {
    const read = readLikert(row[field]);
    answers[field] = "value" in read ? read.value : null;
    if ("value" in read) continue;
    // F5: a person with no action has no purchase to rate, so Purchase Ease is not asked.
    if (field === "purchaseEase" && outcome === "noAction") continue;
    add(read.problem === "bad" ? REASON_BAD_ANSWER : REASON_MISSING_ANSWER, label);
  }
  if (outcome === null) add(REASON_MISSING_ACTION, "Action Taken");
  return {
    sourceRow,
    responseId: cleanText(row.responseId).toUpperCase(),
    timestamp: readTimestamp(row.timestamp),
    ageRange: cleanText(row.ageRange),
    customerType: cleanText(row.customerType),
    discoveryChannel: cleanText(row.discoveryChannel),
    actionTaken: cleanText(row.actionTaken),
    answers,
    knowledge: readKnowledge(row.knowledge),
    outcome,
    decisionSpeed: readTimeline(row.decisionTimeline),
    wouldRecommend: readYesNo(row.wouldRecommend),
    reasons,
    fields,
  };
}
