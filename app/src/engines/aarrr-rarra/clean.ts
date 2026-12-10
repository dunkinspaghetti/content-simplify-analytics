// Data Cleaning of the Founder script with the F1 and F2 rules of docs/specs/aarrr-rarra.md: the
// shared date reader, whole counts in funnel order, optional counts, and the too-recent cohort.

import { parseDateCell, parseMonthYear } from "../shared/dates.ts";
import { parseNumberCell, type RawCell, trimCell } from "../shared/numbers.ts";
import { REASON_MISSING_DATE, REASON_NOT_A_DATE, UNKNOWN_CHANNEL } from "./constants.ts";
import type { AarrrInputRow } from "./types.ts";

export function hasAnyData(row: object): boolean {
  return Object.values(row).some((cell) => trimCell(cell as RawCell) !== "");
}

// F11: a channel is read loosely, so "paid social" and "Paid Social" are one group.
export function channelKey(label: string): string {
  return label.toLowerCase();
}

export function cleanChannel(cell: RawCell): string {
  const text = trimCell(cell).replace(/\s+/g, " ");
  return text === "" ? UNKNOWN_CHANNEL : text;
}

type CountRead = { value: number } | { blank: true } | { bad: true };

// A whole number of 0 or more, after trimming. A blank is not a zero.
function readCount(cell: RawCell): CountRead {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return { blank: true };
  if (parsed.kind === "invalid") return { bad: true };
  const v = parsed.value;
  return Number.isInteger(v) && v >= 0 ? { value: v } : { bad: true };
}

function readAmount(cell: RawCell): CountRead {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return { blank: true };
  if (parsed.kind === "invalid") return { bad: true };
  return parsed.value >= 0 ? { value: parsed.value } : { bad: true };
}

export interface CleanedCohort {
  sourceRow: number;
  // Days since 1970-01-01, null when the date is missing or not a date.
  day: number | null;
  slashGuess: boolean;
  channel: string;
  newUsers: number | null;
  activated: number | null;
  retained: number | null;
  referralsSent: number | null;
  referralConversions: number | null;
  paying: number | null;
  revenue: number | null;
  churned: number | null;
  // True when the cohort is younger than the retention window.
  tooRecent: boolean;
  reasons: string[];
  fields: string[];
}

// asOfDay and windowDays decide the too-recent test. Ruling D-69: a cohort younger than the window
// only needs its date, New Users and Activated. Retained, Paying Users and Revenue may be blank
// there (not measured yet, the sheet's own Data Collection guide), but a value that is present is
// checked like any other.
export function cleanRow(
  row: AarrrInputRow,
  sourceRow: number,
  asOfDay: number,
  windowDays: number,
): CleanedCohort {
  const reasons: string[] = [];
  const fields: string[] = [];
  const add = (reason: string, field: string) => {
    if (!reasons.includes(reason)) reasons.push(reason);
    fields.push(field);
  };

  const date = parseDateCell(row.cohortPeriod);
  let day: number | null = null;
  let slashGuess = false;
  if (date.kind === "date") {
    day = date.day;
    slashGuess = date.dayFirstGuess;
  } else if (date.kind === "invalid") {
    // F1: "Jan 2025" is the first of that month.
    day = typeof row.cohortPeriod === "string" ? parseMonthYear(row.cohortPeriod) : null;
    if (day === null) add(REASON_NOT_A_DATE, "Cohort Period");
  } else {
    add(REASON_MISSING_DATE, "Cohort Period");
  }
  const tooRecent = day !== null && asOfDay - day < windowDays;

  const read = (
    cell: RawCell,
    label: string,
    mode: "required" | "optional" | "recentOk",
    amount = false,
  ): number | null => {
    const r = amount ? readAmount(cell) : readCount(cell);
    if ("value" in r) return r.value;
    if ("bad" in r) {
      add(
        amount
          ? `${label} is not a number of 0 or more`
          : `${label} is not a whole number of 0 or more`,
        label,
      );
    } else if (mode === "required" || (mode === "recentOk" && !tooRecent)) {
      add(`Missing ${label}`, label);
    }
    return null;
  };

  const newUsersRead = readCount(row.newUsers);
  let newUsers: number | null = null;
  if ("value" in newUsersRead) {
    if (newUsersRead.value === 0) add("New Users is 0", "New Visitors / Installs");
    else newUsers = newUsersRead.value;
  } else if ("bad" in newUsersRead) {
    add("New Users is not a whole number above 0", "New Visitors / Installs");
  } else {
    add("Missing New Users", "New Visitors / Installs");
  }

  const activated = read(row.activated, "Activated Users", "required");
  const retained = read(row.retained, "Retained Users", "recentOk");
  const referralsSent = read(row.referralsSent, "Referrals Sent", "optional");
  const referralConversions = read(row.referralConversions, "Referral Conversions", "optional");
  const paying = read(row.paying, "Paying Users", "recentOk");
  const revenue = read(row.revenue, "Revenue", "recentOk", true);
  const churned = read(row.churned, "Churned Users", "optional");

  // Funnel order, checked only when both counts are readable.
  if (newUsers !== null && activated !== null && activated > newUsers) {
    add("Activated is more than New Users", "Activated Users");
  }
  if (activated !== null && retained !== null && retained > activated) {
    add("Retained is more than Activated", "Retained Users");
  }
  if (activated !== null && churned !== null && churned > activated) {
    add("Churned is more than Activated", "Churned Users");
  }
  if (
    referralsSent !== null &&
    referralConversions !== null &&
    referralConversions > referralsSent
  ) {
    add("Referral Conversions is more than Referrals Sent", "Referral Conversions");
  }

  return {
    sourceRow,
    day,
    slashGuess,
    channel: cleanChannel(row.channel),
    newUsers,
    activated,
    retained,
    referralsSent,
    referralConversions,
    paying,
    revenue,
    churned,
    tooRecent,
    reasons,
    fields,
  };
}
