// The AARRR-RARRA input schema (docs/specs/aarrr-rarra.md section 4). One table, one row per cohort
// period and channel. Pure data, so the web can read the columns without loading the engine.

import type { InputColumn } from "../shared/contract.ts";
import type { AarrrInputRow } from "./types.ts";

export type AarrrField = keyof AarrrInputRow;

export const AARRR_COLUMNS: readonly InputColumn<AarrrField>[] = [
  {
    field: "cohortPeriod",
    label: "Cohort Period",
    required: true,
    aliases: ["cohort period", "cohort", "period"],
  },
  {
    field: "channel",
    label: "Acquisition Channel",
    required: false,
    aliases: ["acquisition channel", "channel"],
  },
  {
    field: "newUsers",
    label: "New Visitors / Installs",
    required: true,
    aliases: ["new visitors installs", "new users", "installs", "visitors"],
  },
  {
    field: "activated",
    label: "Activated Users",
    required: true,
    aliases: ["activated users", "activated"],
  },
  {
    field: "retained",
    label: "Retained Users",
    required: true,
    aliases: ["retained users", "retained"],
  },
  {
    field: "referralsSent",
    label: "Referrals Sent",
    required: false,
    aliases: ["referrals sent"],
  },
  {
    field: "referralConversions",
    label: "Referral Conversions",
    required: false,
    aliases: ["referral conversions", "referral conv"],
  },
  {
    field: "paying",
    label: "Paying Users",
    required: true,
    aliases: ["paying users", "payers"],
  },
  { field: "revenue", label: "Revenue", required: true, aliases: ["revenue"] },
  {
    field: "churned",
    label: "Churned Users",
    required: false,
    aliases: ["churned users", "churned"],
  },
];
