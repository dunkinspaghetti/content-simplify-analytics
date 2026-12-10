// Seeded generic sample for the AIDA tool (wave 06.4): one row per survey response. Built relative
// to the report date, so it never ages. The same seed and date always give the same rows. Three
// kinds of respondent (keen, curious, unmoved) so every stage, every outcome and every band appears,
// one channel is small enough to show "too few", and awareness is the clearest weak step. Synthetic:
// no real answers. Every row is complete, so a run has no warnings.

import { prng } from "../rfm/sample.ts";
import { dayNumberToIso, parseAsOfDate } from "../shared/dates.ts";
import type { AidaInputRow } from "./types.ts";

export interface AidaSampleOptions {
  // YYYY-MM-DD, the report date the timestamps are counted back from.
  asOfDate: string;
  // Any integer. The default gives the same sample every time.
  seed?: number;
  // Total responses. Default 120.
  responses?: number;
}

type Weighted<T> = readonly (readonly [T, number])[];

interface Kind {
  weight: number;
  // Average answer on the 1 to 5 scale for each question.
  findability: number;
  engagement: number;
  fit: number;
  emotion: number;
  ease: number;
  satisfaction: number;
  // Price Influence: high means a price-led choice.
  price: number;
  knowledge: Weighted<string>;
  action: Weighted<string>;
  timeline: Weighted<string>;
  recommend: number;
  channel: Weighted<string>;
  type: Weighted<string>;
}

const KINDS: readonly Kind[] = [
  {
    weight: 30,
    findability: 3.9,
    engagement: 4.3,
    fit: 4.4,
    emotion: 4.2,
    ease: 4.3,
    satisfaction: 4.4,
    price: 2.2,
    knowledge: [
      ["Knew specifics", 5],
      ["Knew product/service category", 4],
      ["Vague idea", 1],
    ],
    action: [
      ["Made a purchase", 8],
      ["Booked appointment / consultation", 1],
      ["Submitted inquiry / quote request", 1],
    ],
    timeline: [
      ["Same day", 5],
      ["2-3 days", 4],
      ["1 week", 1],
    ],
    recommend: 0.9,
    channel: [
      ["Word of Mouth", 8],
      ["Email / Newsletter", 4],
      ["Search Engine", 3],
      ["Social Media", 2],
      ["Advertisement", 1],
    ],
    type: [
      ["Loyal (4+)", 5],
      ["Returning (2-3x)", 3],
      ["First-time", 1],
    ],
  },
  {
    weight: 40,
    findability: 2.5,
    engagement: 3.3,
    fit: 3.3,
    emotion: 3.1,
    ease: 3.3,
    satisfaction: 3.2,
    price: 3.8,
    knowledge: [
      ["Vague idea", 4],
      ["Knew product/service category", 3],
      ["No idea what you sold", 2],
      ["Knew specifics", 1],
    ],
    action: [
      ["Made a purchase", 4],
      ["Submitted inquiry / quote request", 2],
      ["Downloaded / signed up for free item", 2],
      ["No action yet", 4],
    ],
    timeline: [
      ["1 week", 4],
      ["2-4 weeks", 3],
      ["2-3 days", 2],
      ["More than a month", 1],
    ],
    recommend: 0.55,
    channel: [
      ["Social Media", 7],
      ["Search Engine", 6],
      ["Advertisement", 5],
      ["Word of Mouth", 3],
      ["Email / Newsletter", 2],
      ["Event / Fair", 1],
    ],
    type: [
      ["First-time", 5],
      ["Returning (2-3x)", 4],
      ["Loyal (4+)", 1],
    ],
  },
  {
    weight: 30,
    findability: 1.9,
    engagement: 2.3,
    fit: 2.2,
    emotion: 2.2,
    ease: 2.3,
    satisfaction: 2.3,
    price: 4.1,
    knowledge: [
      ["No idea what you sold", 5],
      ["Vague idea", 4],
      ["Knew product/service category", 1],
    ],
    action: [
      ["No action yet", 7],
      ["Downloaded / signed up for free item", 2],
      ["Other", 1],
      ["Made a purchase", 1],
    ],
    timeline: [
      ["More than a month", 4],
      ["2-4 weeks", 4],
      ["1 week", 2],
    ],
    recommend: 0.15,
    channel: [
      ["Advertisement", 7],
      ["Social Media", 6],
      ["Search Engine", 5],
      ["Word of Mouth", 1],
    ],
    type: [
      ["First-time", 8],
      ["Returning (2-3x)", 2],
    ],
  },
];

const AGES = ["18-24", "25-34", "35-44", "45-54", "55+"] as const;

export function generateAidaSample(options: AidaSampleOptions): AidaInputRow[] {
  const asOfDay = parseAsOfDate(options.asOfDate);
  const next = prng(options.seed ?? 20261125);
  const total = Math.max(1, options.responses ?? 120);

  const pick = <T>(list: Weighted<T>): T => {
    const sum = list.reduce((s, [, w]) => s + w, 0);
    let roll = next() * sum;
    for (const [value, w] of list) {
      roll -= w;
      if (roll < 0) return value;
    }
    return (list[list.length - 1] as readonly [T, number])[0];
  };
  // A whole 1 to 5 answer around an average: three uniform draws give a bell shape.
  const likert = (avg: number) => {
    const spread = (next() + next() + next() - 1.5) * 1.8;
    return Math.min(5, Math.max(1, Math.round(avg + spread)));
  };
  const kinds: Weighted<Kind> = KINDS.map((k) => [k, k.weight] as const);

  const rows: AidaInputRow[] = [];
  for (let i = 0; i < total; i++) {
    const kind = pick(kinds);
    const actionTaken = pick(kind.action);
    const noAction = actionTaken === "No action yet";
    rows.push({
      responseId: `RES-${String(i + 1).padStart(4, "0")}`,
      timestamp: dayNumberToIso(asOfDay - 1 - Math.floor(next() * 90)),
      ageRange: AGES[Math.floor(next() * AGES.length)] as string,
      customerType: pick(kind.type),
      discoveryChannel: pick(kind.channel),
      findability: likert(kind.findability),
      knowledge: pick(kind.knowledge),
      contentEngagement: likert(kind.engagement),
      benefitComm: likert(kind.engagement),
      productFit: likert(kind.fit),
      priceInfluence: likert(kind.price),
      emotionalConnection: likert(kind.emotion),
      actionTaken,
      // Nobody rates the ease of a purchase they did not make (F5).
      purchaseEase: noAction ? "" : likert(kind.ease),
      decisionTimeline: pick(kind.timeline),
      wouldRecommend: next() < kind.recommend ? "Yes" : "No",
      satisfaction: likert(kind.satisfaction),
    });
  }
  return rows;
}
