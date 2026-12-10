// Mockup data: the real RFM engine run on the committed example rows, so every number is real.

import type { RfmSegment, RfmThresholds } from "../../engines/rfm/constants.ts";
import { DEFAULT_THRESHOLDS, runRfm } from "../../engines/rfm/index.ts";
import type { Band } from "../../engines/shared/run-result.ts";
import { EXAMPLE_AS_OF_DATE, exampleTable } from "../examples.ts";
import { rowsFromTable } from "../run-table.ts";

export const TABLE = exampleTable("rfm");
export const HEADER = TABLE[0] ?? [];
const INPUT = rowsFromTable("rfm", TABLE);

export function run(thresholds: RfmThresholds = DEFAULT_THRESHOLDS) {
  return runRfm(INPUT as Parameters<typeof runRfm>[0], {
    asOfDate: EXAMPLE_AS_OF_DATE,
    currency: "USD",
    thresholds,
  });
}

export const AS_OF = EXAMPLE_AS_OF_DATE;

// Plain names an owner uses (design.md, Brand and style). The engine codes stay underneath.
export const GROUP: Record<RfmSegment, string> = {
  champion: "Best customers",
  loyal: "Loyal",
  potential: "Could become loyal",
  recent: "New",
  "at-risk": "Slipping away",
  hibernating: "Gone quiet",
  lost: "Lost",
};

export type Word = "Good" | "Watch" | "Act";
export const WORD: Record<Band, Word> = { healthy: "Good", monitor: "Watch", critical: "Act" };

// A label only: amounts are never converted (plan, Locale).
export const money = (n: number, currency: string) =>
  n.toLocaleString("en-US", { style: "currency", currency, maximumFractionDigits: 0 });
export const pct = (f: number) => (f > 0 && f < 0.005 ? "<1%" : `${Math.round(f * 100)}%`);
export const many = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;
export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
