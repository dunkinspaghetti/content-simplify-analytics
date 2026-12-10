// The orders shortcut in the app (wave 05s). A matched orders table (headers are the ORDER_COLUMNS
// labels) is added up per customer by the engines, then comes out as the table the normal run takes
// for RFM or CLV-NPS. Pure glue: the sums live in the engines.

import { ordersToClvRows } from "../engines/clv-nps/orders.ts";
import type { OrderRow } from "../engines/rfm/orders.ts";
import { ordersToRfmRows } from "../engines/rfm/orders.ts";
import { generateOrdersSample } from "../engines/rfm/orders-sample.ts";
import type { RunWarning } from "../engines/shared/run-result.ts";
import { buildClvRows, mapClvHeaders } from "./clv-headers.ts";
import { columnsFor, type EngineChoice } from "./columns.ts";
import { MAX_ROWS } from "./run-table.ts";

export type OrdersTarget = "rfm" | "clv-nps";

export interface ClvOptions {
  // Percent, 0 to 100. Required.
  margin: number;
  cac?: number | undefined;
  lifespan?: number | undefined;
}

export interface Derived {
  // The per customer table, in the labels the normal run reads.
  table: string[][];
  // Orders that were left out, and other notes, in plain words.
  warnings: RunWarning[];
  ordersLeftOut: number;
  lifespan?: { years: number; source: "data" | "default" | "user" } | undefined;
}

function toTable(
  engine: EngineChoice,
  fields: readonly string[],
  rows: readonly object[],
): string[][] {
  const defs = columnsFor(engine).filter((d) => fields.includes(d.field));
  return [
    defs.map((d) => d.label),
    ...rows.map((r) =>
      defs.map((d) => {
        const v = (r as Record<string, unknown>)[d.field];
        return v === undefined || v === null ? "" : String(v);
      }),
    ),
  ];
}

export function deriveCustomers(
  mapped: readonly (readonly string[])[],
  target: OrdersTarget,
  asOfDate: string,
  clv?: ClvOptions,
): Derived {
  const [header, ...body] = mapped;
  if (!header || body.length === 0) throw new Error("The file needs a header row and data rows.");
  if (body.length > MAX_ROWS)
    throw new Error(`The file has ${body.length} rows. The limit is ${MAX_ROWS} rows per run.`);
  const orders = buildClvRows<OrderRow>(mapClvHeaders(columnsFor("orders"), header), body);

  let table: string[][];
  let warnings: RunWarning[];
  let lifespan: Derived["lifespan"];
  if (target === "rfm") {
    const out = ordersToRfmRows(orders);
    warnings = out.warnings;
    table = toTable(
      "rfm",
      ["customerId", "customerName", "lastPurchaseDate", "totalPurchases", "totalRevenue"],
      out.rows,
    );
    if (out.rows.length === 0) throw new Error(noneUsed(orders.length, warnings));
  } else {
    if (!clv) throw new Error("Type your margin to continue.");
    const out = ordersToClvRows(orders, {
      asOfDate,
      margin: clv.margin,
      ...(clv.cac !== undefined && { cac: clv.cac }),
      ...(clv.lifespan !== undefined && { lifespan: clv.lifespan }),
    });
    warnings = out.warnings;
    lifespan = out.lifespan;
    table = toTable(
      "clv-nps",
      [
        "customerId",
        "aov",
        "frequency",
        "lifespan",
        "margin",
        ...(clv.cac !== undefined ? ["cac"] : []),
      ],
      out.rows,
    );
    if (out.rows.length === 0) throw new Error(noneUsed(orders.length, warnings));
  }
  return {
    table,
    warnings,
    ordersLeftOut: warnings.filter((w) => w.row !== null).length,
    lifespan,
  };
}

function noneUsed(count: number, warnings: readonly RunWarning[]): string {
  const first = warnings.find((w) => w.row !== null);
  return `None of the ${count} order${count === 1 ? "" : "s"} could be used.${
    first ? ` The first problem is in order row ${first.row}: ${first.message}` : ""
  } Check that the columns are matched to the right place, then try again.`;
}

// Warnings in the words shown to the person: an order row is not a customer row.
export function orderLines(warnings: readonly RunWarning[]): string[] {
  return warnings.map((w) => (w.row === null ? w.message : `Order row ${w.row}: ${w.message}`));
}

export function orderNotes(warnings: readonly RunWarning[]): RunWarning[] {
  return orderLines(warnings).map((message) => ({ row: null, message }));
}

// The made-up orders as the text table a chosen file would give.
export function exampleOrdersTable(asOfDate: string): string[][] {
  const cols = columnsFor("orders");
  return [
    cols.map((c) => c.label),
    ...generateOrdersSample({ asOfDate }).map((o) =>
      cols.map((c) => String(o[c.field as keyof OrderRow] ?? "")),
    ),
  ];
}
