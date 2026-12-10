// Column definitions per engine. The template download, the manual form and the required-column
// check all read this list, so they cannot drift apart. The header matchers in headers.ts and
// rfm-headers.ts read the aliases of the same list.

import { AARRR_COLUMNS } from "../engines/aarrr-rarra/columns.ts";
import type { AarrrInputRow } from "../engines/aarrr-rarra/types.ts";
import { AIDA_COLUMNS } from "../engines/aida/columns.ts";
import type { AidaInputRow } from "../engines/aida/types.ts";
import { CLV_CUSTOMER_COLUMNS, CLV_RESPONSE_COLUMNS } from "../engines/clv-nps/columns.ts";
import type { ClvCustomerInputRow, ClvResponseInputRow } from "../engines/clv-nps/types.ts";
import { RACE_INPUT_COLUMNS } from "../engines/race/columns.ts";
import type { RaceInputRow } from "../engines/race/types.ts";
import { RFM_INPUT_COLUMNS } from "../engines/rfm/columns.ts";
import { ORDER_COLUMNS, type OrderRow } from "../engines/rfm/orders.ts";
import type { RfmInputRow } from "../engines/rfm/types.ts";

export interface ColumnDef<Field extends string> {
  field: Field;
  // The header written in templates and shown on the form.
  label: string;
  required: boolean;
  // Header starts this column accepts, from the engine schema.
  aliases: readonly string[];
  // Three synthetic example values, one per example row.
  examples: readonly [string, string, string];
}

export type RaceColumn = ColumnDef<keyof RaceInputRow>;
export type RfmColumn = ColumnDef<keyof RfmInputRow>;

// The labels, required flags and header aliases come from the engines (engines/<id>/columns.ts), so
// the template, the form, the mapper and the tests read one list. Only the synthetic example
// values below belong to the web.
const RACE_EXAMPLES: Record<keyof RaceInputRow, readonly [string, string, string]> = {
  period: ["2025-01-01", "2025-02-01", "2025-03-01"],
  channel: ["Paid Social", "Email", "SEO & Content"],
  campaignName: ["New Year Sale", "Welcome Series", "Reels"],
  reach: ["11500", "4200", "8800"],
  newAudiencePct: ["50", "10", "35"],
  adSpend: ["800", "0", "150"],
  interactions: ["465", "310", "520"],
  microConv: ["88", "74", "60"],
  macroConv: ["23", "31", "12"],
  revenue: ["1160", "1950", "640"],
  avgOrderValue: ["50", "63", "53"],
  repeatInteractions: ["3", "9", "2"],
  communityGrowth: ["20", "5", "40"],
  npsScore: ["45", "60", "30"],
};

const RFM_EXAMPLES: Record<keyof RfmInputRow, readonly [string, string, string]> = {
  customerId: ["C0001", "C0002", "C0003"],
  customerName: ["Maya Rai", "Sanjay Shrestha", "Pema Sherpa"],
  lastPurchaseDate: ["2026-09-03", "2026-03-22", "2025-11-14"],
  totalPurchases: ["14", "5", "2"],
  totalRevenue: ["14378", "40275", "5200"],
};

// Same order as the Data Cleaning tab, columns A to N.
export const RACE_COLUMNS: readonly RaceColumn[] = RACE_INPUT_COLUMNS.map((c) => ({
  ...c,
  examples: RACE_EXAMPLES[c.field],
}));

export const RFM_COLUMNS: readonly RfmColumn[] = RFM_INPUT_COLUMNS.map((c) => ({
  ...c,
  examples: RFM_EXAMPLES[c.field],
}));

const CLV_EXAMPLES: Record<keyof ClvCustomerInputRow, readonly [string, string, string]> = {
  customerId: ["C0001", "C0002", "C0003"],
  segment: ["High Value", "Mid Value", "Low Value"],
  aov: ["4200", "1800", "650"],
  frequency: ["8", "4", "2"],
  lifespan: ["5", "3", "2"],
  margin: ["45", "38", "30"],
  cac: ["3500", "2200", "400"],
};

const SURVEY_EXAMPLES: Record<keyof ClvResponseInputRow, readonly [string, string, string]> = {
  responseDate: ["2026-09-03", "2026-09-12", "2026-09-20"],
  segment: ["High Value", "Mid Value", "Low Value"],
  score: ["10", "8", "4"],
  verbatim: ["Great service", "Fine, nothing special", "Too slow to reply"],
  customerId: ["C0001", "C0002", "C0003"],
};

// CLV-NPS has two files: one line per customer, and one line per survey answer. The survey file is
// the second step and can be skipped. Both share Customer ID, which links an answer to a customer.
export const CLV_COLUMNS: readonly ColumnDef<string>[] = CLV_CUSTOMER_COLUMNS.map((c) => ({
  ...c,
  examples: CLV_EXAMPLES[c.field],
}));

