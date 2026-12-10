// The RACE input schema (docs/specs/race.md section 4, in Data Cleaning order, columns A to N). Pure data, so the web can read the
// columns without loading the engine.

import type { InputColumn } from "../shared/contract.ts";
import type { RaceInputRow } from "./types.ts";

export const RACE_INPUT_COLUMNS: readonly InputColumn<keyof RaceInputRow>[] = [
  { field: "period", label: "Period", required: true, aliases: ["period"] },
  { field: "channel", label: "Channel", required: true, aliases: ["channel", "source"] },
  { field: "campaignName", label: "Campaign Name", required: false, aliases: ["campaign"] },
  {
    field: "reach",
    label: "Reach / Impressions",
    required: true,
    aliases: ["reach", "impressions"],
  },
  {
    field: "newAudiencePct",
    label: "% New Audience",
    required: false,
    aliases: ["new audience", "new"],
  },
  { field: "adSpend", label: "Ad Spend", required: false, aliases: ["ad spend", "spend"] },
  {
    field: "interactions",
    label: "Interactions / Clicks",
    required: true,
    aliases: ["interactions", "clicks"],
  },
  {
    field: "microConv",
    label: "Micro-Conversions (Leads)",
    required: false,
    aliases: ["micro"],
  },
  {
    field: "macroConv",
    label: "Macro-Conversions (Sales)",
    required: true,
    aliases: ["macro"],
  },
  { field: "revenue", label: "Revenue Generated", required: false, aliases: ["revenue"] },
  {
    field: "avgOrderValue",
    label: "Avg Order Value",
    required: false,
    aliases: ["avg order", "average order"],
  },
  { field: "repeatInteractions", label: "Repeat Buyers", required: false, aliases: ["repeat"] },
  { field: "communityGrowth", label: "Community Growth", required: false, aliases: ["community"] },
  { field: "npsScore", label: "NPS Score", required: false, aliases: ["nps"] },
];
