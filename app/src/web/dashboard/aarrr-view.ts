// What the Growth Engine shows, worked out from the AARRR-RARRA engine result. Pure functions, so
// the numbers on screen can be tested without drawing anything.

import {
  AARRR_ORDER,
  type AarrrStage,
  type FunnelStage,
  RARRA_ORDER,
  RATED_STAGES,
  STAGE_LINES,
} from "../../engines/aarrr-rarra/constants.ts";
import type {
  AarrrFigures,
  AarrrFlag,
  AarrrRow,
  AarrrRunResult,
  RarraSignal,
  TrendMetric,
} from "../../engines/aarrr-rarra/types.ts";
import type { Band } from "../../engines/shared/run-result.ts";
import { percent, whole, withCurrency } from "../format.ts";
import { AARRR_STAGE_TEXT, AARRR_STAGE_TODO } from "../glossary.ts";
import type { Word } from "../shell/ui.tsx";
import { BAND_WORD } from "./aida-view.ts";

export { longDate } from "./rfm-view.ts";
export { BAND_WORD };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// 2026-06-01 reads "Jun 2026". Cohorts are usually monthly, but a weekly one shows its day.
export function periodLabel(iso: string): string {
  const [y, m, d] = iso.split("-");
  const month = MONTHS[Number(m) - 1];
  if (!y || !month) return iso;
  return d === "01" ? `${month} ${y}` : `${Number(d)} ${month} ${y}`;
}

const pct = (v: number | null): string => percent(v, 1);

// "Healthy at 40% or more. Watch from 20%." Churn is the other way round.
export function lineText(stage: AarrrStage): string {
  const l = STAGE_LINES[stage];
  const h = percent(l.healthy, 0);
  const m = percent(l.monitor, 0);
  return l.lowerIsBetter
    ? `Good at ${h} or less. Watch up to ${m}.`
    : `Good at ${h} or more. Watch from ${m}.`;
}

// The five rated stages sit inside the five funnel stages: Churn with Retention, Monetization with
// Revenue. Acquisition is a volume and has no rate.
const RATED_IN: Record<FunnelStage, readonly AarrrStage[]> = {
  acquisition: [],
  activation: ["activation"],
  retention: ["retention", "churn"],
  referral: ["referral"],
  revenue: ["monetization"],
};

export const FUNNEL_LABEL: Record<FunnelStage, string> = {
  acquisition: "Acquisition",
  activation: "Activation",
  retention: "Retention",
  referral: "Referral",
  revenue: "Revenue",
};

export type ViewChoice = "auto" | "aarrr" | "rarra";

// F10: the order of the stage cards and tables. The figures never change with it.
export function orderFor(rarra: RarraSignal, choice: ViewChoice): readonly FunnelStage[] {
  if (choice === "aarrr") return AARRR_ORDER;
  if (choice === "rarra") return RARRA_ORDER;
  return rarra.order;
}

export function ratedOrder(order: readonly FunnelStage[]): AarrrStage[] {
  return order.flatMap((s) => RATED_IN[s]);
}

export interface StageBar {
  stage: AarrrStage;
  label: string;
  // 0 to 100.
  value: number;
  band: Band | null;
}

export function stageBars(f: AarrrFigures): StageBar[] {
  return ratedOrder(f.rarra.order).flatMap((stage) => {
    const s = f.stages[stage];
    return s.rate === null
      ? []
      : [{ stage, label: AARRR_STAGE_TEXT[stage].plain, value: s.rate * 100, band: s.band }];
  });
}

export function stageReading(f: AarrrFigures): string {
  const w = f.weakestStage;
  if (w === null) return "There is not enough information to rate the stages.";
  const s = f.stages[w];
  return `${AARRR_STAGE_TEXT[w].plain} is the weakest, ${pct(s.rate)} across all months, rated ${s.band ? BAND_WORD[s.band] : "n/a"}. ${lineText(w)}`;
}

export function weakestValue(f: AarrrFigures): string {
  return f.weakestStage ? AARRR_STAGE_TEXT[f.weakestStage].plain : "n/a";
}

export function weakestMeaning(f: AarrrFigures): string {
  const w = f.weakestStage;
  if (w === null) return "There is not enough information to say.";
  return `${AARRR_STAGE_TEXT[w].original} is ${pct(f.stages[w].rate)} across all months. ${lineText(w)}`;
}

export interface PointSeries {
  labels: string[];
  values: (number | null)[];
}

// Revenue of every complete month, oldest first.
export function revenueSeries(f: AarrrFigures): PointSeries {
  return {
    labels: f.cohorts.map((c) => periodLabel(c.period)),
    values: f.cohorts.map((c) => c.revenue),
  };
}

export function revenueReading(f: AarrrFigures, currency: string): string {
  const r = f.revenueByPeriod;
  if (r.latestPeriod === null || r.latestRevenue === null) return "There is no revenue to show.";
  const now = `${periodLabel(r.latestPeriod)} brought in ${withCurrency(currency, r.latestRevenue)}`;
  if (r.priorPeriod === null || r.changePct === null) return `${now}.`;
  const dir = r.changePct >= 0 ? "up" : "down";
  return `${now}, ${dir} ${percent(Math.abs(r.changePct), 1)} on ${periodLabel(r.priorPeriod)}.`;
}

