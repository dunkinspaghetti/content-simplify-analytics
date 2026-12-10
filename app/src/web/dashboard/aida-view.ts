// What the Sales Funnel Leak Finder shows, worked out from the AIDA engine result. Pure functions,
// so the numbers on screen can be tested without drawing anything.

import type { AidaStage } from "../../engines/aida/constants.ts";
import { STAGE_LABEL, STAGES } from "../../engines/aida/constants.ts";
import type {
  AidaFigures,
  AidaOutcome,
  AidaRow,
  AidaRunResult,
  Bottleneck,
} from "../../engines/aida/types.ts";
import type { Band } from "../../engines/shared/run-result.ts";
import { percent, whole } from "../format.ts";
import { AIDA_STAGE_TEXT, AIDA_STAGE_TODO } from "../glossary.ts";
import type { Word } from "../shell/ui.tsx";

export { longDate } from "./rfm-view.ts";

export const BAND_WORD: Record<Band, Word> = { healthy: "Good", monitor: "Watch", critical: "Act" };

export const OUTCOME_WORD: Record<AidaOutcome, string> = {
  converted: "Bought or enquired",
  noAction: "No action yet",
  other: "Other action",
};

// A score on the 1 to 5 scale, two decimals as the spec shows them.
export const score = (v: number | null): string => (v === null ? "n/a" : v.toFixed(2));

export interface StageBar {
  stage: AidaStage;
  label: string;
  value: number;
  band: Band | null;
}

// The four steps in funnel order (the order is the meaning), those with a figure.
export function stageBars(f: AidaFigures): StageBar[] {
  return STAGES.flatMap((stage) => {
    const value = f.stageMeans[stage];
    return value === null
      ? []
      : [{ stage, label: AIDA_STAGE_TEXT[stage].plain, value, band: f.stageBands[stage] }];
  });
}

export function stageReading(f: AidaFigures): string {
  const bars = stageBars(f);
  if (bars.length === 0) return "There is not enough information to score the steps.";
  const low = bars.reduce((a, b) => (b.value < a.value ? b : a));
  const high = bars.reduce((a, b) => (b.value > a.value ? b : a));
  if (low.value === high.value) return `Every step scores ${score(low.value)} out of 5.`;
  return `${high.label} is the strongest step, ${score(high.value)}. ${low.label} is the lowest, ${score(low.value)}. 4 or more is Good.`;
}

export interface ShareBar {
  label: string;
  value: number;
  count: number;
}

// The share of people who scored each step below 3, in funnel order.
export function weakBars(f: AidaFigures): ShareBar[] {
  return STAGES.flatMap((stage) => {
    const w = f.weak[stage];
    return w.share === null
      ? []
      : [{ label: AIDA_STAGE_TEXT[stage].plain, value: w.share * 100, count: w.count }];
  });
}

export function weakReading(f: AidaFigures): string {
  const bars = weakBars(f);
  if (bars.length === 0) return "There is not enough information to compare the steps.";
  const top = bars.reduce((a, b) => (b.value > a.value ? b : a));
  return `${top.label} has the most people scoring it low: ${percent(top.value / 100, 0)}, ${whole(top.count)} people. Below 3 out of 5 counts as low.`;
}

// Channels with enough answers to show a conversion, best first.
export function channelBars(f: AidaFigures): ShareBar[] {
  return f.discoveryChannel
    .flatMap((g) =>
      g.conversion === null ? [] : [{ label: g.label, value: g.conversion * 100, count: g.count }],
    )
    .sort((a, b) => b.value - a.value);
}

export function channelReading(f: AidaFigures): string {
  const bars = channelBars(f);
  const few = f.discoveryChannel.filter((g) => g.tooFew).length;
  const tail =
    few > 0
      ? ` ${few} ${few === 1 ? "channel has" : "channels have"} fewer than 5 answers and ${few === 1 ? "is" : "are"} not shown.`
      : "";
  if (bars.length === 0) return `No channel has 5 answers yet.${tail}`;
  const top = bars[0] as ShareBar;
  const low = bars[bars.length - 1] as ShareBar;
  if (bars.length === 1)
    return `${top.label} turns ${percent(top.value / 100, 0)} into buyers.${tail}`;
  return `${top.label} turns the most people into buyers, ${percent(top.value / 100, 0)}. ${low.label} turns the fewest, ${percent(low.value / 100, 0)}.${tail}`;
}

