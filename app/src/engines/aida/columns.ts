// The AIDA input schema (docs/specs/aida.md section 4). One table, one row per survey response.
// Pure data, so the web can read the columns without loading the engine. Header aliases are the
// spec's, plus the questionnaire wording, so a Google Form export (question text as header) loads.

import { type InputColumn, normaliseHeader } from "../shared/contract.ts";
import { questionTextOf } from "./survey.ts";
import type { AidaInputRow } from "./types.ts";

export type AidaField = keyof AidaInputRow;

const question = (field: AidaField): string[] => {
  const text = questionTextOf(field);
  return text ? [normaliseHeader(text)] : [];
};

export const AIDA_COLUMNS: readonly InputColumn<AidaField>[] = [
  {
    field: "responseId",
    label: "Response ID",
    required: false,
    aliases: ["response id", "respondent id", "id"],
  },
  {
    field: "timestamp",
    label: "Timestamp",
    required: false,
    aliases: ["timestamp", "response date", "date"],
  },
  {
    field: "ageRange",
    label: "Age Range",
    required: false,
    aliases: ["age range", "age group", "age"],
  },
  {
    field: "customerType",
    label: "Customer Type",
    required: false,
    aliases: ["customer type", ...question("customerType")],
  },
  {
    field: "discoveryChannel",
    label: "Discovery Channel",
    required: false,
    aliases: ["discovery channel", "how did you hear", "channel", ...question("discoveryChannel")],
  },
  {
    field: "findability",
    label: "Findability (1–5)",
    required: true,
    aliases: ["findability", ...question("findability")],
  },
  {
    field: "knowledge",
    label: "Pre-Engagement Awareness",
    required: false,
    aliases: ["pre engagement awareness", ...question("knowledge")],
  },
  {
    field: "contentEngagement",
    label: "Content Engagement (1–5)",
    required: true,
    aliases: ["content engagement", ...question("contentEngagement")],
  },
  {
    field: "benefitComm",
    label: "Benefit Comm (1–5)",
    required: true,
    aliases: ["benefit comm", "benefit communication", ...question("benefitComm")],
  },
  {
    field: "productFit",
    label: "Product Fit (1–5)",
    required: true,
    aliases: ["product fit", ...question("productFit")],
  },
  {
    field: "priceInfluence",
    label: "Price Influence (1–5)",
    required: true,
    aliases: ["price influence", ...question("priceInfluence")],
  },
  {
    field: "emotionalConnection",
    label: "Emotional Connection (1–5)",
    required: true,
    aliases: ["emotional connection", ...question("emotionalConnection")],
  },
  {
    field: "actionTaken",
    label: "Action Taken",
    required: true,
    aliases: ["action taken", ...question("actionTaken")],
  },
  {
    field: "purchaseEase",
    label: "Purchase Ease (1–5)",
    // Blank is fine on a "No action yet" row (F5), so the column itself is required but not every cell.
    required: true,
    aliases: ["purchase ease", ...question("purchaseEase")],
  },
  {
    field: "decisionTimeline",
    label: "Decision Timeline",
    required: false,
    aliases: ["decision timeline", ...question("decisionTimeline")],
  },
  {
    field: "wouldRecommend",
    label: "Would Recommend",
    required: false,
    aliases: ["would recommend", ...question("wouldRecommend")],
  },
  {
    field: "satisfaction",
    label: "Overall Satisfaction (1–5)",
    required: true,
    aliases: ["overall satisfaction", "satisfaction", ...question("satisfaction")],
  },
];