export function revenueValue(f: AarrrFigures, currency: string): string {
  return withCurrency(currency, f.revenueByPeriod.latestRevenue);
}

export function revenueMeaning(f: AarrrFigures, currency: string): string {
  const r = f.revenueByPeriod;
  if (r.latestPeriod === null) return "There is no revenue to show.";
  if (r.priorPeriod === null || r.changePct === null)
    return `${periodLabel(r.latestPeriod)}. There is no earlier month to compare.`;
  const dir = r.changePct >= 0 ? "up" : "down";
  return `${periodLabel(r.latestPeriod)}, ${dir} ${percent(Math.abs(r.changePct), 1)} on ${periodLabel(r.priorPeriod)} (${withCurrency(currency, r.priorRevenue)}).`;
}

// Retention of every month whose count is complete, oldest first.
export function retentionSeries(f: AarrrFigures): PointSeries {
  const measured = f.cohorts.filter((c) => c.retentionState === "measured");
  return {
    labels: measured.map((c) => periodLabel(c.period)),
    values: measured.map((c) => (c.retention === null ? null : c.retention * 100)),
  };
}

export function retentionReading(f: AarrrFigures): string {
  const r = f.rarra;
  const line = percent(r.retentionFrom, 0);
  if (r.run === 0) return `The latest month is under the ${line} line.`;
  return `Retention has been ${line} or more for the latest ${r.run === 1 ? "month" : `${r.run} months in a row`}. ${r.met ? "That is enough to switch the focus to keeping customers." : `${r.runNeeded} in a row switches the focus to keeping customers.`}`;
}

export function focusValue(r: RarraSignal): string {
  return r.met ? "Keep customers first" : "Win users first";
}

export function focusMeaning(r: RarraSignal): string {
  const line = percent(r.retentionFrom, 0);
  return r.met
    ? `Retention has been ${line} or more for the latest ${r.run} months in a row (${r.runNeeded} needed).`
    : `Retention has been ${line} or more for the latest ${r.run} of the ${r.runNeeded} months in a row it needs.`;
}

export interface ChannelBar {
  label: string;
  // 0 to 100.
  value: number;
  newUsers: number;
  rows: number;
}

// Channels with a retention figure, best first.
export function channelBars(f: AarrrFigures): ChannelBar[] {
  return f.channels
    .flatMap((c) =>
      c.retention === null
        ? []
        : [{ label: c.channel, value: c.retention * 100, newUsers: c.newUsers, rows: c.rows }],
    )
    .sort((a, b) => b.value - a.value);
}

export function channelReading(f: AarrrFigures): string {
  const bars = channelBars(f);
  if (bars.length === 0) return "No channel has a retention figure yet.";
  const top = bars[0] as ChannelBar;
  const low = bars[bars.length - 1] as ChannelBar;
  if (bars.length === 1) return `${top.label} keeps ${percent(top.value / 100, 0)} of its users.`;
  return `${top.label} keeps the most, ${percent(top.value / 100, 0)} of its started users. ${low.label} keeps the fewest, ${percent(low.value / 100, 0)}.`;
}

export const TREND_LABEL: Record<TrendMetric, string> = {
  activation: "Getting started",
  retention: "Staying",
  monetization: "Paying",
  arpu: "Money per paying user",
};

export interface TrendLine {
  metric: TrendMetric;
  label: string;
  value: string;
  // "Down 5.8 points on the month before."
  meaning: string;
}

