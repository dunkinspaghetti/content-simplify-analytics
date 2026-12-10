// What the RACE dashboard shows, worked out from the engine result. Pure functions, so the numbers
// on screen can be tested without drawing anything.

import { readyRows } from "../../engines/race/calculate.ts";
import { KPI_THRESHOLDS } from "../../engines/race/constants.ts";
import { distinctChannels, sameChannel } from "../../engines/race/dashboard.ts";
import type {
  RaceChannelRow,
  RaceFunnelStage,
  RaceKpiName,
  RaceRow,
  RaceRunResult,
  RaceStage,
  RaceTargets,
} from "../../engines/race/types.ts";
import type { Band } from "../../engines/shared/run-result.ts";
import { percent, score, whole } from "../format.ts";
import { RACE_STAGE_TEXT, RACE_TILE_TEXT } from "../glossary.ts";
import type { Word } from "../shell/ui.tsx";
import { topSalesChannel } from "../summary.ts";

export { longDate, many, WORD } from "./rfm-view.ts";

// The three steps that have a rate. Reach is a count with no rating, so it has no bar (F6).
export const RATE_STAGES: readonly RaceStage[] = ["act", "convert", "engage"];

export interface StageBar {
  stage: RaceStage;
  // "Get a response, Good": the word is in the label so the state never rests on colour.
  label: string;
  rate: number;
  band: Band | null;
  topChannel: string | null;
}

// The same three words as the tiles and cards (design.md): Good, Watch, Act.
export const BAND_WORD: Record<Band, Word> = { healthy: "Good", monitor: "Watch", critical: "Act" };

export function stageBars(funnel: readonly RaceFunnelStage[]): StageBar[] {
  return funnel
    .filter((s) => RATE_STAGES.includes(s.stage) && s.value !== null)
    .map((s) => ({
      stage: s.stage,
      label: `${RACE_STAGE_TEXT[s.stage].plain}${s.band ? `, ${BAND_WORD[s.band]}` : ""}`,
      rate: s.value as number,
      band: s.band,
      topChannel: s.topChannel?.channel ?? null,
    }));
}

// One true sentence for the bars that are drawn: the strongest and the weakest of them, or the one
// bar there is. Steps with no rate are not drawn, so they are not mentioned.
export function stageReading(bars: readonly StageBar[]): string {
  const [first] = bars;
  if (!first) return "There is not enough information to show the steps.";
  const name = (b: StageBar) => RACE_STAGE_TEXT[b.stage].plain.toLowerCase();
  const rate = (b: StageBar) => percent(b.rate, 1);
  if (bars.length === 1)
    return `Only one step could be worked out: ${name(first)}, ${rate(first)}.`;
  const sorted = [...bars].sort((a, b) => a.rate - b.rate);
  const low = sorted[0] as StageBar;
  const high = sorted[sorted.length - 1] as StageBar;
  if (low.rate === high.rate) return `Every step shown is at ${rate(low)}.`;
  return `The lowest rate is ${name(low)}, ${rate(low)}. The highest is ${name(high)}, ${rate(high)}.`;
}

// Channels with a score, best first. A channel with no usable rows has no score and is left out.
export function channelScores(channels: readonly RaceChannelRow[]) {
  return channels
    .filter((c) => c.avgHealthScore !== null)
    .map((c) => ({ channel: c.channel, score: c.avgHealthScore as number }))
    .sort((a, b) => b.score - a.score);
}

// The sentence under the channel score chart. It talks about scores, never about sales.
export function scoreReading(list: readonly { channel: string; score: number }[]): string {
  const [top] = list;
  const low = list[list.length - 1];
  if (!top || !low) return "A full bar would be 100 out of 100.";
  if (list.length === 1) return `${top.channel} scored ${score(top.score)} out of 100.`;
  if (top.score === low.score) return `Every channel scored ${score(top.score)} out of 100.`;
  return `${top.channel} has the highest score, ${score(top.score)} out of 100.`;
}

// The overall score for each period in date order, for the trend line. Needs two periods or more.
export function trendPoints(result: RaceRunResult) {
  const pts = result.outputs.dashboard.periodTrend
    .filter((p) => p.healthScore !== null)
    .map((p) => ({ period: p.period, score: p.healthScore as number }));
  return pts.length >= 2 ? pts : [];
}

// Shown in place of the trend chart when there is nothing to draw.
export const TREND_NOTE =
  "The score over time needs at least two periods with a score, so there is no line to show for this file.";