export const CLV_SURVEY_COLUMNS: readonly ColumnDef<string>[] = CLV_RESPONSE_COLUMNS.map((c) => ({
  ...c,
  examples: SURVEY_EXAMPLES[c.field],
}));

// Three synthetic survey answers, one per example row: a keen buyer, a middling one, and someone
// who has not acted yet (so Purchase Ease is blank on the last row, F5).
const AIDA_EXAMPLES: Record<keyof AidaInputRow, readonly [string, string, string]> = {
  responseId: ["RES-0001", "RES-0002", "RES-0003"],
  timestamp: ["2026-09-03", "2026-09-12", "2026-09-20"],
  ageRange: ["25-34", "35-44", "18-24"],
  customerType: ["Loyal (4+)", "First-time", "First-time"],
  discoveryChannel: ["Word of Mouth", "Social Media", "Advertisement"],
  findability: ["5", "3", "2"],
  knowledge: ["Knew specifics", "Vague idea", "No idea what you sold"],
  contentEngagement: ["4", "3", "2"],
  benefitComm: ["4", "3", "2"],
  productFit: ["5", "3", "2"],
  priceInfluence: ["1", "4", "5"],
  emotionalConnection: ["4", "3", "2"],
  actionTaken: ["Made a purchase", "Submitted inquiry / quote request", "No action yet"],
  purchaseEase: ["4", "3", ""],
  decisionTimeline: ["Same day", "1 week", "More than a month"],
  wouldRecommend: ["Yes", "Yes", "No"],
  satisfaction: ["5", "3", "2"],
};

// AIDA is one file, one row per survey answer. The engine's list is the 17 columns it reads; the
// template download is the questionnaire's 34 columns (see template.ts).
export const AIDA_WEB_COLUMNS: readonly ColumnDef<string>[] = AIDA_COLUMNS.map((c) => ({
  ...c,
  examples: AIDA_EXAMPLES[c.field],
}));

// Three synthetic cohorts, one per example row. Every count is whole and in funnel order (F2).
const AARRR_EXAMPLES: Record<keyof AarrrInputRow, readonly [string, string, string]> = {
  cohortPeriod: ["2026-06-01", "2026-06-01", "2026-07-01"],
  channel: ["Search Engine", "Social Media", "Email / Newsletter"],
  newUsers: ["1800", "2600", "900"],
  activated: ["800", "1000", "560"],
  retained: ["180", "160", "150"],
  referralsSent: ["35", "30", "30"],
  referralConversions: ["10", "8", "9"],
  paying: ["90", "78", "63"],
  revenue: ["207000", "124800", "182700"],
  churned: ["50", "70", "30"],
};

// AARRR-RARRA is one file, one row per cohort period and channel.
export const AARRR_WEB_COLUMNS: readonly ColumnDef<string>[] = AARRR_COLUMNS.map((c) => ({
  ...c,
  examples: AARRR_EXAMPLES[c.field],
}));

const ORDER_EXAMPLES: Record<keyof OrderRow, readonly [string, string, string]> = {
  customerId: ["C0001", "C0001", "C0002"],
  orderDate: ["2026-08-14", "2026-09-03", "2026-03-22"],
  amount: ["1450", "980", "8055"],
  orderId: ["O-1001", "O-1002", "O-1003"],
  customerName: ["Maya Rai", "Maya Rai", "Sanjay Shrestha"],
};

// The orders shortcut: one line for each order. Matched like any file, then added up per customer
// (orders-mode.ts) before the normal run.
export const ORDER_WEB_COLUMNS: readonly ColumnDef<string>[] = ORDER_COLUMNS.map((c) => ({
  ...c,
  examples: ORDER_EXAMPLES[c.field],
}));

// "clv-nps" is the customer file and "clv-survey" is the survey answers file of the same tool.
export type EngineChoice =
  | "orders"
  | "race"
  | "rfm"
  | "clv-nps"
  | "clv-survey"
  | "aida"
  | "aarrr-rarra";

export function columnsFor(engine: EngineChoice): readonly ColumnDef<string>[] {
  if (engine === "rfm") return RFM_COLUMNS;
  if (engine === "orders") return ORDER_WEB_COLUMNS;
  if (engine === "clv-nps") return CLV_COLUMNS;
  if (engine === "clv-survey") return CLV_SURVEY_COLUMNS;
  if (engine === "aida") return AIDA_WEB_COLUMNS;
  if (engine === "aarrr-rarra") return AARRR_WEB_COLUMNS;
  return RACE_COLUMNS;
}
