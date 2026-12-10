// Seeded generic sample for the AARRR-RARRA tool (wave 06.5): one row per cohort month and channel.
// Built relative to the report date, so it never ages. The same seed and date always give the same
// rows. Twelve monthly cohorts across five channels plus a small events channel: Activation and
// Referral are Healthy, Retention starts low and climbs (so it is the weakest stage and the RARRA
// signal is met by the latest months), Monetization and Churn sit at Monitor. Synthetic: no real
// numbers. Every row is complete and older than the retention window, so a run has no warnings.

import { prng } from "../rfm/sample.ts";
import { dayNumberToIso, parseAsOfDate } from "../shared/dates.ts";
import type { AarrrInputRow } from "./types.ts";

export interface AarrrSampleOptions {
  // YYYY-MM-DD, the report date the cohort months are counted back from.
  asOfDate: string;
  // Any integer. The default gives the same sample every time.
  seed?: number;
  // Number of monthly cohorts. Default 12.
  months?: number;
}

interface Channel {
  name: string;
  users: number;
  activation: number;
  // Multiplies the month's Retention.
  retention: number;
  monetization: number;
  arpu: number;
  // Present every Nth month (1 is every month).
  every: number;
}

const CHANNELS: readonly Channel[] = [
  {
    name: "Search Engine",
    users: 1800,
    activation: 0.5,
    retention: 1.0,
    monetization: 0.05,
    arpu: 2300,
    every: 1,
  },
  {
    name: "Social Media",
    users: 2600,
    activation: 0.4,
    retention: 0.75,
    monetization: 0.03,
    arpu: 1600,
    every: 1,
  },
  {
    name: "Email / Newsletter",
    users: 900,
    activation: 0.62,
    retention: 1.3,
    monetization: 0.07,
    arpu: 2900,
    every: 1,
  },
  {
    name: "Word of Mouth",
    users: 700,
    activation: 0.58,
    retention: 1.2,
    monetization: 0.065,
    arpu: 2600,
    every: 1,
  },
  {
    name: "Paid Ads",
    users: 3000,
    activation: 0.36,
    retention: 0.65,
    monetization: 0.025,
    arpu: 1400,
    every: 1,
  },
  // A small channel that only ran some months, so the channel table has a short row.
  {
    name: "Events",
    users: 260,
    activation: 0.55,
    retention: 1.1,
    monetization: 0.06,
    arpu: 2200,
    every: 4,
  },
];

// First days of the months, oldest first, ending with the month that holds the day 31 days before
// the report date, so every cohort is older than the longest default window (30 days).
function cohortMonths(asOfDay: number, months: number): string[] {
  const last = dayNumberToIso(asOfDay - 31);
  let year = Number(last.slice(0, 4));
  let month = Number(last.slice(5, 7));
  const out: string[] = [];
  for (let i = 0; i < months; i++) {
    out.unshift(`${year}-${String(month).padStart(2, "0")}-01`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return out;
}

export function generateAarrrSample(options: AarrrSampleOptions): AarrrInputRow[] {
  const asOfDay = parseAsOfDate(options.asOfDate);
  const next = prng(options.seed ?? 20261125);
  const months = Math.max(1, options.months ?? 12);
  // A figure within 8 percent either side of the target.
  const wobble = (value: number) => value * (0.92 + next() * 0.16);

  const rows: AarrrInputRow[] = [];
  cohortMonths(asOfDay, months).forEach((period, t) => {
    for (const c of CHANNELS) {
      if (t % c.every !== 0) continue;
      const newUsers = Math.round(wobble(c.users) * (1 + t * 0.02));
      const activated = Math.min(newUsers, Math.round(newUsers * wobble(c.activation)));
      // Retention climbs through the year: low at the start, above the 20% line at the end.
      const retained = Math.min(
        activated,
        Math.round(activated * wobble((0.06 + 0.02 * t) * c.retention)),
      );
      const referralsSent = Math.round(retained * wobble(0.19));
      const referralConversions = Math.min(referralsSent, Math.round(referralsSent * wobble(0.28)));
      const paying = Math.round(newUsers * wobble(c.monetization));
      const churned = Math.min(activated, Math.round(activated * wobble(0.07 - t * 0.001)));
      rows.push({
        cohortPeriod: period,
        channel: c.name,
        newUsers,
        activated,
        retained,
        referralsSent,
        referralConversions,
        paying,
        revenue: Math.round(paying * wobble(c.arpu)),
        churned,
      });
    }
  });
  return rows;
}
