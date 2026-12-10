// Seeded made-up orders for "Try example orders" (wave 05s). Built from the RFM sample: each
// customer's purchases become separate orders, the newest on the customer's last purchase date and
// the others spread back from it. Same seed and date always give the same orders. Synthetic.

import { dayNumberToIso, parseAsOfDate } from "../shared/dates.ts";
import type { OrderRow } from "./orders.ts";
import { generateRfmSample, type RfmSampleOptions } from "./sample.ts";

export function generateOrdersSample(options: RfmSampleOptions): OrderRow[] {
  const orders: OrderRow[] = [];
  for (const c of generateRfmSample(options)) {
    const last = parseAsOfDate(String(c.lastPurchaseDate));
    const n = Number(c.totalPurchases);
    // Orders about 400 days from first to last, so a year of history shows for the busy customers.
    const gap = n > 1 ? Math.floor(400 / (n - 1)) : 0;
    for (let j = 0; j < n; j++) {
      orders.push({
        customerId: c.customerId,
        orderDate: dayNumberToIso(last - j * gap),
        amount: Math.round(Number(c.totalRevenue) / n),
        orderId: `O-${String(orders.length + 1).padStart(5, "0")}`,
        customerName: c.customerName,
      });
    }
  }
  return orders;
}
