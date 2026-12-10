// Date reading shared by the engines (moved out of the RFM engine in wave 05.3, D-30 unchanged).
// Pure: no clock, no locale.

import type { RawCell } from "./numbers.ts";

const MS_PER_DAY = 86_400_000;
// Sheets serial 1 is 1899-12-31 and day 0 is 1899-12-30. The largest date is 9999-12-31.
const SERIAL_ZERO_DAY = Date.UTC(1899, 11, 30) / MS_PER_DAY;
const MAX_SERIAL = 2_958_465;

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

// Whole days since 1970-01-01 for a real calendar date, or null when the date does not exist.
export function dayNumber(year: number, month: number, day: number): number | null {
  if (year < 1900 || year > 9999) return null;
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return ms / MS_PER_DAY;
}

export function dayNumberToIso(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

// Reads the report date the caller supplies. A bad value is a programmer error, the handler checks it.
export function parseAsOfDate(text: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const day = m ? dayNumber(Number(m[1]), Number(m[2]), Number(m[3])) : null;
  if (day === null) throw new Error("asOfDate must be a real date written YYYY-MM-DD.");
  return day;
}

function monthFromName(word: string): number | null {
  const name = word.toLowerCase();
  if (name.length < 3) return null;
  const index = MONTHS.findIndex((full) => full.startsWith(name));
  return index === -1 ? null : index + 1;
}

export type ParsedDate =
  | { kind: "blank" }
  // day counts from 1970-01-01. dayFirstGuess is true when a slash date could also be month first.
  | { kind: "date"; day: number; dayFirstGuess: boolean }
  | { kind: "invalid" };

// C, Last Purchase Date. The sheet keeps a value only when the raw cell is a date, which means
// ISNUMBER(raw) was true. A CSV has no date cells, so text is read the way Sheets reads typed
// dates (D-30): year first (2025-07-03, 2025/07/03), day first with slashes, dots or dashes
// (03/07/2025), and day or month names (3 Jul 2025, Jul 3, 2025). A number cell is a date serial.
//   =ARRAYFORMULA(IFERROR(IF(ISNUMBER(RawC),RawC,""),""))
export function parseDateCell(cell: RawCell): ParsedDate {
  if (cell === null || cell === undefined) return { kind: "blank" };
  if (typeof cell === "number") {
    if (!Number.isFinite(cell) || cell < 1 || cell >= MAX_SERIAL + 1) return { kind: "invalid" };
    return { kind: "date", day: SERIAL_ZERO_DAY + Math.floor(cell), dayFirstGuess: false };
  }
  const text = cell.trim();
  if (text === "") return { kind: "blank" };

  const yearFirst = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ].*)?$/.exec(text);
  if (yearFirst) {
    const day = dayNumber(Number(yearFirst[1]), Number(yearFirst[2]), Number(yearFirst[3]));
    return day === null ? { kind: "invalid" } : { kind: "date", day, dayFirstGuess: false };
  }
  const dayFirst = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
  if (dayFirst) {
    const first = Number(dayFirst[1]);
    const second = Number(dayFirst[2]);
    const day = dayNumber(Number(dayFirst[3]), second, first);
    if (day === null) return { kind: "invalid" };
    return { kind: "date", day, dayFirstGuess: first <= 12 && second <= 12 && first !== second };
  }
  const dayName = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(text);
  if (dayName) {
    const month = monthFromName(dayName[2] ?? "");
    const day = month === null ? null : dayNumber(Number(dayName[3]), month, Number(dayName[1]));
    return day === null ? { kind: "invalid" } : { kind: "date", day, dayFirstGuess: false };
  }
  const nameDay = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(text);
  if (nameDay) {
    const month = monthFromName(nameDay[1] ?? "");
    const day = month === null ? null : dayNumber(Number(nameDay[3]), month, Number(nameDay[2]));
    return day === null ? { kind: "invalid" } : { kind: "date", day, dayFirstGuess: false };
  }
  return { kind: "invalid" };
}

// A month and year alone ("Jan 2025", "January 2025") is the first of that month. Cohort data is
// often typed this way (AARRR-RARRA F1). Null when the text is not that shape.
export function parseMonthYear(text: string): number | null {
  const m = /^([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(text.trim());
  const month = m ? monthFromName(m[1] ?? "") : null;
  return m && month !== null ? dayNumber(Number(m[2]), month, 1) : null;
}
