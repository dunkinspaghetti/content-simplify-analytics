// Seeded generic sample for the RFM tool (wave 05.1, docs/specs/rfm.md section 7). Built relative
// to the report date, so it never ages. The same seed and date always give the same rows. Seven
// kinds of customer are mixed so that every segment appears once the run sets its cut points from
// the data. Synthetic: no real names, no real data.

import { dayNumberToIso, parseAsOfDate } from "../shared/dates.ts";
import type { RfmInputRow } from "./types.ts";

export interface RfmSampleOptions {
  // YYYY-MM-DD, the report date the days are counted back from.
  asOfDate: string;
  // Any integer. The default gives the same sample every time.
  seed?: number;
  // Total customers. Rounded up to a multiple of the number of kinds below. Default 70.
  customers?: number;
}

interface Kind {
  weight: number;
  days: readonly [number, number];
  purchases: readonly [number, number];
  // Revenue per purchase.
  order: readonly [number, number];
}

// Ranges are chosen so each kind lands in its own segment of the grid (docs/specs/rfm.md F1).
const KINDS: readonly Kind[] = [
  { weight: 10, days: [3, 25], purchases: [18, 30], order: [2500, 4500] }, // Champion
  { weight: 9, days: [65, 85], purchases: [14, 24], order: [2000, 4000] }, // Loyal
  { weight: 12, days: [10, 80], purchases: [6, 10], order: [1200, 2000] }, // Potential Loyalist
  { weight: 10, days: [3, 25], purchases: [1, 2], order: [300, 700] }, // Recent
  { weight: 10, days: [100, 170], purchases: [12, 24], order: [2000, 4000] }, // At Risk
  { weight: 10, days: [200, 400], purchases: [5, 8], order: [1000, 1800] }, // Hibernating
  { weight: 9, days: [250, 500], purchases: [1, 2], order: [200, 600] }, // Lost
];

const FIRST = [
  "Maya",
  "Sanjay",
  "Pema",
  "Anita",
  "Bikash",
  "Gita",
  "Hari",
  "Puja",
  "Rajan",
  "Sita",
  "Suman",
  "Ram",
];
const LAST = [
  "Rai",
  "Shrestha",
  "Sherpa",
  "Gurung",
  "Tamang",
  "Magar",
  "Thapa",
  "Karki",
  "Adhikari",
  "Sharma",
];

// mulberry32, a small seeded generator. No clock, no Math.random.
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateRfmSample(options: RfmSampleOptions): RfmInputRow[] {
  const asOfDay = parseAsOfDate(options.asOfDate);
  const next = prng(options.seed ?? 20261011);
  const between = (range: readonly [number, number]) =>
    range[0] + Math.floor(next() * (range[1] - range[0] + 1));
  const totalWeight = KINDS.reduce((t, k) => t + k.weight, 0);
  const scale = Math.max(1, Math.ceil((options.customers ?? 70) / totalWeight));

  const rows: RfmInputRow[] = [];
  for (const kind of KINDS) {
    for (let i = 0; i < kind.weight * scale; i++) {
      const purchases = between(kind.purchases);
      rows.push({
        customerId: "",
        customerName: `${FIRST[between([0, FIRST.length - 1])]} ${LAST[between([0, LAST.length - 1])]}`,
        lastPurchaseDate: dayNumberToIso(asOfDay - between(kind.days)),
        totalPurchases: purchases,
        totalRevenue: purchases * between(kind.order),
      });
    }
  }
  // Shuffle so the kinds are not in blocks, then number the customers.
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [rows[i], rows[j]] = [rows[j] as RfmInputRow, rows[i] as RfmInputRow];
  }
  return rows.map((r, i) => ({ ...r, customerId: `C${String(i + 1).padStart(4, "0")}` }));
}