// Latest month against the month before, as in the spec: "Activation 49.1%, down 5.8 points".
export function trendLines(f: AarrrFigures, currency: string): TrendLine[] {
  return (Object.keys(TREND_LABEL) as TrendMetric[]).map((metric) => {
    const t = f.trends[metric];
    const money = metric === "arpu";
    const value = money ? withCurrency(currency, t.latest) : pct(t.latest);
    if (t.delta === null || t.direction === null) {
      return { metric, label: TREND_LABEL[metric], value, meaning: "No earlier month to compare." };
    }
    const size = money
      ? withCurrency(currency, Math.abs(t.delta))
      : `${(Math.abs(t.delta) * 100).toFixed(1)} points`;
    return {
      metric,
      label: TREND_LABEL[metric],
      value,
      meaning:
        t.direction === "flat"
          ? "No change on the month before."
          : `${t.direction === "up" ? "Up" : "Down"} ${size} on the month before.`,
    };
  });
}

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
export function actionCards(r: AarrrRunResult): ActionCard[] {
  const f = r.outputs.figures;
  const cards: ActionCard[] = [];
  if (f.rowsReady === 0) return cards;

  const w = f.weakestStage;
  if (w) {
    const s = f.stages[w];
    cards.push({
      key: "weakest",
      word: s.band ? BAND_WORD[s.band] : "Watch",
      title: `Fix ${AARRR_STAGE_TEXT[w].plain.toLowerCase()} first`,
      what: `${AARRR_STAGE_TEXT[w].plain} (${AARRR_STAGE_TEXT[w].original}) is ${pct(s.rate)} across all months. ${lineText(w)} It is the furthest from its good level.`,
      todo: AARRR_STAGE_TODO[w],
      rests: `Rests on ${whole(f.rowsReady)} complete rows of your file.`,
    });
  }

  const rar = f.rarra;
  const rev = f.revenueByPeriod;
  if (rar.met) {
    cards.push({
      key: "focus",
      word: "Good",
      title: "Grow from the customers you already have",
      what: `Retention has been ${percent(rar.retentionFrom, 0)} or more for the latest ${rar.run} months in a row, so keeping customers now pays more than chasing new ones.`,
      todo: "Put the next effort into repeat orders, referrals and win-backs before you raise the ad budget.",
      rests: `Rests on ${rar.run} months of retention at or above ${percent(rar.retentionFrom, 0)}.`,
    });
  } else if (rev.changePct !== null && rev.changePct < 0 && rev.latestPeriod && rev.priorPeriod) {
    cards.push({
      key: "revenue",
      word: rev.changePct <= -0.1 ? "Act" : "Watch",
      title: "Find out why revenue slipped",
      what: `${periodLabel(rev.latestPeriod)} brought in ${percent(Math.abs(rev.changePct), 1)} less than ${periodLabel(rev.priorPeriod)}.`,
      todo: "Check the channel table to see which channel slowed, then ask five customers from it what changed.",
      rests: `Rests on the two latest months, ${periodLabel(rev.priorPeriod)} and ${periodLabel(rev.latestPeriod)}.`,
    });
  }

  // A channel is only a lesson when it has enough months behind it to be more than luck.
  const best = channelBars(f).find((c) => c.rows >= 3);
  const overall = f.stages.retention.rate;
  if (best && overall !== null && best.value / 100 > overall) {
    cards.push({
      key: "channel",
      word: "Good",
      title: `Learn from ${best.label}`,
      what: `${best.label} keeps ${percent(best.value / 100, 0)} of its started users, against ${percent(overall, 0)} across all channels.`,
      todo: "Find what these users have in common and bring more of them in before you try a new channel.",
      rests: `Rests on ${whole(best.newUsers)} new users in ${whole(best.rows)} rows of your file.`,
    });
  }
  return cards.slice(0, 3);
}

export interface StageRow {
  stage: FunnelStage;
  measure: string;
  value: string;
  band: Band | null;
  // Cohort rows whose weakest stage this is, "" for a measure that is not a rated stage.
  weak: string;
  line: string;
}

// The stage table in the chosen order (F10). Revenue and Acquisition carry totals, not rates.
export function stageRows(
  f: AarrrFigures,
  order: readonly FunnelStage[],
  currency: string,
): StageRow[] {
  const rated = (funnel: FunnelStage, stage: AarrrStage): StageRow => ({
    stage: funnel,
    measure: `${AARRR_STAGE_TEXT[stage].plain} (${AARRR_STAGE_TEXT[stage].original})`,
    value: pct(f.stages[stage].rate),
    band: f.stages[stage].band,
    weak: whole(f.stages[stage].weakRows),
    line: lineText(stage),
  });
  const rows: StageRow[] = [];
  for (const funnel of order) {
    if (funnel === "acquisition") {
      rows.push({
        stage: funnel,
        measure: "New users",
        value: whole(f.totalNewUsers),
        band: null,
        weak: "",
        line: "A volume, so it has no rating.",
      });
      continue;
    }
    for (const stage of RATED_IN[funnel]) rows.push(rated(funnel, stage));
    if (funnel === "referral") {
      rows.push({
        stage: funnel,
        measure: "Share of referrals that became users",
        value: pct(f.referralCvr),
        band: null,
        weak: "",
        line: "Shown for information, not rated.",
      });
    }
    if (funnel === "revenue") {
      rows.push({
        stage: funnel,
        measure: "Revenue",
        value: withCurrency(currency, f.totalRevenue),
        band: null,
        weak: "",
        line: "A total, so it has no rating.",
      });
      rows.push({
        stage: funnel,
        measure: "Money per paying user",
        value: withCurrency(currency, f.arpu),
        band: null,
        weak: "",
        line: "Revenue over paying users.",
      });
    }
  }
  return rows;
}

export type StateFilter = "" | AarrrFlag;
export type WeakFilter = "" | AarrrStage;

// "" means every row. A real value is never blank, so none can clash with it.
export function filterRows(
  rows: readonly AarrrRow[],
  state: StateFilter,
  weakest: WeakFilter,
): readonly AarrrRow[] {
  return rows.filter(
    (r) => (state === "" || r.flag === state) && (weakest === "" || r.weakestStage === weakest),
  );
}

// The flagged rows grouped by reason, most common first, for the data check.
export function flagCounts(rows: readonly AarrrRow[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    if (r.flag !== "flagged") continue;
    for (const reason of r.flagReasons) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export { RATED_STAGES };
