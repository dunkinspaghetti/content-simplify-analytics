// CSV export of the RACE row results. Spreadsheet apps run text that starts with = + - or @ as a
// formula, so such text cells get a leading apostrophe.

import type { AarrrRow } from "../engines/aarrr-rarra/types.ts";
import type { AidaRow } from "../engines/aida/types.ts";
import type { ClvRow } from "../engines/clv-nps/types.ts";
import type { RaceRow } from "../engines/race/types.ts";
import type { RfmRow } from "../engines/rfm/types.ts";

type Cell = string | number | null;

const COLUMNS: { header: string; value: (row: RaceRow) => Cell }[] = [
  { header: "Source row", value: (r) => r.sourceRow },
  { header: "Period", value: (r) => r.period },
  { header: "Channel", value: (r) => r.channel },
  { header: "Campaign", value: (r) => r.campaignName },
  { header: "Reach", value: (r) => r.reach },
  { header: "Ad spend", value: (r) => r.adSpend },
  { header: "Interactions", value: (r) => r.interactions },
  { header: "Micro conversions", value: (r) => r.microConv },
  { header: "Macro conversions", value: (r) => r.macroConv },
  { header: "Revenue", value: (r) => r.revenue },
  { header: "Act rate", value: (r) => r.actRate },
  { header: "Micro CVR", value: (r) => r.microCvr },
  { header: "Macro CVR", value: (r) => r.macroCvr },
  { header: "ROAS", value: (r) => r.roas },
  { header: "Loyalty rate", value: (r) => r.loyaltyRate },
  { header: "Weakest stage", value: (r) => r.weakestStage },
  { header: "Health score", value: (r) => r.healthScore },
  { header: "Row health", value: (r) => r.rowHealth },
  { header: "Data flag", value: (r) => r.cleanedFlag },
  { header: "Flag reasons", value: (r) => r.flagReasons.join("; ") },
];

