// Plain wording for every name on the result pages. Written for a shop owner who has not heard of
// RACE or RFM. The original name stays as small secondary text. The "good" lines restate the
// thresholds in src/engines/race/constants.ts and src/engines/rfm/constants.ts in words. They do
// not change them. The wording is a draft for the owner to edit (decision D-39).

import type { RaceKpiName, RaceStage } from "../engines/race/types.ts";
import type { RfmKpiId, RfmSegment } from "../engines/rfm/constants.ts";
import type { Band } from "../engines/shared/run-result.ts";

export interface GlossaryEntry {
  // Shown as the main label.
  plain: string;
  // The name used in the original sheets, shown small. Null when there is no older name.
  original: string | null;
  // One sentence on what it counts.
  meaning: string;
  // What good looks like, in words.
  good: string;
}

// A short note for a table column heading. Kept to a few words so it fits under the heading.
export interface ColumnEntry {
  plain: string;
  original: string | null;
  short: string;
}

export type RaceTileId = RaceKpiName | "healthScore" | "revenue";

export const RACE_TILE_TEXT: Record<RaceTileId, GlossaryEntry> = {
  actRate: {
    plain: "People who responded",
    original: "Act rate",
    meaning: "Out of everyone who saw your marketing, how many clicked, liked, replied or visited.",
    good: "3 in 100 or more is Good. 1 to 3 in 100 is Watch. Under 1 in 100 is Act.",
  },
  microCvr: {
    plain: "Responders who showed interest",
    original: "Micro-CVR",
    meaning:
      "Out of the people who responded, how many left their details or asked a question, such as a lead or an enquiry.",
    good: "10 in 100 or more is Good. 3 to 10 in 100 is Watch. Under 3 in 100 is Act.",
  },
  macroCvr: {
    plain: "Interested people who bought",
    original: "Macro-CVR",
    meaning: "Out of the people who showed interest, how many went on to buy.",
    good: "2 in 100 or more is Good. Half of 1 in 100 up to 2 in 100 is Watch. Lower is Act.",
  },
  roas: {
    plain: "Sales for each rupee spent on ads",
    original: "Avg ROAS",
    meaning:
      "How much sales money came back for every 1 spent on advertising. 3.00x means 3 came back for each 1 spent.",
    good: "4 times or more is Good. 2 to 4 times is Watch. Under 2 times is Act.",
  },
  loyaltyRate: {
    plain: "Buyers who came back",
    original: "Loyalty rate",
    meaning: "Out of the people who bought, how many bought again.",
    good: "20 in 100 or more is Good. 10 to 20 in 100 is Watch. Under 10 in 100 is Act.",
  },
  healthScore: {
    plain: "Overall marketing score",
    original: "Health score",
    meaning:
      "One number that adds up the five measures above. Each one scores 20 if Good, 10 if Watch and 0 if Act.",
    good: "100 means all five are good. Higher is better.",
  },
  revenue: {
    plain: "Sales money",
    original: "Revenue",
    meaning:
      "All the sales money in your ready rows, with what you spent on ads and the sales you got for each 1 spent.",
    good: "There is no fixed target. Compare it with your spend and with earlier periods.",
  },
};

export const RACE_STAGE_TEXT: Record<RaceStage, GlossaryEntry> = {
  reach: {
    plain: "Be seen",
    original: "Reach",
    meaning: "How many people saw your marketing.",
    good: "An average of more than 10,000 people per row counts as strong.",
  },
  act: {
    plain: "Get a response",
    original: "Act",
    meaning: "How many of those people clicked, liked, replied or visited.",
    good: "3 in 100 or more is good.",
  },
  convert: {
    plain: "Get a sale",
    original: "Convert",
    meaning: "How many of the interested people bought.",
    good: "2 in 100 or more is good.",
  },
  engage: {
    plain: "Keep the buyer",
    original: "Engage",
    meaning: "How many buyers came back and bought again.",
    good: "20 in 100 or more is good.",
  },
};