export interface ActionCard {
  key: string;
  word: Word;
  title: string;
  what: string;
  todo: string;
}

const KPI_TODO: Record<RaceKpiName, string> = {
  actRate:
    "Change the first thing people see: the picture, the first line or the offer. Test two versions side by side.",
  microCvr:
    "Make the next step easier: a shorter form, one clear button, and a quick reply to every enquiry.",
  macroCvr: "Follow up with interested people within a day and make the offer and the price clear.",
  roas: "Move ad money from the weakest channel to the strongest one, and pause what does not sell.",
  loyaltyRate: "Message past buyers with a reason to buy again within 30 days.",
};

const WORD_OF: Record<Band, Word> = { healthy: "Good", monitor: "Watch", critical: "Act" };
const RANK: Record<Band, number> = { critical: 0, monitor: 1, healthy: 2 };

// Up to three things to do first: the weakest measure, the channel that sells the most, and the
// channel with the lowest score. A card is left out when there is nothing true to say.
export function actionCards(result: RaceRunResult): ActionCard[] {
  const { dashboard } = result.outputs;
  const cards: ActionCard[] = [];

  const rated = dashboard.kpiPanel.filter((k) => k.band !== null);
  const weakest = rated.reduce<(typeof rated)[number] | null>(
    (low, k) => (low === null || RANK[k.band as Band] < RANK[low.band as Band] ? k : low),
    null,
  );
  if (weakest && weakest.band !== "healthy") {
    cards.push({
      key: "weakest",
      word: WORD_OF[weakest.band as Band],
      title: "Fix this step first",
      what: `${RACE_TILE_TEXT[weakest.kpi].plain} is your weakest measure. ${RACE_TILE_TEXT[weakest.kpi].good}`,
      todo: KPI_TODO[weakest.kpi],
    });
  }

  // The summary line says which channel sells the most. The card only says what to do about it.
  const best = topSalesChannel(dashboard.channels);
  if (best) {
    cards.push({
      key: "best",
      word: "Good",
      title: "Keep this channel going",
      what: `Look after ${best.channel} first.`,
      todo: "Keep what works there, and try one small extra test before you add more money.",
    });
  }

  const scored = channelScores(dashboard.channels);
  const high = scored[0];
  const low = scored.length >= 2 ? scored[scored.length - 1] : undefined;
  // No lowest channel when the scores are level: nothing is lower than the rest.
  if (low && high && low.score < high.score && low.channel !== best?.channel) {
    cards.push({
      key: "low",
      word: "Watch",
      title: "Look again at this channel",
      what: `${low.channel} has the lowest marketing score, ${low.score.toFixed(1)} out of 100.`,
      todo: "Check what it costs and what it brings in before you spend more there.",
    });
  }
  return cards;
}

// "" means every channel. A channel name is never blank, so no real channel can clash with it.
export const ALL_CHANNELS = "";
export type ChannelFilter = string;

// Names are matched the way the engine matches them (case ignored), so one choice keeps every row
// of that channel however it was typed.
export function filterRows(rows: readonly RaceRow[], channel: ChannelFilter): readonly RaceRow[] {
  return channel === ALL_CHANNELS ? rows : rows.filter((r) => sameChannel(r.channel, channel));
}

// The channels the engine counts: from the rows it used, blank names left out, one name for each
// channel whatever the case, the first spelling kept.
export function channelNames(rows: readonly RaceRow[]): string[] {
  return distinctChannels(readyRows(rows)).sort((a, b) => a.localeCompare(b));
}

// The targets a person can type. Blank means no target for that measure. The engine reads the
// percent fields as typed percents (5 means 5%), so the boxes take them the same way.
export type TargetKey = keyof RaceTargets;

export interface TargetField {
  key: TargetKey;
  label: string;
  // "money" shows the run's money label. Percent fields run from above 0 to 100.
  unit: "money" | "people" | "%" | "times" | "points";
}

export const TARGET_FIELDS: readonly TargetField[] = [
  { key: "revenue", label: "Sales money", unit: "money" },
  { key: "reach", label: "People reached", unit: "people" },
  { key: "actRatePct", label: "People who responded", unit: "%" },
  { key: "microCvrPct", label: "Responders who showed interest", unit: "%" },
  { key: "macroCvrPct", label: "Interested people who bought", unit: "%" },
  { key: "roas", label: "Sales for each 1 spent", unit: "times" },
  { key: "loyaltyPct", label: "Buyers who came back", unit: "%" },
  { key: "nps", label: "Customer score (NPS)", unit: "points" },
];

