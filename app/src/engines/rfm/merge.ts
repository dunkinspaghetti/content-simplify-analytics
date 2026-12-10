// F5, one row per customer (D-50). Rows are matched on the cleaned Customer ID, ignoring case. An
// exact repeat of the same five cleaned values counts once. Rows that differ merge into one: the
// latest date, the summed purchases and revenue, and the first non-blank name. A row that is
// flagged on its own is not merged and stays flagged.

import { ratio } from "../shared/numbers.ts";
import type { RunWarning } from "../shared/run-result.ts";
import type { RfmCleaned } from "./clean.ts";

export interface CleanedEntry {
  cleaned: RfmCleaned;
  sourceRow: number;
}

function sameValues(a: RfmCleaned, b: RfmCleaned): boolean {
  return (
    a.customerId === b.customerId &&
    a.customerName === b.customerName &&
    a.dateDay === b.dateDay &&
    a.totalPurchases === b.totalPurchases &&
    a.totalRevenue === b.totalRevenue
  );
}

function mergeGroup(group: readonly CleanedEntry[], asOfDay: number): RfmCleaned {
  const first = group[0]?.cleaned as RfmCleaned;
  const days = group.map((e) => e.cleaned.dateDay).filter((d): d is number => d !== null);
  const dateDay = Math.max(...days);
  const totalPurchases = group.reduce((t, e) => t + (e.cleaned.totalPurchases ?? 0), 0);
  const totalRevenue = group.reduce((t, e) => t + (e.cleaned.totalRevenue ?? 0), 0);
  return {
    ...first,
    customerName: group.map((e) => e.cleaned.customerName).find((n) => n !== "") ?? "",
    dateDay,
    totalPurchases,
    totalRevenue,
    aov: ratio(totalRevenue, totalPurchases),
    daysSince: asOfDay - dateDay,
    ambiguousDate: group.some((e) => e.cleaned.ambiguousDate),
  };
}

function rowList(rows: readonly number[]): string {
  return rows.length === 2
    ? `${rows[0]} and ${rows[1]}`
    : `${rows.slice(0, -1).join(", ")} and ${rows.at(-1)}`;
}

// Returns the entries in order of first appearance and how many rows were folded into another.
export function mergeRepeats(
  entries: readonly CleanedEntry[],
  asOfDay: number,
  warn: (w: RunWarning) => void,
): { entries: CleanedEntry[]; mergedRows: number } {
  const groups = new Map<string, CleanedEntry[]>();
  for (const e of entries) {
    if (e.cleaned.cleanedFlag !== "ready") continue;
    const key = e.cleaned.customerId.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  const out: CleanedEntry[] = [];
  let mergedRows = 0;
  const done = new Set<string>();
  for (const e of entries) {
    if (e.cleaned.cleanedFlag !== "ready") {
      out.push(e);
      continue;
    }
    const key = e.cleaned.customerId.toLowerCase();
    if (done.has(key)) continue;
    done.add(key);
    const group = groups.get(key) ?? [e];
    if (group.length === 1) {
      out.push(e);
      continue;
    }
    // Exact repeats count once.
    const distinct: CleanedEntry[] = [];
    for (const g of group) {
      const twin = distinct.find((d) => sameValues(d.cleaned, g.cleaned));
      if (twin) {
        warn({
          row: g.sourceRow,
          message: `Row ${g.sourceRow} repeats row ${twin.sourceRow}, so it counts once.`,
        });
        mergedRows += 1;
      } else {
        distinct.push(g);
      }
    }
    if (distinct.length === 1) {
      out.push(e);
      continue;
    }
    const rows = distinct.map((d) => d.sourceRow);
    warn({
      row: rows[1] ?? null,
      message: `Customer ID ${e.cleaned.customerId} appears in rows ${rowList(rows)} with different values, so they were merged into one customer: the latest date, purchases and revenue added up.`,
    });
    mergedRows += distinct.length - 1;
    out.push({ cleaned: mergeGroup(distinct, asOfDay), sourceRow: e.sourceRow });
  }
  return { entries: out, mergedRows };
}
