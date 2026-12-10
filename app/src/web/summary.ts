// The plain summary at the top of each result. Fixed sentence templates filled with result values.
// No AI and no network. The wording is a draft for the owner to edit (decision D-39).

import { STAGE_LABEL as AARRR_STAGE_LABEL } from "../engines/aarrr-rarra/constants.ts";
import type { AarrrRunResult } from "../engines/aarrr-rarra/types.ts";
import { STAGE_LABEL } from "../engines/aida/constants.ts";
import type { AidaRunResult } from "../engines/aida/types.ts";
import type { ClvNpsRunResult } from "../engines/clv-nps/types.ts";
import type { RaceChannelRow, RaceKpiName, RaceRunResult } from "../engines/race/types.ts";
import type { RfmRunResult } from "../engines/rfm/types.ts";
import type { Band } from "../engines/shared/run-result.ts";
import { percent, ratio, whole, withCurrency } from "./format.ts";
import { RACE_TILE_TEXT } from "./glossary.ts";

export interface PlainSummary {
  headline: string;
  lines: string[];
}

const BAND_RANK: Record<Band, number> = { critical: 0, monitor: 1, healthy: 2 };

function kpiText(kpi: RaceKpiName, value: number | null): string {
  return kpi === "roas" ? ratio(value) : percent(value, 1);
}

// The channel with the most sales, the first one when two are level. The one place this is worked
// out: the summary line, the action card and the dashboard all read it from here.
export function topSalesChannel(channels: readonly RaceChannelRow[]): RaceChannelRow | null {
  return channels.reduce<RaceChannelRow | null>(
    (top, c) => (c.totalRevenue > (top?.totalRevenue ?? 0) ? c : top),
    null,
  );
}

export function raceSummary(result: RaceRunResult): PlainSummary {
  const { summary, dashboard } = result.outputs;
  const measured = dashboard.kpiPanel.filter((k) => k.band !== null);
  const good = measured.filter((k) => k.band === "healthy").length;
  const lines: string[] = [];

  if (measured.length === 0) {
    return {
      headline: "There was not enough information to rate your marketing.",
      lines: ["Check that your file has reach, clicks and sales, then try again."],
    };
  }

  // Weakest measure: the first one with the lowest band, in panel order.
  const weakest = measured.reduce((a, b) =>
    BAND_RANK[b.band as Band] < BAND_RANK[a.band as Band] ? b : a,
  );
  if (weakest.band === "healthy") {
    lines.push("Every measure is in the good range.");
  } else {
    const text = RACE_TILE_TEXT[weakest.kpi];
    lines.push(
      `Look at this first: ${text.plain.toLowerCase()} is ${kpiText(weakest.kpi, weakest.value)}. ${text.good}`,
    );
  }

  if (summary.totalAdSpend > 0 && summary.roas !== null) {
    lines.push(
      `You spent ${withCurrency(result.currency, summary.totalAdSpend)} on ads and made ${withCurrency(result.currency, summary.totalRevenue)} in sales, which is ${ratio(summary.roas)} for each 1 spent.`,
    );
  } else if (summary.totalRevenue > 0) {
    lines.push(`You made ${withCurrency(result.currency, summary.totalRevenue)} in sales.`);
  }

  const best = topSalesChannel(dashboard.channels);
  if (best) {
    lines.push(
      `${best.channel} brought in the most sales, ${withCurrency(result.currency, best.totalRevenue)}.`,
    );
  }

  return {
    headline: `${good} of your ${measured.length} marketing measures are in the good range.`,
    lines,
  };
}

export function rfmSummary(result: RfmRunResult): PlainSummary {
  const { summary, dashboard } = result.outputs;
  const lines: string[] = [];
  const customers = summary.totalReady;

  if (customers === 0) {
    return {
      headline: "There were no customers to score.",
      lines: ["Check that your file has customer IDs, purchase dates and amounts, then try again."],
    };
  }

  const best = summary.segmentCounts.champion;
  const concentration = dashboard.revenueConcentration;
  const churn = dashboard.kpis.find((k) => k.kpi === "highChurnCustomers")?.value ?? 0;

  if (concentration.totalRevenue > 0) {
    lines.push(
      `Your best customers bring in ${percent(concentration.championRevenuePct, 1)} of your sales.`,
    );
    lines.push(
      `${percent(concentration.atRiskPlusLostPct, 1)} of your sales (${withCurrency(result.currency, concentration.atRiskPlusLostRevenue)}) comes from customers who are slipping away or already lost.`,
    );
  }
  lines.push(
    churn > 0
      ? churn === 1
        ? "1 customer may leave soon. They have not bought for a long time and rarely buy."
        : `${whole(churn)} customers may leave soon. They have not bought for a long time and rarely buy.`
      : "No customer looks likely to leave soon.",
  );

  return {
    headline: `${whole(customers)} ${customers === 1 ? "customer was" : "customers were"} counted and ${whole(best)} of them ${best === 1 ? "is a best customer" : "are your best customers"}.`,
    lines,
  };
}