// What the typing boxes hold: text, so a half typed number such as "0." is kept as typed.
export type TargetDraft = Record<TargetKey, string>;

export const BLANK_TARGETS: TargetDraft = {
  revenue: "",
  reach: "",
  actRatePct: "",
  microCvrPct: "",
  macroCvrPct: "",
  roas: "",
  loyaltyPct: "",
  nps: "",
};

export function toTargetDraft(targets: RaceTargets | null): TargetDraft {
  const draft = { ...BLANK_TARGETS };
  for (const { key } of TARGET_FIELDS) {
    const v = targets?.[key];
    if (v !== null && v !== undefined) draft[key] = String(Math.round(v * 100) / 100);
  }
  return draft;
}

// Blank boxes are left out. An unreadable box becomes NaN, which targetsError refuses.
export function parseTargetDraft(draft: TargetDraft): RaceTargets {
  const out: RaceTargets = {};
  for (const { key } of TARGET_FIELDS) {
    const text = draft[key].trim();
    if (text !== "") out[key] = Number(text);
  }
  return out;
}

export function hasTargets(targets: RaceTargets): boolean {
  return Object.keys(targets).length > 0;
}

// Each typed target must be a number in the range its measure allows: above 0 for money, people,
// the sales multiple and the percent rates (at most 100), and -100 to 100 for the customer score,
// which the engine reads on the same scale. Zero is refused because a target of 0 is always met.
// Returns a plain sentence, or null when all is well.
export function targetsError(targets: RaceTargets): string | null {
  for (const { key, label, unit } of TARGET_FIELDS) {
    const v = targets[key];
    if (v === undefined || v === null) continue;
    if (!Number.isFinite(v)) return `${label}: type a number, or leave the box empty.`;
    if (key === "nps") {
      if (v < -100 || v > 100) return `${label}: the target must be between -100 and 100.`;
    } else if (v <= 0) {
      return `${label}: the target must be more than 0.`;
    } else if (unit === "%" && v > 100) {
      return `${label}: type the percent as a number up to 100.`;
    }
  }
  return null;
}

// The measures the engine compares on its measure panel (Macro-CVR is on the control rows). The
// targets table adds these after the control rows.
export const PANEL_TARGET_KPIS: readonly RaceKpiName[] = [
  "actRate",
  "microCvr",
  "roas",
  "loyaltyRate",
];

// A control row as text. The engine keeps the Macro-CVR target as a typed percent (25 means 25%)
// and the actual as a fraction (0.25), so the two sides need different formatting.
export function controlValue(
  kpi: "revenue" | "reach" | "macroCvr" | "nps",
  v: number | null,
  side: "target" | "actual",
): string {
  if (v === null) return "n/a";
  if (kpi === "macroCvr") return percent(side === "target" ? v / 100 : v);
  return whole(v);
}

export interface PlanRow {
  channel: string;
  score: number | null;
  word: Word;
  // The measure this channel is furthest below, or null when it has none to judge.
  weakest: RaceKpiName | null;
  todo: string;
}

// One row per channel for step 5: the measure it is furthest below the good line on, and what to
// do about it. Worst score first, so the first row is the first job. A channel at or above every
// good line, or with no rates, is told to keep going.
export function channelPlan(channels: readonly RaceChannelRow[]): PlanRow[] {
  const rows = channels.map((c): PlanRow => {
    const gaps = (Object.keys(KPI_THRESHOLDS) as RaceKpiName[])
      .map((k) => {
        const v = c[k];
        return { k, v, ratio: v === null ? null : v / KPI_THRESHOLDS[k].healthy };
      })
      .filter((g): g is { k: RaceKpiName; v: number; ratio: number } => g.ratio !== null);
    const low = gaps.reduce<(typeof gaps)[number] | null>(
      (m, g) => (m === null || g.ratio < m.ratio ? g : m),
      null,
    );
    const below = low !== null && low.ratio < 1;
    return {
      channel: c.channel,
      score: c.avgHealthScore,
      word: !low
        ? "Watch"
        : low.v >= KPI_THRESHOLDS[low.k].healthy
          ? "Good"
          : low.v >= KPI_THRESHOLDS[low.k].monitor
            ? "Watch"
            : "Act",
      weakest: below ? low.k : null,
      todo: below
        ? KPI_TODO[low.k]
        : "Keep what works there, and try one small extra test before you add more money.",
    };
  });
  return rows.sort((a, b) => (a.score ?? 101) - (b.score ?? 101));
}
