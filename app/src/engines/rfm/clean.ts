// Data Cleaning logic of the Founder script (buildDataCleaningSheet), columns A to G and N.
// Each function is one ARRAYFORMULA column. Null stands for the sheet's empty string.

import { parseDateCell } from "../shared/dates.ts";
import { parseNumberCell, type RawCell, ratio, trimCell } from "../shared/numbers.ts";
import type { RunWarning } from "../shared/run-result.ts";
import type { CleanedFlag, RfmInputRow } from "./types.ts";

// Sheet TRIM: removes leading and trailing spaces and collapses runs of spaces to one.
function sheetTrim(text: string): string {
  return text.replace(/ {2,}/g, " ").replace(/^ +| +$/g, "");
}

// Sheet PROPER: the first letter of every word is upper case, the rest lower case. A word starts
// after any character that is not a letter, so "o'brien" becomes "O'Brien" and "3rd" becomes "3Rd".
function proper(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[^\p{L}])(\p{L})/gu, (_all, lead: string, letter: string) => {
      return `${lead}${letter.toUpperCase()}`;
    });
}

// Surrounding whitespace of any kind goes first, then the sheet's TRIM collapses inner spaces.
export function cleanText(cell: RawCell): string {
  return sheetTrim(trimCell(cell).replace(/[\t\r\n]+/g, " "));
}

// D, Total Purchases, a whole number of 1 or more. VALUE of an empty cell is 0, so a blank is empty.
//   =ARRAYFORMULA(IFERROR(IF((ISNUMBER(VALUE(RawD)))*(VALUE(RawD)>=1),INT(VALUE(RawD)),""),""))
function cleanPurchases(cell: RawCell): number | null {
  const parsed = parseNumberCell(cell);
  if (parsed.kind !== "number" || parsed.value < 1) return null;
  return Math.floor(parsed.value);
}

// E, Total Revenue, 0 or more. VALUE of an empty cell is 0 in Sheets, so a blank revenue is a
// valid 0 (D-31). The golden capture shows this on its empty rows (0.00 and M Score 1).
//   =ARRAYFORMULA(IFERROR(IF((ISNUMBER(VALUE(RawE)))*(VALUE(RawE)>=0),VALUE(RawE),""),""))
function cleanRevenue(cell: RawCell): number | null {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return 0;
  if (parsed.kind !== "number" || parsed.value < 0) return null;
  return parsed.value;
}

export interface RfmCleaned {
  customerId: string;
  customerName: string;
  // Days since 1970-01-01, null when the date is missing or not a date.
  dateDay: number | null;
  totalPurchases: number | null;
  totalRevenue: number | null;
  aov: number | null;
  daysSince: number | null;
  cleanedFlag: CleanedFlag;
  flagReasons: string[];
  // True when a slash date was read day first and could also have been month first.
  ambiguousDate: boolean;
  // True when the date is after the report date (F4). The row is flagged and not scored.
  futureDate: boolean;
}

function hasAnyData(row: RfmInputRow): boolean {
  return Object.values(row).some((cell) => trimCell(cell as RawCell) !== "");
}

// Cleans one input row. Returns null when the row is skipped, which the sheet does for a blank
// Customer ID. A row with data but no ID is reported, an empty row is skipped silently.
export function cleanRow(
  row: RfmInputRow,
  sourceRow: number,
  asOfDay: number,
  warn: (w: RunWarning) => void,
): RfmCleaned | null {
  const notify = (message: string) => warn({ row: sourceRow, message });

  // A: =ARRAYFORMULA(IF(RawA<>"",TRIM(RawA),""))
  const customerId = cleanText(row.customerId);
  if (customerId === "") {
    if (hasAnyData(row)) notify("Customer ID is blank, row skipped.");
    return null;
  }
  // B: =ARRAYFORMULA(IF(RawB<>"",IFERROR(TRIM(PROPER(RawB)),""),""))
  const customerName = sheetTrim(proper(cleanText(row.customerName)));

  const date = parseDateCell(row.lastPurchaseDate);
  const dateDay = date.kind === "date" ? date.day : null;
  const totalPurchases = cleanPurchases(row.totalPurchases);
  const totalRevenue = cleanRevenue(row.totalRevenue);
  // F: =ARRAYFORMULA(IFERROR(IF((ISNUMBER(D))*(D>0),E/D,""),""))
  const aov = ratio(totalRevenue, totalPurchases);
  // G: =ARRAYFORMULA(IFERROR(IF(ISNUMBER(C),TODAY()-C,""),""))
  const daysSince = dateDay === null ? null : asOfDay - dateDay;

  // N: READY needs a valid date, purchases of 1 or more and revenue of 0 or more.
  const reasons: string[] = [];
  if (dateDay === null) {
    reasons.push(
      date.kind === "blank" ? "Last Purchase Date is missing" : "Last Purchase Date is not a date",
    );
  }
  if (totalPurchases === null) reasons.push("Total Purchases is missing or below 1");
  if (totalRevenue === null) reasons.push("Total Revenue is not a number of 0 or more");

  // F4: a purchase dated after the report date is a data error (wrong year, or month and day
  // swapped), so it flags the row instead of scoring R 5.
  const futureDate = daysSince !== null && daysSince < 0;
  if (futureDate) reasons.push("Last Purchase Date is after the report date");

  if (trimCell(row.totalRevenue) === "") {
    notify("Total Revenue is blank, counted as 0 as the sheet does.");
  }
  if (reasons.length > 0) notify(`Row flagged: ${reasons.join(", ")}.`);

  return {
    customerId,
    customerName,
    dateDay,
    totalPurchases,
    totalRevenue,
    aov,
    daysSince,
    cleanedFlag: reasons.length === 0 ? "ready" : "flagged",
    flagReasons: reasons,
    ambiguousDate: date.kind === "date" && date.dayFirstGuess,
    futureDate,
  };
}
