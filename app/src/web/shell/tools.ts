// The five tools, named by the problem they solve (design.md "Brand and style"). All five have a
// dashboard.

import type { EngineChoice } from "../columns.ts";

export type ToolId = "rfm" | "clv-nps" | "race" | "aida" | "aarrr-rarra";

export interface ToolInfo {
  id: ToolId;
  name: string;
  // The method, shown in small caps under the name.
  method: string;
  question: string;
  needs: string;
  // Null if a tool is listed before its engine is wired. None today.
  engine: EngineChoice | null;
}

export const TOOLS: readonly ToolInfo[] = [
  {
    id: "rfm",
    name: "Customer Retention Engine",
    method: "RFM",
    question: "Who are your best customers, and who is slipping away?",
    needs: "A customer list with last order date, number of orders and total spent.",
    engine: "rfm",
  },
  {
    id: "clv-nps",
    name: "Loyalty and Growth Dashboard",
    method: "CLV and NPS",
    question: "What is each customer worth over time, and would they recommend you?",
    needs: "Average order, orders a year and margin per customer, and a short survey score.",
    engine: "clv-nps",
  },
  {
    id: "race",
    name: "Click-to-Cash Leak Detector",
    method: "RACE",
    question: "Which channel turns clicks into sales, and where does the money leak?",
    needs: "Spend, clicks, leads and sales per channel per month.",
    engine: "race",
  },
  {
    id: "aida",
    name: "Sales Funnel Leak Finder",
    method: "AIDA",
    question: "Where do people drop out between seeing you and buying?",
    needs: "Survey answers: eight scores from 1 to 5 and what each person did.",
    engine: "aida",
  },
  {
    id: "aarrr-rarra",
    name: "Growth Engine",
    method: "AARRR and RARRA",
    question: "Which stage of growth is holding the business back?",
    needs: "Monthly counts for new users, activated, retained, paying users and revenue.",
    engine: "aarrr-rarra",
  },
];

export function toolById(id: string): ToolInfo | undefined {
  return TOOLS.find((t) => t.id === id);
}