export function csvCell(value: Cell): string {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// One table (a header line and the cells) is the source of both the CSV and the XLSX file.
export interface ExportTable {
  headers: string[];
  rows: Cell[][];
}

export function raceTable(rows: readonly RaceRow[]): ExportTable {
  return {
    headers: COLUMNS.map((c) => c.header),
    rows: rows.map((r) => COLUMNS.map((c) => c.value(r))),
  };
}

export function tableToCsv(table: ExportTable): string {
  const lines = [table.headers.map(csvCell).join(",")];
  for (const row of table.rows) lines.push(row.map(csvCell).join(","));
  return `${lines.join("\r\n")}\r\n`;
}

export function rowsToCsv(rows: readonly RaceRow[]): string {
  return tableToCsv(raceTable(rows));
}

const RFM_COLUMNS: { header: string; value: (row: RfmRow) => Cell }[] = [
  { header: "Source row", value: (r) => r.sourceRow },
  { header: "Customer ID", value: (r) => r.customerId },
  { header: "Customer name", value: (r) => r.customerName },
  { header: "Last purchase date", value: (r) => r.lastPurchaseDate },
  { header: "Total purchases", value: (r) => r.totalPurchases },
  { header: "Total revenue", value: (r) => r.totalRevenue },
  { header: "AOV", value: (r) => r.aov },
  { header: "Days since purchase", value: (r) => r.daysSince },
  { header: "R score", value: (r) => r.rScore },
  { header: "F score", value: (r) => r.fScore },
  { header: "M score", value: (r) => r.mScore },
  { header: "RFM composite", value: (r) => r.composite },
  { header: "Segment", value: (r) => r.segment },
  { header: "Churn risk", value: (r) => r.churnRisk },
  { header: "Health flag", value: (r) => r.healthFlag },
  { header: "Row health", value: (r) => r.rowHealth },
  { header: "Data flag", value: (r) => r.cleanedFlag },
  { header: "Flag reasons", value: (r) => r.flagReasons.join("; ") },
];

export function rfmTable(rows: readonly RfmRow[]): ExportTable {
  return {
    headers: RFM_COLUMNS.map((c) => c.header),
    rows: rows.map((r) => RFM_COLUMNS.map((c) => c.value(r))),
  };
}

export function rfmRowsToCsv(rows: readonly RfmRow[]): string {
  return tableToCsv(rfmTable(rows));
}

const CLV_COLUMNS: { header: string; value: (row: ClvRow) => Cell }[] = [
  { header: "Source row", value: (r) => r.sourceRow },
  { header: "Customer ID", value: (r) => r.customerId },
  { header: "Group", value: (r) => r.segment },
  { header: "Avg order value", value: (r) => r.aov },
  { header: "Orders per year", value: (r) => r.frequency },
  { header: "Years as customer", value: (r) => r.lifespan },
  { header: "Gross margin %", value: (r) => r.margin },
  { header: "CAC", value: (r) => r.cac },
  { header: "Basic CLV", value: (r) => r.basicClv },
  { header: "Margin CLV", value: (r) => r.marginClv },
  { header: "Payback months", value: (r) => r.payback },
  { header: "CLV to CAC", value: (r) => r.ratio },
  {
    header: "Poor return",
    value: (r) => (r.poorReturn === null ? null : r.poorReturn ? "yes" : "no"),
  },
  { header: "Health score", value: (r) => r.healthScore },
  { header: "Row health", value: (r) => r.rowHealth },
  { header: "Data flag", value: (r) => r.cleanedFlag },
  { header: "Flag reasons", value: (r) => r.flagReasons.join("; ") },
];

// The customer rows only. Survey answers carry free text, so they are shown on screen, not exported.
export function clvTable(rows: readonly ClvRow[]): ExportTable {
  return {
    headers: CLV_COLUMNS.map((c) => c.header),
    rows: rows.map((r) => CLV_COLUMNS.map((c) => c.value(r))),
  };
}

const OUTCOME_TEXT = { converted: "Converted", noAction: "No action yet", other: "Other action" };
const BAND_TEXT = { healthy: "Good", monitor: "Watch", critical: "Act" };

const AIDA_COLUMNS: { header: string; value: (row: AidaRow) => Cell }[] = [
  { header: "Source row", value: (r) => r.sourceRow },
  { header: "Response ID", value: (r) => r.responseId },
  { header: "Age range", value: (r) => r.ageRange },
  { header: "Customer type", value: (r) => r.customerType },
  { header: "Discovery channel", value: (r) => r.discoveryChannel },
  { header: "Action taken", value: (r) => r.actionTaken },
  { header: "Awareness", value: (r) => r.scores?.awareness ?? null },
  { header: "Interest", value: (r) => r.scores?.interest ?? null },
  { header: "Desire", value: (r) => r.scores?.desire ?? null },
  { header: "Action", value: (r) => r.scores?.action ?? null },
  { header: "Overall AIDA score", value: (r) => r.overall },
  { header: "Band", value: (r) => (r.band ? BAND_TEXT[r.band] : null) },
  { header: "Outcome", value: (r) => (r.outcome ? OUTCOME_TEXT[r.outcome] : null) },
  { header: "Price led", value: (r) => (r.priceLed === null ? null : r.priceLed ? "yes" : "no") },
  { header: "Data flag", value: (r) => r.cleanedFlag },
  { header: "Flag reasons", value: (r) => r.flagReasons.join("; ") },
];

// Scores only, no open answers: the engine never reads them.
export function aidaTable(rows: readonly AidaRow[]): ExportTable {
  return {
    headers: AIDA_COLUMNS.map((c) => c.header),
    rows: rows.map((r) => AIDA_COLUMNS.map((c) => c.value(r))),
  };
}

const AARRR_BAND_TEXT = { healthy: "Good", monitor: "Watch", critical: "Act" };

const AARRR_COLUMNS: { header: string; value: (row: AarrrRow) => Cell }[] = [
  { header: "Source row", value: (r) => r.sourceRow },
  { header: "Cohort period", value: (r) => r.cohortPeriod },
  { header: "Channel", value: (r) => r.channel },
  { header: "New users", value: (r) => r.newUsers },
  { header: "Activated", value: (r) => r.activated },
  { header: "Retained", value: (r) => r.retained },
  { header: "Referrals sent", value: (r) => r.referralsSent },
  { header: "Referral conversions", value: (r) => r.referralConversions },
  { header: "Paying", value: (r) => r.paying },
  { header: "Revenue", value: (r) => r.revenue },
  { header: "Churned", value: (r) => r.churned },
  { header: "Activation", value: (r) => r.activation },
  { header: "Retention", value: (r) => r.retention },
  { header: "Referral", value: (r) => r.referral },
  { header: "Monetization", value: (r) => r.monetization },
  { header: "Churn", value: (r) => r.churn },
  { header: "Revenue per paying user", value: (r) => r.arpu },
  { header: "Weakest stage", value: (r) => r.weakestStage },
  { header: "Health score", value: (r) => r.healthScore },
  {
    header: "Health rating",
    value: (r) =>
      r.healthScore === null
        ? null
        : r.healthScore >= 70
          ? AARRR_BAND_TEXT.healthy
          : r.healthScore >= 40
            ? AARRR_BAND_TEXT.monitor
            : AARRR_BAND_TEXT.critical,
  },
  { header: "Data flag", value: (r) => r.flag },
  { header: "Flag reasons", value: (r) => r.flagReasons.join("; ") },
];

// Counts and rates only. The Notes column is never read, so it is never exported.
export function aarrrTable(rows: readonly AarrrRow[]): ExportTable {
  return {
    headers: AARRR_COLUMNS.map((c) => c.header),
    rows: rows.map((r) => AARRR_COLUMNS.map((c) => c.value(r))),
  };
}