export const RACE_STAGE_ORDER: readonly RaceStage[] = ["reach", "act", "convert", "engage"];

export const RFM_TILE_TEXT: Record<RfmKpiId, GlossaryEntry> = {
  totalCustomers: {
    plain: "Customers counted",
    original: "Customers scored",
    meaning: "How many customers in your list had enough information to be scored.",
    good: "30 or more gives a reliable picture.",
  },
  avgComposite: {
    plain: "Average customer score",
    original: "Avg RFM score",
    meaning:
      "Each customer gets 1 to 5 for how recently, how often and how much they buy. This is the average of the three added together, out of 15.",
    good: "For reference only. Look at how recently and how often they buy, which are rated on their own.",
  },
  totalRevenue: {
    plain: "Total sales from these customers",
    original: "Total revenue",
    meaning: "All the money your counted customers have spent.",
    good: "There is no fixed target. Compare it with earlier lists.",
  },
  championRevenueShare: {
    plain: "Sales from your best customers",
    original: "Champion revenue share",
    meaning: "What share of all your sales comes from your best customers.",
    good: "More than 40 in 100 is good. 20 to 40 in 100 is fair. Under 20 in 100 is a risk.",
  },
  atRiskRevenueShare: {
    plain: "Sales from customers slipping away",
    original: "At-risk revenue share",
    meaning: "What share of all your sales comes from customers who are drifting away.",
    good: "Under 10 in 100 is good. 10 to 20 in 100 is fair. Over 20 in 100 is serious.",
  },
  highChurnCustomers: {
    plain: "Customers likely to leave",
    original: "High churn risk",
    meaning: "How many customers have not bought for a long time and rarely buy.",
    good: "Fewer is better. More than 20 in 100 of your customers is urgent.",
  },
  avgRecencyScore: {
    plain: "How recently they bought",
    original: "Avg recency score",
    meaning:
      "The average score, 1 to 5, for how recently customers last bought. 5 means very recently.",
    good: "4 or more is good. 3 to 4 is fair. Under 3 needs work.",
  },
  avgFrequencyScore: {
    plain: "How often they buy",
    original: "Avg frequency score",
    meaning: "The average score, 1 to 5, for how many times customers have bought. 5 means often.",
    good: "4 or more is good. 3 to 4 is fair. Under 3 needs work.",
  },
};

export const RFM_SEGMENT_TEXT: Record<RfmSegment, GlossaryEntry> = {
  champion: {
    plain: "Best customers",
    original: "Champion",
    meaning: "Bought recently, buy often and spend a lot. Their score is 13 or more out of 15.",
    good: "You want these to bring in more than 40 in 100 of your sales.",
  },
  loyal: {
    plain: "Regular customers",
    original: "Loyal Customer",
    meaning: "Buy steadily and are happy to come back. Their score is 10 to 12.",
    good: "A big group here is a healthy base.",
  },
  potential: {
    plain: "Could become regulars",
    original: "Potential Loyalist",
    meaning: "Bought more than once but not yet a habit. Their score is 8 to 9.",
    good: "Worth a nudge to buy again.",
  },
  recent: {
    plain: "Newer customers",
    original: "Recent Customer",
    meaning: "Bought lately but only a little so far. Their score is 6 to 7.",
    good: "Guide them to a second purchase.",
  },
  "at-risk": {
    plain: "Slipping away",
    original: "At Risk",
    meaning: "Used to buy but have gone quiet. Their score is 4 to 5.",
    good: "You want this group small. Reach them soon.",
  },
  hibernating: {
    plain: "Gone quiet",
    original: "Hibernating",
    meaning: "Have not bought for a long time and bought little. Their score is 2 to 3.",
    good: "A cheap reminder is enough. Do not spend much here.",
  },
  lost: {
    plain: "Probably lost",
    original: "Lost",
    meaning: "The weakest scores on all three counts.",
    good: "You want this group small. One last offer, then let them go.",
  },
};

