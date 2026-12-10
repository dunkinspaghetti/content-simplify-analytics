// The rows of the Business health page, built from the visit store. Pure: no screen code.

import { actionCards as aarrrCards } from "../dashboard/aarrr-view.ts";
import { actionCards as aidaCards } from "../dashboard/aida-view.ts";
import { actionCards as clvCards } from "../dashboard/clv-view.ts";
import { actionCards as raceCards } from "../dashboard/race-view.ts";
import { actionCards as rfmCards } from "../dashboard/rfm-view.ts";
import { withCurrency } from "../format.ts";
import type { RunOutcome } from "../run-table.ts";
import {
  aarrrSummary,
  aidaSummary,
  clvSummary,
  type PlainSummary,
  raceSummary,
  rfmSummary,
} from "../summary.ts";
import { atCurrency, shownOutcome, type VisitEntry } from "../visit.ts";
import { TOOLS, type ToolInfo } from "./tools.ts";
import type { Word } from "./ui.tsx";

export interface HealthRun {
  headline: string;
  // The worst band among the tool's action cards, the same cards its dashboard shows. Null when the
  // result has no card.
  word: Word | null;
  // The card behind that band, and the number it rests on.
  title: string | null;
  rests: string | null;
  example: boolean;
}

export interface HealthRow {
  tool: ToolInfo;
  // Null when the tool was not run in this visit.
  run: HealthRun | null;
}

interface Card {
  word: Word;
  title: string;
  rests: string;
}

const RANK: Record<Word, number> = { Act: 0, Watch: 1, Good: 2 };

function read(o: RunOutcome): { summary: PlainSummary; cards: Card[] } {
  switch (o.engine) {
    case "rfm":
      return {
        summary: rfmSummary(o.result),
        cards: rfmCards(o.result).map((c) => ({
          word: c.word,
          // The card's sentence, since a segment name alone does not say what to look at.
          title: c.what,
          rests: `Rests on ${withCurrency(o.result.currency, c.rests)} of past sales.`,
        })),
      };
    case "race":
      return {
        summary: raceSummary(o.result),
        cards: raceCards(o.result).map((c) => ({
          word: c.word,
          // The title alone ("Look again at this channel") does not name the channel.
          title: c.what,
          rests: `Rests on ${o.result.outputs.dashboard.readyRows} rows of your file.`,
        })),
      };
    case "clv-nps":
      return { summary: clvSummary(o.result), cards: clvCards(o.result) };
    case "aida":
      return { summary: aidaSummary(o.result), cards: aidaCards(o.result) };
    case "aarrr-rarra":
      return { summary: aarrrSummary(o.result), cards: aarrrCards(o.result) };
  }
}

// The first card with the worst band wins a tie, so the order the dashboard shows decides.
function runOf(entry: VisitEntry, currency: string): HealthRun {
  const shown = atCurrency(entry, currency);
  const { summary, cards } = read(shownOutcome(shown));
  const { request } = shown;
  const top = cards.reduce<Card | null>(
    (a, c) => (!a || RANK[c.word] < RANK[a.word] ? c : a),
    null,
  );
  return {
    headline: summary.headline,
    word: top?.word ?? null,
    title: top?.title ?? null,
    rests: top?.rests ?? null,
    example: request?.example === true,
  };
}

// One row per tool, in TOOLS order.
export function healthRows(visit: ReadonlyMap<string, VisitEntry>, currency: string): HealthRow[] {
  return TOOLS.map((tool) => {
    const entry = visit.get(tool.id);
    return { tool, run: entry ? runOf(entry, currency) : null };
  });
}

// The line at the top: how many tools ran and how many of those have an Act band.
export function healthTotals(rows: readonly HealthRow[]) {
  const ran = rows.filter((r) => r.run);
  return { ran: ran.length, act: ran.filter((r) => r.run?.word === "Act").length };
}
