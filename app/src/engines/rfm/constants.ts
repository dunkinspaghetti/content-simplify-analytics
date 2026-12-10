// Thresholds and label text for the RFM engine.
// Source: engines/RFM Model/02-Code/GSCode/RFM MODEL Bundle Script Founders Final.md
// (SEGMENT_OPTIONS, buildControlCenterSheet defaults, buildDataCleaningSheet,
// buildRFMScoringSheet, buildSegmentSummarySheet, buildCampaignPlannerSheet).
// Text with an em dash in the sheet export is written here with a comma, as in the script file.

export const RFM_ENGINE_VERSION = "2.0.0";

// The three score ladders. Each list is the cut points for Score 5, 4, 3 and 2 in that order.
// The Control Center has a fifth column (Score 1) that no formula reads, so it is not kept.
export type CutPoints = readonly [number, number, number, number];

export interface RfmThresholds {
  // Days since last purchase. Score 5 when days <= cut, and so on. Above the last cut is Score 1.
  recency: CutPoints;
  // Total purchases. Score 5 when purchases >= cut, and so on. Below the last cut is Score 1.
  frequency: CutPoints;
  // Total revenue, same rule as frequency.
  monetary: CutPoints;
}

// Control Center F14:I14, F19:I19, F24:I24. These are the sheet's defaults. Recency keeps them
// always. Frequency and money use them only with fewer than MIN_ROWS_FOR_DATA_CUTS ready rows (F3).
export const DEFAULT_THRESHOLDS: RfmThresholds = {
  recency: [30, 60, 90, 180],
  frequency: [10, 6, 3, 2],
  monetary: [5000, 2000, 1000, 500],
};

export type RfmSegment =
  | "champion"
  | "loyal"
  | "potential"
  | "recent"
  | "at-risk"
  | "hibernating"
  | "lost";

// SEGMENT_OPTIONS order, which is also the Segment Summary and Campaign Planner row order.
export const SEGMENTS: readonly RfmSegment[] = [
  "champion",
  "loyal",
  "potential",
  "recent",
  "at-risk",
  "hibernating",
  "lost",
];

// F3: with this many ready rows or more, the frequency and money cut points for Score 5, 4, 3 and
// 2 are the 80th, 60th, 40th and 20th percentiles of the ready rows. Below it the sheet defaults
// apply and a warning says so.
export const MIN_ROWS_FOR_DATA_CUTS = 30;
export const DATA_CUT_PERCENTILES = [0.8, 0.6, 0.4, 0.2] as const;

// F1: the segment comes from the R Score and FM (F Score + M Score, 2 to 10), not from the
// composite. FM is high at 8 or more, mid at 5 or more, else low (D-50).
export const FM_HIGH_MIN = 8;
export const FM_MID_MIN = 5;

export type FmLevel = "high" | "mid" | "low";

// One row per R Score. 4 and 5 share a row.
export const SEGMENT_GRID: Record<1 | 2 | 3 | 4 | 5, Record<FmLevel, RfmSegment>> = {
  5: { high: "champion", mid: "potential", low: "recent" },
  4: { high: "champion", mid: "potential", low: "recent" },
  3: { high: "loyal", mid: "potential", low: "hibernating" },
  2: { high: "at-risk", mid: "at-risk", low: "hibernating" },
  1: { high: "at-risk", mid: "hibernating", low: "lost" },
};

// F2: churn proxy. A customer is high risk when the R Score is at or below this, which by default
// means no purchase in more than 90 days. The value scores decide how much the loss matters.
export const HIGH_CHURN_MAX_R = 2;

// Segment Summary, scorecard column G. Display labels carry no emoji (the UI adds them).
export const SEGMENT_LABEL: Record<RfmSegment, string> = {
  champion: "Champion",
  loyal: "Loyal Customer",
  potential: "Potential Loyalist",
  recent: "Recent Customer",
  "at-risk": "At Risk",
  hibernating: "Hibernating",
  lost: "Lost",
};