export const STATUS_TEXT: Record<Band, GlossaryEntry> = {
  healthy: {
    plain: "Good",
    original: "Healthy",
    meaning: "This number is in the good range.",
    good: "Keep doing what you are doing.",
  },
  monitor: {
    plain: "Fair",
    original: "Monitor",
    meaning: "This number is in the middle range.",
    good: "Keep an eye on it.",
  },
  critical: {
    plain: "Needs work",
    original: "Critical",
    meaning: "This number is in the weak range.",
    good: "Look at this first.",
  },
};

export type RowStatusId = "ready" | "flagged" | "highChurn" | "stable";

export const ROW_STATUS_TEXT: Record<RowStatusId, GlossaryEntry> = {
  ready: {
    plain: "Used",
    original: "Ready",
    meaning: "The row had what it needs and is counted in the results.",
    good: "You want every row to be used.",
  },
  flagged: {
    plain: "Left out",
    original: "Flagged",
    meaning: "The row had a problem, so it is not counted. The reason is shown with it.",
    good: "Fix the row in your file and run it again.",
  },
  highChurn: {
    plain: "May leave soon",
    original: "High risk",
    meaning: "Has not bought for a long time and rarely buys.",
    good: "Reach out soon.",
  },
  stable: {
    plain: "Fine for now",
    original: "Stable",
    meaning: "No sign of leaving yet.",
    good: "Nothing to do.",
  },
};

export const PRIORITY_TEXT = {
  high: "Do first",
  medium: "Do next",
  low: "Do later",
} as const;

export type RaceColumnId =
  | "row"
  | "period"
  | "channel"
  | "reach"
  | "actRate"
  | "microCvr"
  | "macroCvr"
  | "roas"
  | "loyaltyRate"
  | "health"
  | "rowHealth"
  | "data";

export const RACE_COLUMN_TEXT: Record<RaceColumnId, ColumnEntry> = {
  row: { plain: "Row", original: null, short: "Line number in your file" },
  period: { plain: "Period", original: null, short: "Month or week" },
  channel: { plain: "Channel", original: null, short: "Where you marketed" },
  reach: { plain: "People reached", original: "Reach", short: "People who saw it" },
  actRate: { plain: "Responded", original: "Act rate", short: "Of those who saw it" },
  microCvr: { plain: "Interested", original: "Micro-CVR", short: "Of those who responded" },
  macroCvr: { plain: "Bought", original: "Macro-CVR", short: "Of those interested" },
  roas: { plain: "Sales per 1 spent", original: "ROAS", short: "Sales money per 1 on ads" },
  loyaltyRate: { plain: "Came back", original: "Loyalty", short: "Of those who bought" },
  health: { plain: "Score", original: "Health", short: "Out of 100" },
  rowHealth: { plain: "Rating", original: "Row health", short: "Good, Watch or Act" },
  data: { plain: "Row used?", original: "Data", short: "Used or left out" },
};

export type RfmColumnId =
  | "row"
  | "customer"
  | "lastPurchase"
  | "daysSince"
  | "purchases"
  | "revenue"
  | "r"
  | "f"
  | "m"
  | "score"
  | "segment"
  | "churnRisk"
  | "data";

