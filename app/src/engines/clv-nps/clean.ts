// Data Cleaning logic of the Founder script (buildDataCleaningSheet), columns A to F and L for the
// customers and M to Q for the responses, with the F3 and F10 rules of docs/specs/clv-nps.md.

import { parseDateCell } from "../shared/dates.ts";
import { parseNumberCell, type RawCell, trimCell } from "../shared/numbers.ts";
import type { RunWarning } from "../shared/run-result.ts";
import type { ClvSegment } from "./constants.ts";
import type { ClvCustomerInputRow, ClvResponseInputRow } from "./types.ts";

// Sheet TRIM: leading and trailing spaces go, runs of spaces become one.
export function cleanText(cell: RawCell): string {
  return trimCell(cell)
    .replace(/[\t\r\n]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

// F8: a Customer ID matches ignoring case and spaces.
export function idKey(id: string): string {
  return id.toLowerCase().replace(/\s+/g, "");
}

export type SegmentRead =
  | { kind: "blank" }
  | { kind: "segment"; segment: ClvSegment }
  | { kind: "unknown" };

const LABELS: Record<string, ClvSegment> = {
  high: "high",
  "high value": "high",
  mid: "mid",
  medium: "mid",
  "mid value": "mid",
  "medium value": "mid",
  low: "low",
  "low value": "low",
};

// F10: the label is read loosely, case ignored.
export function readSegment(cell: RawCell): SegmentRead {
  const text = cleanText(cell).toLowerCase();
  if (text === "") return { kind: "blank" };
  const segment = LABELS[text];
  return segment ? { kind: "segment", segment } : { kind: "unknown" };
}

// One number cell. The sheet's VALUE() reads text numbers, so " 49 " is 49. A blank is its own
// outcome because the sheet treats a blank as missing, not as 0.
type NumberRead = { value: number } | { problem: "missing" | "not a number" };

function readNumber(cell: RawCell): NumberRead {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return { problem: "missing" };
  if (parsed.kind === "invalid") return { problem: "not a number" };
  return { value: parsed.value };
}

export interface CleanedCustomer {
  sourceRow: number;
  customerId: string;
  segmentRead: SegmentRead;
  aov: number | null;
  frequency: number | null;
  lifespan: number | null;
  margin: number | null;
  cac: number | null;
  // Reasons the numbers fail, empty when AOV, frequency, lifespan and margin are valid.
  reasons: string[];
}

function hasAnyData(row: object): boolean {
  return Object.values(row).some((cell) => trimCell(cell as RawCell) !== "");
}

function above0(cell: RawCell, name: string, reasons: string[]): number | null {
  const read = readNumber(cell);
  if ("problem" in read) {
    reasons.push(`${name} is ${read.problem}`);
    return null;
  }
  if (read.value <= 0) {
    reasons.push(`${name} is not above 0`);
    return null;
  }
  return read.value;
}

// An empty row is skipped without a word. Any other row is kept, flagged when a number is bad.
export function cleanCustomer(
  row: ClvCustomerInputRow,
  sourceRow: number,
  warn: (w: RunWarning) => void,
): CleanedCustomer | null {
  if (!hasAnyData(row)) return null;
  const reasons: string[] = [];
  const aov = above0(row.aov, "AOV", reasons);
  const frequency = above0(row.frequency, "Purchase Frequency", reasons);
  const lifespan = above0(row.lifespan, "Customer Lifespan", reasons);
  let margin: number | null = null;
  const marginRead = readNumber(row.margin);
  if ("problem" in marginRead) reasons.push(`Gross Margin is ${marginRead.problem}`);
  else if (marginRead.value < 0 || marginRead.value > 100) {
    reasons.push("Gross Margin is not from 0 to 100");
  } else margin = marginRead.value;

  // CAC is optional. A blank or 0 leaves payback and the ratio blank; a bad one is ignored with a note.
  let cac: number | null = null;
  const cacRead = readNumber(row.cac);
  if ("value" in cacRead) {
    if (cacRead.value >= 0) cac = cacRead.value;
    else warn({ row: sourceRow, message: "CAC is below 0, so it was left blank." });
  } else if (cacRead.problem === "not a number") {
    warn({ row: sourceRow, message: "CAC is not a number, so it was left blank." });
  }
  return {
    sourceRow,
    customerId: cleanText(row.customerId),
    segmentRead: readSegment(row.segment),
    aov,
    frequency,
    lifespan,
    margin,
    cac,
    reasons,
  };
}

export interface CleanedResponse {
  sourceRow: number;
  // Days since 1970-01-01, null when the date is missing or not a date.
  dateDay: number | null;
  ambiguousDate: boolean;
  segmentRead: SegmentRead;
  score: number | null;
  scoreReason: string | null;
  customerId: string;
  verbatim: string;
}

export function cleanResponse(
  row: ClvResponseInputRow,
  sourceRow: number,
  warn: (w: RunWarning) => void,
): CleanedResponse | null {
  if (!hasAnyData(row)) return null;
  const date = parseDateCell(row.responseDate);
  if (date.kind === "invalid") {
    warn({
      row: sourceRow,
      message: "Response Date is not a date, so it is left out of the trend.",
    });
  }
  // F3: a whole number from 0 to 10.
  let score: number | null = null;
  let scoreReason: string | null = null;
  const read = readNumber(row.score);
  if ("problem" in read) scoreReason = `Score is ${read.problem}`;
  else if (!Number.isInteger(read.value) || read.value < 0 || read.value > 10) {
    scoreReason = "Score is not a whole number from 0 to 10";
  } else score = read.value;
  return {
    sourceRow,
    dateDay: date.kind === "date" ? date.day : null,
    ambiguousDate: date.kind === "date" && date.dayFirstGuess,
    segmentRead: readSegment(row.segment),
    score,
    scoreReason,
    customerId: cleanText(row.customerId),
    verbatim: cleanText(row.verbatim),
  };
}
