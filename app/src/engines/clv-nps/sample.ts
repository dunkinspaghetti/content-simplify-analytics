// Seeded generic sample for the CLV-NPS tool: a customer table and a survey table that share
// Customer IDs. Built relative to the report date, so it never ages. The same seed and date always
// give the same rows. Three kinds of customer so every segment, every NPS category and some poor
// return customers appear. Synthetic: no real names, no real data.

import { prng } from "../rfm/sample.ts";
import { dayNumberToIso, parseAsOfDate } from "../shared/dates.ts";
import type { ClvSegment } from "./constants.ts";
import { SEGMENT_LABEL } from "./constants.ts";
import type { ClvCustomerInputRow, ClvResponseInputRow } from "./types.ts";

export interface ClvNpsSampleOptions {
  // YYYY-MM-DD, the report date the survey dates are counted back from.
  asOfDate: string;
  // Any integer. The default gives the same sample every time.
  seed?: number;
  // Total customers, rounded up to a multiple of 6. Default 60.
  customers?: number;
}

interface Kind {
  segment: ClvSegment;
  aov: readonly [number, number];
  frequency: readonly [number, number];
  lifespan: readonly [number, number];
  margin: readonly [number, number];
  cac: readonly [number, number];
  // Share of answers that are promoters and passives, in percent. The rest are detractors.
  promoters: number;
  passives: number;
}

const KINDS: readonly Kind[] = [
  {
    segment: "high",
    aov: [3000, 6000],
    frequency: [6, 12],
    lifespan: [4, 8],
    margin: [40, 60],
    cac: [2000, 6000],
    promoters: 60,
    passives: 30,
  },
  {
    segment: "mid",
    aov: [1200, 2500],
    frequency: [3, 6],
    lifespan: [2, 5],
    margin: [30, 50],
    cac: [1500, 5000],
    promoters: 40,
    passives: 35,
  },
  {
    segment: "low",
    aov: [400, 1000],
    frequency: [1, 3],
    lifespan: [1, 3],
    margin: [20, 40],
    cac: [100, 700],
    promoters: 20,
    passives: 35,
  },
];

const COMMENTS = {
  promoter: [
    "Great service, I tell my friends.",
    "Fast delivery and good prices.",
    "Always reliable.",
  ],
  passive: [
    "Fine, nothing special.",
    "Good, but delivery could be quicker.",
    "Okay for the price.",
  ],
  detractor: ["Too slow to reply.", "The product was not what I expected.", "Prices went up."],
} as const;

export function generateClvNpsSample(options: ClvNpsSampleOptions): {
  customers: ClvCustomerInputRow[];
  responses: ClvResponseInputRow[];
} {
  const asOfDay = parseAsOfDate(options.asOfDate);
  const next = prng(options.seed ?? 20261124);
  const between = (range: readonly [number, number]) =>
    range[0] + Math.floor(next() * (range[1] - range[0] + 1));
  const perKind = Math.max(1, Math.ceil((options.customers ?? 60) / 6));

  // One kind of customer is twice as common as the next, so the groups are not level.
  const counts = [perKind * 2, perKind * 2, perKind * 2];
  const people: { kind: Kind; row: ClvCustomerInputRow }[] = [];
  KINDS.forEach((kind, k) => {
    for (let i = 0; i < (counts[k] as number); i++) {
      people.push({
        kind,
        row: {
          customerId: "",
          segment: SEGMENT_LABEL[kind.segment],
          aov: between(kind.aov),
          frequency: between(kind.frequency),
          lifespan: between(kind.lifespan),
          margin: between(kind.margin),
          cac: between(kind.cac),
        },
      });
    }
  });
  for (let i = people.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [people[i], people[j]] = [
      people[j] as (typeof people)[number],
      people[i] as (typeof people)[number],
    ];
  }
  people.forEach((p, i) => {
    p.row.customerId = `C${String(i + 1).padStart(4, "0")}`;
  });

  // Four in five customers answered the survey, some twice, on days spread over the last year.
  const responses: ClvResponseInputRow[] = [];
  for (const { kind, row } of people) {
    const answers = next() < 0.2 ? 0 : next() < 0.25 ? 2 : 1;
    for (let a = 0; a < answers; a++) {
      const roll = next() * 100;
      const category =
        roll < kind.promoters
          ? "promoter"
          : roll < kind.promoters + kind.passives
            ? "passive"
            : "detractor";
      const score =
        category === "promoter"
          ? between([9, 10])
          : category === "passive"
            ? between([7, 8])
            : between([0, 6]);
      const list = COMMENTS[category];
      responses.push({
        responseDate: dayNumberToIso(asOfDay - between([3, 360])),
        segment: SEGMENT_LABEL[kind.segment],
        score,
        verbatim: list[between([0, list.length - 1])] as string,
        customerId: row.customerId,
      });
    }
  }
  responses.sort((a, b) => String(a.responseDate).localeCompare(String(b.responseDate)));
  return { customers: people.map((p) => p.row), responses };
}