export const RFM_COLUMN_TEXT: Record<RfmColumnId, ColumnEntry> = {
  row: { plain: "Row", original: null, short: "Line number in your file" },
  customer: { plain: "Customer", original: null, short: "ID and name" },
  lastPurchase: { plain: "Last bought", original: "Last purchase", short: "Date of last purchase" },
  daysSince: { plain: "Days ago", original: "Days since", short: "Days since last purchase" },
  purchases: { plain: "Times bought", original: "Purchases", short: "Number of purchases" },
  revenue: { plain: "Spent", original: "Revenue", short: "Total money spent" },
  r: { plain: "Recent", original: "R", short: "1 to 5, 5 is most recent" },
  f: { plain: "Often", original: "F", short: "1 to 5, 5 is most often" },
  m: { plain: "Money", original: "M", short: "1 to 5, 5 is most spent" },
  score: { plain: "Total score", original: "Score", short: "Three scores added, out of 15" },
  segment: { plain: "Group", original: "Segment", short: "Which kind of customer" },
  churnRisk: { plain: "Leaving?", original: "Churn risk", short: "Likely to leave soon" },
  data: { plain: "Row used?", original: "Data", short: "Used or left out" },
};

export const RACE_HOW_TO_READ =
  "How to read this page: each box is one measure of your marketing. Good, Watch and Act are shown on each box, and the line under it says what good looks like.";

export const RFM_HOW_TO_READ =
  "How to read this page: each box is one fact about your customers. Good, fair and needs work are shown on each box, and the line under it says what good looks like.";

// ---- CLV-NPS (Loyalty and Growth Dashboard, wave 06.2) ----

export type ClvTileId = "value" | "ratio" | "payback" | "nps" | "poorReturn" | "atRisk";

export const CLV_TILE_TEXT: Record<ClvTileId, GlossaryEntry> = {
  value: {
    plain: "Average customer value",
    original: "Margin CLV",
    meaning:
      "The profit a typical customer brings in over the years they stay with you: what they spend, less what it costs you to sell it.",
    good: "Higher is better. There is no fixed good level, it depends on your business.",
  },
  ratio: {
    plain: "Return on winning customers",
    original: "CLV:CAC",
    meaning:
      "For every 1 you spend to win a customer, how much profit comes back over their lifetime. 4.00x means 4 comes back for each 1.",
    good: "3 times or more is Good. 1.5 to 3 times is Watch. Under 1.5 times is Act.",
  },
  payback: {
    plain: "Months to win the money back",
    original: "Payback period",
    meaning:
      "How many months of a customer's profit it takes to pay back what it cost to win them.",
    good: "12 months or less is Good. 12 to 24 months is Watch. Over 24 months is Act.",
  },
  nps: {
    plain: "Would they recommend you?",
    original: "NPS",
    meaning:
      "Of the people who answered, the share who would recommend you, less the share who would not. It runs from -100 to 100.",
    good: "50 or more is Good. 10 to 49 is Watch. Under 10 is Act.",
  },
  poorReturn: {
    plain: "Customers who do not pay back",
    original: "Poor return",
    meaning:
      "Customers whose profit does not cover what it cost to win them: under 1.5 times back, or more than 24 months to pay back.",
    good: "Fewer is better. Only customers with an acquisition cost are counted.",
  },
  atRisk: {
    plain: "Lifetime profit at risk",
    original: "Revenue at risk",
    meaning: "The lifetime profit of the customers who do not pay back what they cost to win.",
    good: "Smaller is better. The part you could win back is a guess that you can change.",
  },
};

export type ClvSegmentId = "high" | "mid" | "low";

export const CLV_SEGMENT_TEXT: Record<ClvSegmentId, GlossaryEntry> = {
  high: {
    plain: "High value customers",
    original: "High Value",
    meaning: "The customers who bring in the most lifetime profit.",
    good: "Look after these first. Losing one costs the most.",
  },
  mid: {
    plain: "Mid value customers",
    original: "Mid Value",
    meaning: "The middle group by lifetime profit.",
    good: "Help them buy a little more or a little more often.",
  },
  low: {
    plain: "Low value customers",
    original: "Low Value",
    meaning: "The customers who bring in the least lifetime profit.",
    good: "Keep the cost of winning and serving them low.",
  },
};

export const NPS_CATEGORY_TEXT = {
  promoter: "Would recommend (9 or 10)",
  passive: "Neutral (7 or 8)",
  detractor: "Would not recommend (0 to 6)",
} as const;

