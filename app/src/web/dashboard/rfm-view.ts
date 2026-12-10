// What the RFM dashboard shows, worked out from the engine result. Pure functions, so the numbers on
// screen can be tested without drawing anything.

import type { RfmSegment, RfmThresholds } from "../../engines/rfm/constants.ts";
import type { RfmRow, RfmRunResult } from "../../engines/rfm/types.ts";
import type { Band } from "../../engines/shared/run-result.ts";
import type { Word } from "../shell/ui.tsx";

export const WORD: Record<Band, Word> = { healthy: "Good", monitor: "Watch", critical: "Act" };

export const pct = (f: number | null): string =>
  f === null ? "n/a" : f > 0 && f < 0.005 ? "<1%" : `${Math.round(f * 100)}%`;

export const many = (n: number, word: string): string => `${n} ${n === 1 ? word : `${word}s`}`;

export const longDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

// Up to five parts for the one stacked bar of sales (design.md, Charts).
export const SHARE_PARTS: readonly (readonly [string, readonly RfmSegment[]])[] = [
  ["Best customers", ["champion"]],
  ["Regular customers", ["loyal"]],
  ["Growing", ["potential", "recent"]],
  ["Slipping away", ["at-risk"]],
  ["Gone quiet or lost", ["hibernating", "lost"]],
];

export interface SharePart {
  name: string;
  revenue: number;
  share: number;
}

export function shareParts(result: RfmRunResult): SharePart[] {
  const { segmentRevenue, totalRevenue } = result.outputs.summary;
  return SHARE_PARTS.map(([name, segments]) => {
    const revenue = segments.reduce((sum, s) => sum + segmentRevenue[s], 0);
    return { name, revenue, share: totalRevenue > 0 ? revenue / totalRevenue : 0 };
  });
}

// Groups with customers in them, biggest first, for the ranked bar.
export function groupsByCount(result: RfmRunResult) {
  return result.outputs.dashboard.segments
    .filter((s) => s.customers > 0)
    .sort((a, b) => b.customers - a.customers);
}

export interface ActionCard {
  segment: RfmSegment;
  word: Word;
  what: string;
  todo: string;
  rests: number;
}

// The three groups an owner can act on first: slipping away, could become regulars, best customers.
// A group with nobody in it gets no card. The money it rests on is a number; the caller formats it.
export function actionCards(result: RfmRunResult): ActionCard[] {
  const { segmentCounts, segmentRevenue } = result.outputs.summary;
  const championPct = result.outputs.dashboard.revenueConcentration.championRevenuePct;
  const cards: [RfmSegment, Word, (n: number) => string, string][] = [
    [
      "at-risk",
      "Act",
      (n) => `${many(n, "customer")} who used to buy often ${n === 1 ? "has" : "have"} gone quiet.`,
      "Send a win-back offer this week with a clear end date.",
    ],
    [
      "potential",
      "Watch",
      (n) => `${many(n, "customer")} bought more than once and could become regulars.`,
      "Thank them and give a reason for the next order within 30 days.",
    ],
    [
      "champion",
      "Good",
      (n) => `${many(n, "best customer")} bring in ${pct(championPct)} of sales.`,
      "Keep them close: early access, a personal note, ask for a referral.",
    ],
  ];
  return cards
    .filter(([s]) => segmentCounts[s] > 0)
    .map(([segment, word, what, todo]) => ({
      segment,
      word,
      what: what(segmentCounts[segment]),
      todo,
      rests: segmentRevenue[segment],
    }));
}

// Counts of scored customers for each recency score (1 to 5) against each orders score (1 to 5).
export function heatGrid(rows: readonly RfmRow[]) {
  const grid = new Map<string, number>();
  for (const x of rows) {
    if (x.rScore && x.fScore) {
      const key = `${x.rScore},${x.fScore}`;
      grid.set(key, (grid.get(key) ?? 0) + 1);
    }
  }
  return { grid, max: Math.max(1, ...grid.values()) };
}

export type ThresholdKey = keyof RfmThresholds;

// The cut points a person typed must be four numbers that are not negative. Recency counts days, so
// the best score has the smallest number: a cut is never smaller than the one before. Orders and
// spend run the other way: a cut is never larger than the one before. Equal neighbours are fine,
// the engine skips a score then (and its own cut points from the data often have ties). Returns a
// plain sentence, or null when all is well.
export function thresholdsError(draft: RfmThresholds): string | null {
  const names: Record<ThresholdKey, string> = {
    recency: "Days since last order",
    frequency: "Number of orders",
    monetary: "Total spent",
  };
  for (const key of ["recency", "frequency", "monetary"] as const) {
    const cuts = draft[key];
    if (cuts.some((c) => !Number.isFinite(c) || c < 0)) {
      return `${names[key]}: every cut point needs a number that is 0 or more.`;
    }
    const ordered = cuts.every((c, i) => {
      const prev = cuts[i - 1];
      if (prev === undefined) return true;
      return key === "recency" ? c >= prev : c <= prev;
    });
    if (!ordered) {
      return key === "recency"
        ? `${names[key]}: each cut point must not be smaller than the one before, best score first.`
        : `${names[key]}: each cut point must not be larger than the one before, best score first.`;
    }
  }
  return null;
}

// What the typing boxes hold: text, so a half typed number such as "0." is kept as typed.
export type ThresholdDraft = Record<ThresholdKey, string[]>;

const round2 = (n: number) => String(Math.round(n * 100) / 100);

// Where the boxes start: the cut points the engine used for this run, to two decimals.
export function toDraft(cuts: RfmThresholds): ThresholdDraft {
  return {
    recency: cuts.recency.map(round2),
    frequency: cuts.frequency.map(round2),
    monetary: cuts.monetary.map(round2),
  };
}

export function draftFrom(result: RfmRunResult): ThresholdDraft {
  const { recency, frequency, monetary } = result.outputs.cutPoints;
  return toDraft({ recency: recency.cuts, frequency: frequency.cuts, monetary: monetary.cuts });
}

// A blank or unreadable box becomes NaN, which thresholdsError refuses.
export function parseDraft(draft: ThresholdDraft): RfmThresholds {
  const num = (t: string) => (t.trim() === "" ? Number.NaN : Number(t));
  const four = (list: string[]) =>
    [num(list[0] ?? ""), num(list[1] ?? ""), num(list[2] ?? ""), num(list[3] ?? "")] as const;
  return {
    recency: four(draft.recency),
    frequency: four(draft.frequency),
    monetary: four(draft.monetary),
  };
}

export type GroupFilter = RfmSegment | "all" | "left-out";

export function filterRows(rows: readonly RfmRow[], filter: GroupFilter): readonly RfmRow[] {
  if (filter === "all") return rows;
  if (filter === "left-out") return rows.filter((r) => r.segment === null);
  return rows.filter((r) => r.segment === filter);
}
