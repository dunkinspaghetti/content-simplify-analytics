// What the Loyalty and Growth dashboard shows, worked out from the CLV-NPS engine result. Pure
// functions, so the numbers on screen can be tested without drawing anything.

import {
  type ClvSegment,
  DEFAULT_RECOVERY_RATE,
  SEGMENTS,
} from "../../engines/clv-nps/constants.ts";
import type {
  ClvGroupFigures,
  ClvNpsRunResult,
  ClvResponseRow,
  ClvRow,
} from "../../engines/clv-nps/types.ts";
import type { Band } from "../../engines/shared/run-result.ts";
import { percent, whole, withCurrency } from "../format.ts";
import { CLV_SEGMENT_TEXT } from "../glossary.ts";
import type { Word } from "../shell/ui.tsx";

export { longDate, many, WORD } from "./rfm-view.ts";

const name = (s: ClvSegment) => CLV_SEGMENT_TEXT[s].plain;

// NPS runs from -100 to 100, so a plus sign shows it is a score and not a count.
export function points(v: number | null): string {
  if (v === null) return "n/a";
  const text = (Math.round(v * 10) / 10).toFixed(1);
  return v > 0 ? `+${text}` : text;
}

export interface GroupBar {
  segment: ClvSegment;
  label: string;
  value: number;
}

// The groups that have a figure, in the order High, Mid, Low (not sorted by size: the order is the
// meaning).
function bars(result: ClvNpsRunResult, pick: (g: ClvGroupFigures) => number | null): GroupBar[] {
  const { segments } = result.outputs;
  return SEGMENTS.flatMap((s) => {
    const v = pick(segments[s]);
    return v === null || segments[s].customers === 0
      ? []
      : [{ segment: s, label: name(s), value: v }];
  });
}

export const valueBars = (r: ClvNpsRunResult) => bars(r, (g) => g.meanMarginClv);
export const npsBars = (r: ClvNpsRunResult) => bars(r, (g) => g.nps);

export function valueReading(r: ClvNpsRunResult, list: readonly GroupBar[]): string {
  const money = (v: number) => withCurrency(r.currency, v);
  const sorted = [...list].sort((a, b) => b.value - a.value);
  const top = sorted[0];
  const low = sorted[sorted.length - 1];
  if (!top || !low) return "There is not enough information to compare the groups.";
  if (sorted.length === 1) return `${top.label} are worth ${money(top.value)} each.`;
  if (top.value === low.value) return `Every group is worth ${money(top.value)} each.`;
  return `${top.label} are worth the most, ${money(top.value)} each. ${low.label} are worth the least, ${money(low.value)}.`;
}

export function npsReading(list: readonly GroupBar[]): string {
  const sorted = [...list].sort((a, b) => b.value - a.value);
  const top = sorted[0];
  const low = sorted[sorted.length - 1];
  if (!top || !low) return "A score of 50 or more is Good.";
  if (sorted.length === 1) return `${top.label} score ${points(top.value)}.`;
  if (top.value === low.value) return `Every group scores ${points(top.value)}.`;
  return `${top.label} are the most loyal, ${points(top.value)}. ${low.label} are the least, ${points(low.value)}.`;
}

// The loyalty score for each month of survey answers. Needs two months or more.
export function trendPoints(r: ClvNpsRunResult) {
  const pts = r.outputs.trend.map((t) => ({ month: t.month, nps: t.nps, responses: t.responses }));
  return pts.length >= 2 ? pts : [];
}

// Months with fewer answers than this swing hard on one score, so the reading names them.
export const THIN_MONTH = 5;

export function trendReading(pts: ReturnType<typeof trendPoints>): string {
  const thin = pts.filter((p) => p.responses < THIN_MONTH).length;
  const base = `From ${pts[0]?.month} to ${pts[pts.length - 1]?.month}. A score of 50 or more is Good.`;
  return thin === 0
    ? base
    : `${base} ${thin} of ${pts.length} months have fewer than ${THIN_MONTH} answers, so one score moves them a lot.`;
}

export const TREND_NOTE =
  "The loyalty score over time needs survey answers from at least two months, so there is no line to show for this file.";

export const BAND_WORD: Record<Band, Word> = { healthy: "Good", monitor: "Watch", critical: "Act" };
const RANK: Record<Band, number> = { critical: 0, monitor: 1, healthy: 2 };