export const CLV_HOW_TO_READ =
  "Customer value is a simple estimate: order value times orders a year times years as a customer, less your cost of goods. It does not discount future years and it does not model people leaving, so read it as a size, not a forecast.";

// ---- AIDA (Sales Funnel Leak Finder, wave 06.4) ----

export type AidaTileId =
  | "overall"
  | "converted"
  | "recommend"
  | "bottleneck"
  | "topChannel"
  | "bestChannel"
  | "priceLed";

export const AIDA_TILE_TEXT: Record<AidaTileId, GlossaryEntry> = {
  overall: {
    plain: "How well your funnel works",
    original: "Overall AIDA score",
    meaning:
      "One score from 1 to 5 for the whole path from noticing you to buying. Each person's four step scores are weighted 20, 25, 30 and 25 in 100.",
    good: "4 or more is Good. 2.5 to 3.99 is Watch. Under 2.5 is Act.",
  },
  converted: {
    plain: "Bought or enquired",
    original: "Conversion",
    meaning:
      "The share of people who bought, booked an appointment or sent an enquiry. A free download or sign-up is not counted.",
    good: "Higher is better. There is no fixed good level, it depends on your business.",
  },
  recommend: {
    plain: "Would buy again or recommend you",
    original: "Would Recommend",
    meaning: "Of the people who said Yes or No, the share who said Yes.",
    good: "Higher is better. Blank answers are not counted.",
  },
  bottleneck: {
    plain: "Where the funnel leaks most",
    original: "Biggest bottleneck",
    meaning:
      "The step with the lowest average score. When another step is within 0.1 of it, they are shown as level.",
    good: "Fix the lowest step first, then look at the next one.",
  },
  topChannel: {
    plain: "Where most people found you",
    original: "Top discovery channel",
    meaning: "The way people first heard of you that most of them chose.",
    good: "Most people is not the same as the best buyers. The chart shows which channel converts.",
  },
  bestChannel: {
    plain: "Best channel for buyers",
    original: "Best converting channel",
    meaning: "Among channels with 5 or more answers, the one with the highest share who acted.",
    good: "Channels with fewer than 5 answers are left out, so a lucky pair cannot win.",
  },
  priceLed: {
    plain: "People led by price",
    original: "Price-led",
    meaning: "The share who said price mattered a lot to their choice (4 or 5 out of 5).",
    good: "A high share means offers carry the sale more than the product does.",
  },
};

export type AidaStageId = "awareness" | "interest" | "desire" | "action";

export const AIDA_STAGE_TEXT: Record<AidaStageId, GlossaryEntry> = {
  awareness: {
    plain: "Awareness",
    original: "Do they know you?",
    meaning:
      "The average of how easy you were to find and how much the person knew about you beforehand.",
    good: "Low means people do not find you or do not know what you offer.",
  },
  interest: {
    plain: "Interest",
    original: "Do they engage?",
    meaning:
      "The average of how much your content held their attention and how clearly it showed the benefit.",
    good: "Low means people notice you but lose interest.",
  },
  desire: {
    plain: "Desire",
    original: "Do they want it?",
    meaning: "The average of how well the offer fits them and how connected they feel to it.",
    good: "Low means they see it but do not want it enough.",
  },
  action: {
    plain: "Action",
    original: "Do they act?",
    meaning:
      "The average of how easy it was to buy and how satisfied they are. For people who have not acted yet, satisfaction alone.",
    good: "Low means buying is hard or the experience disappoints.",
  },
};

// What to do about a weak step, one sentence each (action cards).
export const AIDA_STAGE_TODO: Record<AidaStageId, string> = {
  awareness:
    "Make your name and what you sell easier to find: a clear profile, the words customers use, and one place that explains you in a sentence.",
  interest:
    "Say the benefit sooner. Put the one thing a customer gets in the first line of every post, page and message.",
  desire:
    "Show proof: real customer results, a clear price and what makes you different, so wanting it feels safe.",
  action:
    "Remove steps from buying. Fewer clicks or forms, one clear way to order, and a quick answer to every question.",
};

