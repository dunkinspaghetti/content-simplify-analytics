// The orders-file shortcut (wave 05.1, docs/specs/rfm.md section 4). An orders file has one row per
// order. This turns it into the one row per customer table that runRfm reads. Pure.
//   Last Purchase Date = the latest order date
//   Total Purchases    = the number of distinct order ids, or of rows when there is no order id
//   Total Revenue      = the sum of the amounts
// A row with a blank customer id, an unreadable date or an unreadable or negative amount is
// reported and left out before scoring.

import type { InputColumn } from "../shared/contract.ts";
import { dayNumberToIso, parseDateCell } from "../shared/dates.ts";
import { parseNumberCell, type RawCell, trimCell } from "../shared/numbers.ts";
import type { RunWarning } from "../shared/run-result.ts";
import { cleanText } from "./clean.ts";
import type { RfmInputRow } from "./types.ts";

export interface OrderRow {
  customerId: RawCell;
  orderDate: RawCell;
  amount: RawCell;
  // Optional. Rows that share an order id are one order (several item lines).
  orderId?: RawCell;
  customerName?: RawCell;
}

export const ORDER_COLUMNS: readonly InputColumn<keyof OrderRow>[] = [
  {
    field: "customerId",
    label: "Customer ID",
    required: true,
    aliases: ["customer id", "client id", "customer", "id"],
  },
  {
    field: "orderDate",
    label: "Order Date",
    required: true,
    aliases: ["order date", "date", "purchase date"],
  },
  {
    field: "amount",
    label: "Order Amount",
    required: true,
    aliases: ["order amount", "amount", "order total", "total", "revenue", "sales"],
  },
  {
    field: "orderId",
    label: "Order ID",
    required: false,
    aliases: ["order id", "order number", "order"],
  },
  {
    field: "customerName",
    label: "Customer Name",
    required: false,
    aliases: ["customer name", "client name", "name"],
  },
];

interface Group {
  customerId: string;
  customerName: string;
  lastDay: number;
  orderIds: Set<string>;
  rowsWithoutId: number;
  revenue: number;
}

export function ordersToRfmRows(orders: readonly OrderRow[]): {
  rows: RfmInputRow[];
  warnings: RunWarning[];
} {
  const warnings: RunWarning[] = [];
  const groups = new Map<string, Group>();
  let ambiguous = 0;

  orders.forEach((order, index) => {
    const at = index + 1;
    const skip = (message: string) => warnings.push({ row: at, message });
    const customerId = cleanText(order.customerId);
    if (customerId === "") {
      const hasData = Object.values(order).some((c) => trimCell(c as RawCell) !== "");
      if (hasData) skip("Customer ID is blank, order left out.");
      return;
    }
    const date = parseDateCell(order.orderDate);
    if (date.kind !== "date") {
      skip("Order Date is missing or not a date, order left out.");
      return;
    }
    const amount = parseNumberCell(order.amount);
    if (amount.kind !== "number") {
      skip("Order Amount is missing or not a number, order left out.");
      return;
    }
    if (amount.value < 0) {
      skip("Order Amount is below 0, order left out.");
      return;
    }
    if (date.dayFirstGuess) ambiguous += 1;

    const key = customerId.toLowerCase();
    const group = groups.get(key) ?? {
      customerId,
      customerName: "",
      lastDay: date.day,
      orderIds: new Set<string>(),
      rowsWithoutId: 0,
      revenue: 0,
    };
    group.lastDay = Math.max(group.lastDay, date.day);
    group.revenue += amount.value;
    const orderId = cleanText(order.orderId);
    if (orderId === "") group.rowsWithoutId += 1;
    else group.orderIds.add(orderId);
    if (group.customerName === "") group.customerName = cleanText(order.customerName);
    groups.set(key, group);
  });

  if (ambiguous > 0) {
    warnings.push({
      row: null,
      message: `${ambiguous} dates written with slashes, such as 07/04/2024, were read as day/month/year.`,
    });
  }

  const rows = [...groups.values()].map((g) => ({
    customerId: g.customerId,
    customerName: g.customerName,
    lastPurchaseDate: dayNumberToIso(g.lastDay),
    totalPurchases: g.orderIds.size + g.rowsWithoutId,
    totalRevenue: g.revenue,
  }));
  return { rows, warnings };
}