// The CLV-NPS summary: how many customers were counted, what one is worth, what winning one costs
// and whether they would recommend you. A sentence is left out when its number does not exist.
export function clvSummary(result: ClvNpsRunResult): PlainSummary {
  const { overall } = result.outputs;
  const money = (v: number | null) => withCurrency(result.currency, v);
  if (overall.customers === 0) {
    return {
      headline: "There were no customers to work with.",
      lines: [
        "Check that your file has the average order, orders a year, years as a customer and margin, then try again.",
      ],
    };
  }
  const lines: string[] = [];
  if (overall.clvCac !== null && overall.payback !== null) {
    lines.push(
      `For each 1 you spend winning a customer, about ${overall.clvCac.toFixed(2)} comes back in profit over their lifetime, and it takes ${overall.payback.toFixed(1)} months to pay back.`,
    );
  } else {
    lines.push(
      "Your file has no cost of winning customers, so the return on winning them could not be worked out.",
    );
  }
  if (overall.nps !== null) {
    lines.push(
      `Your loyalty score is ${overall.nps.toFixed(1)} out of 100, from ${whole(overall.responses)} survey answers.`,
    );
  } else {
    lines.push("There are no usable survey answers, so the loyalty score could not be worked out.");
  }
  if (overall.cacRows > 0) {
    lines.push(
      overall.poorReturnCount > 0
        ? `${whole(overall.poorReturnCount)} of ${whole(overall.cacRows)} customers do not pay back what they cost to win. Their lifetime profit is ${money(overall.revenueAtRisk)}.`
        : "Every customer pays back what it cost to win them.",
    );
  }
  return {
    headline: `${whole(overall.customers)} ${overall.customers === 1 ? "customer was" : "customers were"} counted. A typical one is worth ${money(overall.meanMarginClv)} in lifetime profit.`,
    lines,
  };
}

// The AIDA summary: how many answers counted, the overall score, where the funnel leaks most and how
// many acted. A sentence is left out when its number does not exist.
export function aidaSummary(result: AidaRunResult): PlainSummary {
  const { figures } = result.outputs;
  if (figures.responses === 0) {
    return {
      headline: "There were no complete survey answers to work with.",
      lines: [
        "Check that every row has the eight scores from 1 to 5 and the Action Taken answer, then try again.",
      ],
    };
  }
  const lines: string[] = [];
  const b = figures.bottleneck;
  if (b?.kind === "single") {
    const mean = figures.stageMeans[b.stage];
    lines.push(
      `${STAGE_LABEL[b.stage]} is the weakest step, at ${mean === null ? "n/a" : mean.toFixed(2)} out of 5. ${percent(figures.weak[b.stage].share, 0)} of people scored it below 3.`,
    );
  } else if (b) {
    lines.push(
      `No single step stands out. ${b.stages.map((s) => STAGE_LABEL[s]).join(", ")} are level, and they are the weakest.`,
    );
  }
  lines.push(
    `${whole(figures.converted.count)} of ${whole(figures.responses)} (${percent(figures.converted.share, 0)}) bought, booked or sent an enquiry. ${whole(figures.noAction.count)} have taken no action yet.`,
  );
  if (figures.flaggedRows > 0) {
    lines.push(
      `${whole(figures.flaggedRows)} ${figures.flaggedRows === 1 ? "answer was" : "answers were"} left out because ${figures.flaggedRows === 1 ? "it was" : "they were"} incomplete or repeated. The Analyst view lists them.`,
    );
  }
  return {
    headline: `${whole(figures.responses)} survey ${figures.responses === 1 ? "answer was" : "answers were"} counted. Your funnel scores ${figures.overallMean === null ? "n/a" : figures.overallMean.toFixed(2)} out of 5 overall.`,
    lines,
  };
}

// The AARRR-RARRA summary: how many cohort rows counted, the health score, the weakest stage, the
// latest month's revenue and the focus. A sentence is left out when its number does not exist.
export function aarrrSummary(result: AarrrRunResult): PlainSummary {
  const f = result.outputs.figures;
  if (f.rowsReady === 0) {
    return {
      headline: "There were no complete rows to work with.",
      lines: [
        "Check that every row has a date, New Users, Activated, Retained, Paying and Revenue, with Activated no more than New Users and Retained no more than Activated, then try again.",
      ],
    };
  }
  const lines: string[] = [];
  const w = f.weakestStage;
  if (w) {
    lines.push(
      `${AARRR_STAGE_LABEL[w]} is the weakest stage, at ${percent(f.stages[w].rate, 1)} across all months.`,
    );
  }
  const r = f.revenueByPeriod;
  if (r.latestRevenue !== null && r.changePct !== null) {
    lines.push(
      `Revenue in the latest month was ${withCurrency(result.currency, r.latestRevenue)}, ${r.changePct >= 0 ? "up" : "down"} ${percent(Math.abs(r.changePct), 1)} on the month before.`,
    );
  }
  lines.push(
    f.rarra.met
      ? `Retention has been 20% or more for the latest ${f.rarra.run} months in a row, so keeping customers comes before winning new ones.`
      : "Retention has not yet been 20% or more for 3 months in a row, so winning and activating new users still comes first.",
  );
  if (f.rowsFlagged > 0) {
    lines.push(
      `${whole(f.rowsFlagged)} ${f.rowsFlagged === 1 ? "row was" : "rows were"} left out because ${f.rowsFlagged === 1 ? "it was" : "they were"} incomplete or impossible. The Analyst view lists them.`,
    );
  }
  if (f.rowsPartial > 0) {
    lines.push(
      `${whole(f.rowsPartial)} ${f.rowsPartial === 1 ? "row is" : "rows are"} too recent for the ${f.retentionWindow} window and ${f.rowsPartial === 1 ? "is" : "are"} left out of the figures.`,
    );
  }
  return {
    headline: `${whole(f.rowsReady)} of ${whole(result.inputRowCount)} rows were counted. Your growth health is ${f.health.score === null ? "n/a" : f.health.score} out of 100.`,
    lines,
  };
}
