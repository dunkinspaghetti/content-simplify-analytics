// The RFM input schema (docs/specs/rfm.md section 4). Pure data, so the web can read the
// columns without loading the engine.

import type { InputColumn } from "../shared/contract.ts";
import type { RfmInputRow } from "./types.ts";

export const RFM_INPUT_COLUMNS: readonly InputColumn<keyof RfmInputRow>[] = [
  {
    field: "customerId",
    label: "Customer ID",
    required: true,
    aliases: ["customer id", "client id", "customer", "id"],
  },
  {
    field: "customerName",
    label: "Customer Name",
    required: false,
    aliases: ["customer name", "client name", "name"],
  },
  {
    field: "lastPurchaseDate",
    label: "Last Purchase Date",
    required: true,
    aliases: ["last purchase", "last order"],
  },
  {
    field: "totalPurchases",
    label: "Total Purchases",
    required: true,
    aliases: ["total purchases", "total orders", "purchases", "orders"],
  },
  {
    field: "totalRevenue",
    label: "Total Revenue",
    required: true,
    aliases: ["total revenue", "total spend", "revenue", "spend"],
  },
];
