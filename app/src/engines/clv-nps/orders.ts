// The orders-file shortcut (docs/specs/clv-nps.md section 6). An orders file has one row per
// order. This turns it into the one row per customer table that runClvNps reads. Pure.

import type { OrderRow } from "../rfm/orders.ts";
import { parseAsOfDate, parseDateCell } from "../shared/dates.ts";
import { parseNumberCell, trimCell } from "../shared/numbers.ts";
import type { RunWarning } from "../shared/run-result.ts";
import { cleanText } from "./clean.ts";
import {
  DEFAULT_LIFESPAN_YEARS,
  LIFESPAN_CAP_YEARS,
  MIN_BASE_CUSTOMERS,
  YEAR_DAYS,
} from "./constants.ts";
import type { ClvCustomerInputRow, RawCell } from "./types.ts";

export interface ClvOrdersOptions {
  // YYYY-MM-DD, the report date.
  asOfDate: string;
  // Required, an orders file has no cost. Percent, 0 to 100.
  margin: number;
  cac?: number;
  // Years. When left out the business lifespan is worked out from the orders.
  lifespan?: number;
}

export type LifespanSource = "data" | "default" | "user";

export interface ClvOrdersResult {
  rows: ClvCustomerInputRow[];
  lifespan: { years: number; source: LifespanSource };
  warnings: RunWarning[];
}

interface Group {
  customerId: string;
  firstDay: number;
  lastDay: number;
  orderIds: Set<string>;
  rowsWithoutId: number;
  revenue: number;
}

export function ordersToClvRows(
  orders: readonly OrderRow[],
  options: ClvOrdersOptions,
): ClvOrdersResult {
  const asOfDay = parseAsOfDate(options.asOfDate);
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
      firstDay: date.day,
      lastDay: date.day,
      orderIds: new Set<string>(),
      rowsWithoutId: 0,
      revenue: 0,
    };
    group.firstDay = Math.min(group.firstDay, date.day);
    group.lastDay = Math.max(group.lastDay, date.day);
    group.revenue += amount.value;
    const orderId = cleanText(order.orderId);
    if (orderId === "") group.rowsWithoutId += 1;
    else group.orderIds.add(orderId);
    groups.set(key, group);
  });

  if (ambiguous > 0) {
    warnings.push({
      row: null,
      message: `${ambiguous} dates written with slashes, such as 07/04/2024, were read as day/month/year.`,
    });
  }

  // Business lifespan. The base is the customers first seen a year or more before the report date.
  // Churned are the base customers whose last order is more than a year old.
  const all = [...groups.values()];
  let lifespan: ClvOrdersResult["lifespan"];
  if (options.lifespan !== undefined) {
    lifespan = { years: options.lifespan, source: "user" };
  } else {
    const base = all.filter((g) => asOfDay - g.firstDay >= YEAR_DAYS);
    if (base.length < MIN_BASE_CUSTOMERS) {
      lifespan = { years: DEFAULT_LIFESPAN_YEARS, source: "default" };
      warnings.push({
        row: null,
        message: `Only ${base.length} customers have been buying for a year or more, so a customer lifespan of ${DEFAULT_LIFESPAN_YEARS} years was assumed. Type your own lifespan to replace it.`,
      });
    } else {
      const churned = base.filter((g) => asOfDay - g.lastDay > YEAR_DAYS).length;
      const years =
        churned === 0 ? LIFESPAN_CAP_YEARS : Math.min(LIFESPAN_CAP_YEARS, base.length / churned);
      lifespan = { years, source: "data" };
    }
  }

  const rows = all.map((g): ClvCustomerInputRow => {
    const orderCount = g.orderIds.size + g.rowsWithoutId;
    // A customer seen for less than a year counts as a year, so a new one is not read as buying
    // 70 times a year.
    const days = Math.max(asOfDay - g.firstDay, YEAR_DAYS);
    return {
      customerId: g.customerId,
      aov: g.revenue / orderCount,
      frequency: (orderCount / days) * YEAR_DAYS,
      lifespan: lifespan.years,
      margin: options.margin,
      cac: options.cac,
    };
  });
  return { rows, lifespan, warnings };
}