export interface ActionCard {
  key: string;
  word: Word;
  title: string;
  what: string;
  todo: string;
  // The number the card rests on (design.md: action card).
  rests: string;
}

// Up to three things to do first. A card is left out when there is nothing true to say.
export function actionCards(r: ClvNpsRunResult): ActionCard[] {
  const { overall, segments } = r.outputs;
  const money = (v: number) => withCurrency(r.currency, v);
  const cards: ActionCard[] = [];

  const high = segments.high;
  if (high.customers > 0 && overall.totalMarginClv > 0) {
    const share = high.totalMarginClv / overall.totalMarginClv;
    cards.push({
      key: "best",
      word: high.npsBand ? BAND_WORD[high.npsBand] : "Good",
      title: "Look after your best customers",
      what: `${name("high")} are ${whole(high.customers)} of your ${whole(overall.customers)} customers and bring in ${percent(share, 0)} of the lifetime profit.`,
      todo: "Thank them, ask what they would like more of, and give them first choice on anything new.",
      rests: `Rests on ${money(high.totalMarginClv)} of lifetime profit.`,
    });
  }

  if (overall.poorReturnCount > 0) {
    const share = overall.cacRows > 0 ? overall.poorReturnCount / overall.cacRows : 0;
    cards.push({
      key: "poor",
      word: share >= 0.25 ? "Act" : "Watch",
      title: "Stop paying more than they bring back",
      what: `${whole(overall.poorReturnCount)} customers cost more to win than they bring back. Their lifetime profit is ${money(overall.revenueAtRisk)}, and about ${money(overall.recoverable)} of that could be won back (a guess, set in the Analyst view).`,
      todo: "Spend less on the channels or offers that bring in this kind of customer, or raise what they spend on each order.",
      rests: `Rests on ${money(overall.revenueAtRisk)} of lifetime profit.`,
    });
  }

  const scored = SEGMENTS.filter((s) => segments[s].nps !== null && segments[s].npsBand !== null);
  const weakest = scored.reduce<ClvSegment | null>(
    (low, s) =>
      low === null || RANK[segments[s].npsBand as Band] < RANK[segments[low].npsBand as Band]
        ? s
        : low,
    null,
  );
  if (weakest && segments[weakest].npsBand !== "healthy") {
    const g = segments[weakest];
    cards.push({
      key: "unhappy",
      word: BAND_WORD[g.npsBand as Band],
      title: "Ask the unhappy ones why",
      what: `${name(weakest)} score ${points(g.nps)}, the lowest of your groups. ${whole(g.detractors)} of ${whole(g.responses)} answers were 0 to 6.`,
      todo: "Message five customers who scored 0 to 6 this month, ask what went wrong, and write down what they say.",
      rests: `Rests on ${whole(g.responses)} survey answers.`,
    });
  }
  return cards;
}

// "" means every group. A group is never blank, so no real group can clash with it.
export const ALL_GROUPS = "";
export type GroupFilter = "" | ClvSegment;

export function filterCustomers(rows: readonly ClvRow[], group: GroupFilter): readonly ClvRow[] {
  return group === ALL_GROUPS ? rows : rows.filter((r) => r.segment === group);
}

export function filterResponses(
  rows: readonly ClvResponseRow[],
  group: GroupFilter,
): readonly ClvResponseRow[] {
  return group === ALL_GROUPS ? rows : rows.filter((r) => r.segment === group);
}

// The recovery rate box holds text, so a half typed number such as "5." is kept as typed. Blank
// means the engine's own default. Returns the number, or a plain sentence when it cannot be used.
export function parseRecovery(text: string): number | string {
  const t = text.trim();
  if (t === "") return DEFAULT_RECOVERY_RATE;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > 100)
    return "Type a number from 0 to 100, or leave the box empty.";
  return n;
}

// Rows of the risk matrix: each group with its count of customers in each answer category.
export function matrixRows(r: ClvNpsRunResult) {
  const m = r.outputs.matrix;
  if (!m) return [];
  return SEGMENTS.map((s) => ({
    segment: s,
    label: name(s),
    cells: [m.cells[s].promoter, m.cells[s].passive, m.cells[s].detractor] as const,
  }));
}