// The bottleneck as words for the tile.
export function bottleneckValue(b: Bottleneck | null): string {
  if (b === null) return "n/a";
  return b.kind === "single" ? STAGE_LABEL[b.stage] : "No single step";
}

export function bottleneckMeaning(b: Bottleneck | null): string {
  if (b === null) return "There is not enough information to say.";
  if (b.kind === "single") return AIDA_STAGE_TEXT[b.stage].good;
  return `${b.stages.map((s) => STAGE_LABEL[s]).join(", ")} are level and lowest. Start with ${STAGE_LABEL[b.stages[0] as AidaStage]}.`;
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
export function actionCards(r: AidaRunResult): ActionCard[] {
  const f = r.outputs.figures;
  const cards: ActionCard[] = [];
  if (f.responses === 0) return cards;

  const b = f.bottleneck;
  if (b) {
    const stage = b.kind === "single" ? b.stage : (b.stages[0] as AidaStage);
    const mean = f.stageMeans[stage];
    const w = f.weak[stage];
    cards.push({
      key: "weakest",
      word: f.stageBands[stage] ? BAND_WORD[f.stageBands[stage] as Band] : "Watch",
      title: `Strengthen ${AIDA_STAGE_TEXT[stage].plain.toLowerCase()} first`,
      what: `${AIDA_STAGE_TEXT[stage].plain} averages ${score(mean)} out of 5, the lowest step${b.kind === "level" ? " (others are level with it)" : ""}. ${whole(w.count)} of ${whole(f.responses)} people (${percent(w.share, 0)}) scored it below 3.`,
      todo: AIDA_STAGE_TODO[stage],
      rests: `Rests on ${whole(f.responses)} complete survey answers.`,
    });
  }

  if (f.noAction.count > 0 && f.noAction.share !== null) {
    cards.push({
      key: "noAction",
      word: f.noAction.share >= 0.25 ? "Act" : "Watch",
      title: "Ask the ones who have not acted yet",
      what: `${whole(f.noAction.count)} of ${whole(f.responses)} people (${percent(f.noAction.share, 0)}) have taken no action yet.`,
      todo: "Message five of them this week, ask what is stopping them, and offer one clear next step.",
      rests: `Rests on ${whole(f.noAction.count)} people with no action yet.`,
    });
  }

  const best = f.bestConvertingChannel;
  if (best) {
    cards.push({
      key: "channel",
      word: "Good",
      title: `Put more effort into ${best.label}`,
      what: `${best.label} turns ${percent(best.conversion, 0)} of the ${whole(best.count)} people it brought in into buyers or enquiries, the best of your channels.`,
      todo: "Do more of what brings people in this way before you try a new channel.",
      rests: `Rests on ${whole(best.count)} answers from this channel.`,
    });
  } else if (f.priceLed.share !== null && f.priceLed.share >= 0.4) {
    cards.push({
      key: "price",
      word: "Watch",
      title: "Check that price is not doing all the selling",
      what: `${percent(f.priceLed.share, 0)} of people said price mattered a lot to their choice.`,
      todo: "Ask a few buyers what else made them choose you, and say that first in your messages.",
      rests: `Rests on ${whole(f.priceLed.count)} people who said price mattered.`,
    });
  }
  return cards;
}

export type StateFilter = "" | "ready" | "flagged";
export type OutcomeFilter = "" | AidaOutcome;

// "" means every row. A real value is never blank, so none can clash with it.
export function filterRows(
  rows: readonly AidaRow[],
  state: StateFilter,
  outcome: OutcomeFilter,
): readonly AidaRow[] {
  return rows.filter(
    (r) => (state === "" || r.cleanedFlag === state) && (outcome === "" || r.outcome === outcome),
  );
}

// The flagged rows grouped by reason, most common first, for the data check.
export function flagCounts(f: AidaFigures): [string, number][] {
  return Object.entries(f.flaggedByReason).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
