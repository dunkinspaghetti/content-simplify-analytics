// Scoring logic of the Founder script: Data Cleaning columns H to M and the RFM Scoring Health Flag
// and Row Health columns (N and O). Each function is one ARRAYFORMULA column.

import type { Band } from "../shared/run-result.ts";
import {
  type CutPoints,
  FM_HIGH_MIN,
  FM_MID_MIN,
  type FmLevel,
  HIGH_CHURN_MAX_R,
  type RfmSegment,
  ROW_HEALTH_POINTS,
  SEGMENT_GRID,
} from "./constants.ts";
import type { ChurnRisk } from "./types.ts";

// H, R Score. Lower days is better. Ties go to the better score (days equal to a cut point).
//   IFS(G<=F14,5, G<=G14,4, G<=H14,3, G<=I14,2, G>I14,1)
export function recencyScore(daysSince: number | null, cuts: CutPoints): number | null {
  if (daysSince === null) return null;
  for (const [index, cut] of cuts.entries()) if (daysSince <= cut) return 5 - index;
  return 1;
}

// I and J, F Score and M Score. Higher is better. Ties go to the better score (value equal to a
// cut point).
//   IFS(D>=F19,5, D>=G19,4, D>=H19,3, D>=I19,2, D<I19,1)
export function highIsBetterScore(value: number | null, cuts: CutPoints): number | null {
  if (value === null) return null;
  for (const [index, cut] of cuts.entries()) if (value >= cut) return 5 - index;
  return 1;
}

// K, RFM Composite. All three scores must be numbers.
//   IF((ISNUMBER(H))*(ISNUMBER(I))*(ISNUMBER(J)),H+I+J,"")
export function composite(r: number | null, f: number | null, m: number | null): number | null {
  if (r === null || f === null || m === null) return null;
  return r + f + m;
}

// L, Segment Label (F1). The sheet read the composite sum. The segment now comes from the R Score
// and FM = F + M, so a lapsed heavy buyer is At Risk and Lost can occur. It needs all three scores.
export function segmentOf(r: number | null, f: number | null, m: number | null): RfmSegment | null {
  if (r === null || f === null || m === null) return null;
  const fm = f + m;
  const level: FmLevel = fm >= FM_HIGH_MIN ? "high" : fm >= FM_MID_MIN ? "mid" : "low";
  return SEGMENT_GRID[r as 1 | 2 | 3 | 4 | 5][level];
}

// M, Churn Risk (F2). High when the R Score is at or below 2. The sheet also needed a composite of
// 5 or less, which a customer with any history never has.
export function churnRisk(r: number | null): ChurnRisk {
  return r !== null && r <= HIGH_CHURN_MAX_R ? "high" : "stable";
}

// RFM Scoring N, Health Flag: all three scores 4 or more is healthy, any score of 2 or less is
// critical, everything else is monitor.
export function healthFlag(r: number, f: number, m: number): Band {
  if (r >= 4 && f >= 4 && m >= 4) return "healthy";
  if (r <= 2 || f <= 2 || m <= 2) return "critical";
  return "monitor";
}

// RFM Scoring O, Row Health 0 to 100. Each score earns its high points at 4 or more, 17 at 3,
// 0 at 2 or less. The sheet rounds the sum to 0 places, and the sum is already whole.
function points(score: number, high: number, mid: number): number {
  if (score >= 4) return high;
  return score === 3 ? mid : 0;
}

export function rowHealth(r: number, f: number, m: number): number {
  const p = ROW_HEALTH_POINTS;
  return (
    points(r, p.recency.high, p.recency.mid) +
    points(f, p.frequency.high, p.frequency.mid) +
    points(m, p.monetary.high, p.monetary.mid)
  );
}