export const SEGMENT_ACTION: Record<RfmSegment, string> = {
  champion: "Reward with VIP perks & early access. Request referrals.",
  loyal: "Upsell to higher tiers. Enrol in loyalty programme.",
  potential: "Personalised thank-you + second purchase incentive.",
  recent: "Onboarding sequence. Guide toward second purchase.",
  "at-risk": "Win-back campaign with urgency discount. Act now.",
  hibernating: "Low-cost reactivation offer + check-in message.",
  lost: "Deep discount last attempt or graceful sunset.",
};

export type Priority = "high" | "medium" | "low";

export interface PlannerDefault {
  channel: string;
  campaignType: string;
  offer: string;
  priority: Priority;
}

// Campaign Planner plannerRows.
export const PLANNER_DEFAULTS: Record<RfmSegment, PlannerDefault> = {
  champion: {
    channel: "WhatsApp",
    campaignType: "VIP Early Access",
    offer: "Early access + exclusive reward for top customers. Ask for referrals & testimonials.",
    priority: "low",
  },
  loyal: {
    channel: "Email",
    campaignType: "Loyalty Reward",
    offer: "Loyalty points double event + upsell to premium product or service tier.",
    priority: "low",
  },
  potential: {
    channel: "WhatsApp",
    campaignType: "Upsell",
    offer: "Personalised thank-you message + second purchase incentive (10–15% off next order).",
    priority: "medium",
  },
  recent: {
    channel: "SMS",
    campaignType: "Onboarding",
    offer: "Welcome onboarding sequence (3 messages over 2 weeks). Highlight top products.",
    priority: "medium",
  },
  "at-risk": {
    channel: "Email",
    campaignType: "Win-Back",
    offer:
      'Win-back campaign with urgency offer. "We miss you, here is 20% off, expires in 7 days."',
    priority: "high",
  },
  hibernating: {
    channel: "SMS",
    campaignType: "Reactivation",
    offer: "Low-cost reactivation offer + casual check-in message. No pressure tone.",
    priority: "high",
  },
  lost: {
    channel: "Email",
    campaignType: "Sunset",
    offer: "Last-chance deep discount (30%+) or graceful sunset: unsubscribe + thank-you message.",
    priority: "high",
  },
};

// Segment Summary KPI scorecard.
export type RfmKpiId =
  | "totalCustomers"
  | "avgComposite"
  | "totalRevenue"
  | "championRevenueShare"
  | "atRiskRevenueShare"
  | "highChurnCustomers"
  | "avgRecencyScore"
  | "avgFrequencyScore";

// Higher is better: at or above healthy is healthy, at or above monitor is monitor, else critical.
// F6: Avg composite carries no band. It is a sum of three unlike scores with no benchmark.
export const KPI_HIGHER_IS_BETTER = {
  championRevenueShare: { healthy: 0.4, monitor: 0.2 },
  avgRecencyScore: { healthy: 4, monitor: 3 },
  avgFrequencyScore: { healthy: 4, monitor: 3 },
} as const;

// Lower is better: above critical is critical, above monitor is monitor, else healthy.
export const KPI_LOWER_IS_BETTER = {
  atRiskRevenueShare: { critical: 0.2, monitor: 0.1 },
} as const;

// Benchmark text shown next to each KPI.
export const KPI_BENCHMARK: Record<RfmKpiId, string> = {
  totalCustomers: "≥ 30 for reliable segmentation",
  avgComposite: "Shown for reference, no band",
  totalRevenue: "Your total customer base revenue",
  championRevenueShare: "> 40% = Healthy | 20–40% = Monitor | < 20% = Risk",
  atRiskRevenueShare: "< 10% = Healthy | 10–20% = Monitor | > 20% = Critical",
  highChurnCustomers: "Lower = better. > 20% of total = urgent",
  avgRecencyScore: "≥ 4.0 Healthy | 3–4 Monitor | < 3 Critical",
  avgFrequencyScore: "≥ 4.0 Healthy | 3–4 Monitor | < 3 Critical",
};

// Row Health score points, RFM Scoring column O. Frequency and recency give 33 at score 4 or more,
// monetary gives 34, so a row of three top scores totals 100.
export const ROW_HEALTH_POINTS = {
  recency: { high: 33, mid: 17 },
  frequency: { high: 33, mid: 17 },
  monetary: { high: 34, mid: 17 },
} as const;
