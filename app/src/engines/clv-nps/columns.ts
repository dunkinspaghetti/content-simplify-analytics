// The CLV-NPS input schema (docs/specs/clv-nps.md section 4). Two tables, so two column lists.
// Pure data, so the web can read the columns without loading the engine.

import type { InputColumn } from "../shared/contract.ts";
import type { ClvCustomerInputRow, ClvResponseInputRow } from "./types.ts";

export const CLV_CUSTOMER_COLUMNS: readonly InputColumn<keyof ClvCustomerInputRow>[] = [
  {
    field: "customerId",
    label: "Customer ID",
    required: false,
    aliases: ["customer id", "client id", "id"],
  },
  {
    field: "segment",
    label: "Customer Segment",
    required: false,
    aliases: ["customer segment", "segment", "tier"],
  },
  {
    field: "aov",
    label: "Avg Order Value (AOV)",
    required: true,
    aliases: ["avg order value", "average order value", "aov"],
  },
  {
    field: "frequency",
    label: "Purchase Frequency /yr",
    required: true,
    aliases: ["purchase frequency", "frequency", "orders per year", "purchases per year"],
  },
  {
    field: "lifespan",
    label: "Customer Lifespan (yrs)",
    required: true,
    aliases: ["customer lifespan", "lifespan"],
  },
  {
    field: "margin",
    label: "Gross Margin %",
    required: true,
    aliases: ["gross margin", "margin"],
  },
  {
    field: "cac",
    label: "CAC (Acquisition Cost)",
    required: false,
    aliases: ["cac", "acquisition cost", "cost per acquisition"],
  },
];

export const CLV_RESPONSE_COLUMNS: readonly InputColumn<keyof ClvResponseInputRow>[] = [
  {
    field: "responseDate",
    label: "Response Date",
    required: false,
    aliases: ["response date", "survey date", "date"],
  },
  {
    field: "segment",
    label: "Customer Segment",
    required: false,
    aliases: ["customer segment", "segment", "tier"],
  },
  {
    field: "score",
    label: "NPS Score (0 to 10)",
    required: true,
    aliases: ["nps score", "likelihood to recommend", "score"],
  },
  {
    field: "verbatim",
    label: "Verbatim Feedback",
    required: false,
    aliases: ["verbatim feedback", "verbatim", "feedback", "comment"],
  },
  {
    field: "customerId",
    label: "Customer ID",
    required: false,
    aliases: ["customer id", "client id", "id"],
  },
];
