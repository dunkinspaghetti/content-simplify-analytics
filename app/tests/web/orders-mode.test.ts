import { describe, expect, it } from "vitest";
import { generateOrdersSample } from "../../src/engines/rfm/orders-sample.ts";
import { columnsFor } from "../../src/web/columns.ts";
import { autoMatch, buildMappedTable } from "../../src/web/import-mapping.ts";
import { deriveCustomers, exampleOrdersTable, orderLines } from "../../src/web/orders-mode.ts";
import { MAX_ROWS, runTable } from "../../src/web/run-table.ts";
import { templateTable } from "../../src/web/template.ts";

const AS_OF = "2026-11-25";

describe("example orders", () => {
  it("are the same every time and stay under the row limit", () => {
    const a = generateOrdersSample({ asOfDate: AS_OF });
    expect(generateOrdersSample({ asOfDate: AS_OF })).toEqual(a);
    expect(a.length).toBeGreaterThan(100);
    expect(a.length).toBeLessThanOrEqual(MAX_ROWS);
    expect(a.every((o) => String(o.orderDate) <= AS_OF)).toBe(true);
  });

  it("match every column by name and run as RFM and as CLV-NPS", () => {
    const table = exampleOrdersTable(AS_OF);
    const choices = autoMatch("orders", table[0] ?? []);
    expect(choices.every((c) => c !== null)).toBe(true);
    const mapped = buildMappedTable("orders", table, 0, choices);
    const rfm = deriveCustomers(mapped, "rfm", AS_OF);
    expect(rfm.warnings).toEqual([]);
    expect(
      runTable({ engine: "rfm", table: rfm.table, currency: "Rs", asOfDate: AS_OF }).engine,
    ).toBe("rfm");
    const clv = deriveCustomers(mapped, "clv-nps", AS_OF, { margin: 40 });
    expect(clv.lifespan?.source).toBe("data");
    expect(
      runTable({ engine: "clv-nps", table: clv.table, currency: "Rs", asOfDate: AS_OF }).engine,
    ).toBe("clv-nps");
  });
});

describe("deriveCustomers", () => {
  const head = columnsFor("orders").map((c) => c.label);
  const table = [
    head,
    ["C1", "2026-11-01", "100", "O1", "Maya"],
    ["C1", "2026-11-10", "50", "O2", "Maya"],
    ["", "2026-11-10", "50", "O3", ""],
    ["C2", "not a date", "50", "O4", ""],
    ["C3", "2026-11-12", "abc", "O5", ""],
  ];

  it("adds orders up per customer and reports each order left out", () => {
    const d = deriveCustomers(table, "rfm", AS_OF);
    expect(d.table[1]).toEqual(["C1", "Maya", "2026-11-10", "2", "150"]);
    expect(d.ordersLeftOut).toBe(3);
    expect(orderLines(d.warnings)[0]).toBe("Order row 3: Customer ID is blank, order left out.");
  });

  it("takes the user's lifespan and cost for CLV-NPS", () => {
    const d = deriveCustomers(table, "clv-nps", AS_OF, { margin: 30, cac: 500, lifespan: 4 });
    expect(d.lifespan).toEqual({ years: 4, source: "user" });
    expect(d.table[0]).toContain("CAC (Acquisition Cost)");
  });

  it("says so when no order can be used", () => {
    expect(() => deriveCustomers([head, ["", "x", "y", "", ""]], "rfm", AS_OF)).toThrow(
      /None of the 1 order/,
    );
  });
});

describe("orders template", () => {
  it("has the order columns and three example orders", () => {
    const t = templateTable("orders");
    expect(t[0]).toEqual(columnsFor("orders").map((c) => c.label));
    expect(t).toHaveLength(4);
  });
});