export const AIDA_HOW_TO_READ =
  "How to read this page: every person in your survey answered eight questions on a scale of 1 to 5. Two answers make each of the four steps, and the steps make one score. Only complete rows count. A step score below 3 is called weak.";

// ---- AARRR-RARRA (Growth Engine, wave 06.5) ----

export type AarrrTileId = "health" | "weakest" | "revenue" | "focus";

export const AARRR_TILE_TEXT: Record<AarrrTileId, GlossaryEntry> = {
  health: {
    plain: "How healthy your growth is",
    original: "Health Score",
    meaning:
      "One score from 0 to 100 over the five stages that have data. Each stage earns points for being Good or Watch, and the total is scaled to 100.",
    good: "70 or more is Good. 40 to 69 is Watch. Under 40 is Act.",
  },
  weakest: {
    plain: "The stage holding growth back",
    original: "Weakest Stage",
    meaning:
      "The stage in the worst rating. When two share a rating, the one furthest from its Good level.",
    good: "Fix this stage first, then look at the next one.",
  },
  revenue: {
    plain: "Money in the latest month",
    original: "Revenue by period",
    meaning:
      "The revenue of the most recent month with complete figures, against the month before it.",
    good: "Up on the month before is better. One month alone is not a trend.",
  },
  focus: {
    plain: "Where to put your effort",
    original: "RARRA signal",
    meaning:
      "Win new users first (AARRR), or keep the ones you have first (RARRA). It switches to keeping them once retention has been 20% or more for 3 months in a row.",
    good: "Keeping a customer usually costs less than winning a new one.",
  },
};

export type AarrrStageId = "activation" | "retention" | "referral" | "monetization" | "churn";

export const AARRR_STAGE_TEXT: Record<AarrrStageId, GlossaryEntry> = {
  activation: {
    plain: "Getting started",
    original: "Activation",
    meaning: "Of the new users, the share who did the first useful thing.",
    good: "Low means people arrive and do not get going.",
  },
  retention: {
    plain: "Staying",
    original: "Retention",
    meaning: "Of the users who got started, the share still active when the window ended.",
    good: "Low means people try you once and drift away.",
  },
  referral: {
    plain: "Spreading the word",
    original: "Referral",
    meaning: "Referrals sent, as a share of the users who stayed.",
    good: "Low means happy users are not telling anyone.",
  },
  monetization: {
    plain: "Paying",
    original: "Monetization",
    meaning: "Of all new users, the share who paid.",
    good: "Low means people use you but do not pay.",
  },
  churn: {
    plain: "Leaving",
    original: "Churn",
    meaning: "Of the users who got started, the share who left. Lower is better.",
    good: "High means you lose people as fast as you win them.",
  },
};

// What to do about a weak stage, one sentence each (action cards).
export const AARRR_STAGE_TODO: Record<AarrrStageId, string> = {
  activation:
    "Cut the steps between arriving and the first useful thing. Show the first step on the first screen and message anyone who stalls.",
  retention:
    "Give people a reason to come back in the first month: a follow-up message, a small offer for the second order, a reminder of what they started.",
  referral:
    "Ask happy users to share, at the moment they are happiest, with one link and one small thank-you for both sides.",
  monetization:
    "Make the first paid step clear and low-risk: show the price early, offer a small first purchase and say what is included.",
  churn:
    "Call or message five people who left this month and ask why. Fix the one reason you hear most.",
};

export const AARRR_HOW_TO_READ =
  "How to read this page: each row is a group of new users (a cohort) from one month and one channel. The five stages follow them from arriving to paying. Every rate is the total over the total across your groups, so a big group counts for more than a small one. Only complete rows count.";
