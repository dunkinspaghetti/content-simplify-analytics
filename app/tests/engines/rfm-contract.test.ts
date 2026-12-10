import { describe, expect, it } from "vitest";
import { raceContract } from "../../src/engines/race/contract.ts";
import { SEGMENTS } from "../../src/engines/rfm/constants.ts";
import { rfmContract } from "../../src/engines/rfm/contract.ts";
import { ordersToRfmRows } from "../../src/engines/rfm/orders.ts";
import { generateRfmSample } from "../../src/engines/rfm/sample.ts";
import { matchColumn, normaliseHeader } from "../../src/engines/shared/contract.ts";
import { mapHeaders } from "../../src/web/headers.ts";
import { mapRfmHeaders } from "../../src/web/rfm-headers.ts";
import { readCsv } from "../helpers/csv.ts";

const AS_OF = "2026-10-11";

describe("engine contract", () => {
  it("names each engine and its input schema", () => {
    expect(rfmContract).toMatchObject({ id: "rfm", version: "2.0.0" });
    expect(raceContract).toMatchObject({ id: "race", version: "2.0.0" });
    expect(rfmContract.columns.map((c) => c.field)).toEqual([
      "customerId",
      "customerName",
      "lastPurchaseDate",
      "totalPurchases",
      "totalRevenue",
    ]);
    expect(raceContract.columns).toHaveLength(14);
  });

  it("recognises every label and alias of every column, and nothing else", () => {
    for (const contract of [rfmContract, raceContract]) {
      const columns = contract.columns as readonly {
        field: string;
        label: string;
        aliases: readonly string[];
      }[];
      for (const column of columns) {
        expect(matchColumn(contract.columns as never, column.label), column.label).toBe(
          column.field,
        );
        for (const alias of column.aliases) {
          expect(matchColumn(contract.columns as never, alias), alias).toBe(column.field);
          expect(
            matchColumn(contract.columns as never, `${alias.toUpperCase()} (note)`),
            alias,
          ).toBe(column.field);
        }
      }
      expect(matchColumn(contract.columns as never, "Shoe size")).toBeUndefined();
    }
  });

  it("lets the longest alias win, so Customer Name is not the id", () => {
    expect(matchColumn(rfmContract.columns, "Customer Name")).toBe("customerName");
    expect(matchColumn(rfmContract.columns, "Customer")).toBe("customerId");
    expect(normaliseHeader("﻿Reach / Impressions")).toBe("reach impressions");
  });

  it("is the schema the column mappers use", () => {
    const rfm = mapRfmHeaders(rfmContract.columns.map((c) => c.label));
    expect(rfm.missing).toEqual([]);
    expect(rfm.ignored).toEqual([]);
    const race = mapHeaders(raceContract.columns.map((c) => c.label));
    expect(race.missing).toEqual([]);
    expect(race.ignored).toEqual([]);
  });
});

describe("prompt summary", () => {
  it("RFM holds aggregates only: no ids and no names", () => {
    const rows = generateRfmSample({ asOfDate: AS_OF });
    const summary = rfmContract.promptSummary(
      rfmContract.run(rows, { asOfDate: AS_OF, currency: "NPR" }),
    );
    expect(summary).toMatchObject({
      engineId: "rfm",
      asOfDate: AS_OF,
      currency: "NPR",
      inputRows: 70,
      usedRows: 70,
    });
    expect(summary.metrics.map((m) => m.id)).toContain("championRevenueShare");
    expect(summary.groups[0]?.items.map((i) => i.id)).toEqual([...SEGMENTS]);
    const text = JSON.stringify(summary);
    for (const row of rows.slice(0, 20)) {
      expect(text).not.toContain(String(row.customerId));
      expect(text).not.toContain(String(row.customerName));
    }
  });

  it("RACE holds aggregates only: no campaign names", () => {
    const [header = [], ...body] = readCsv("golden/race/normal/input.csv");
    const map = mapHeaders(header);
    const rows = body.map((cells) =>
      Object.fromEntries(map.fields.flatMap((f, i) => (f ? [[f, cells[i] ?? ""]] : []))),
    );
    const result = raceContract.run(rows as never, { asOfDate: "2026-10-01" });
    const summary = raceContract.promptSummary(result);
    expect(summary.engineId).toBe("race");
    expect(summary.groups.map((g) => g.kind)).toEqual(["stage", "weakestStage", "channel"]);
    expect(summary.groups[2]?.items).toHaveLength(6);
    const campaigns = new Set(
      rows.map((r) => String((r as { campaignName?: string }).campaignName ?? "")).filter(Boolean),
    );
    const text = JSON.stringify(summary);
    for (const name of campaigns) expect(text).not.toContain(name);
  });
});

describe("orders shortcut", () => {
  it("builds one row per customer from an orders file", () => {
    const { rows, warnings } = ordersToRfmRows([
      {
        customerId: "C1",
        orderDate: "2026-09-01",
        amount: "100",
        orderId: "A1",
        customerName: "maya rai",
      },
      { customerId: "c1", orderDate: "2026-09-20", amount: "50", orderId: "A2" },
      // A second item line of order A2: same order, so not a new purchase.
      { customerId: "C1", orderDate: "2026-09-20", amount: "25", orderId: "A2" },
      { customerId: "C2", orderDate: "2026-08-15", amount: "1,000" },
      { customerId: "C2", orderDate: "2026-08-02", amount: "500" },
    ]);
    expect(warnings).toEqual([]);
    expect(rows).toEqual([
      {
        customerId: "C1",
        customerName: "maya rai",
        lastPurchaseDate: "2026-09-20",
        totalPurchases: 2,
        totalRevenue: 175,
      },
      {
        customerId: "C2",
        customerName: "",
        lastPurchaseDate: "2026-08-15",
        totalPurchases: 2,
        totalRevenue: 1500,
      },
    ]);
  });

  it("reports and leaves out orders it cannot read", () => {
    const { rows, warnings } = ordersToRfmRows([
      { customerId: "", orderDate: "2026-09-01", amount: "10" },
      { customerId: "", orderDate: "", amount: "" },
      { customerId: "C1", orderDate: "soon", amount: "10" },
      { customerId: "C1", orderDate: "2026-09-01", amount: "ten" },
      { customerId: "C1", orderDate: "2026-09-01", amount: "-5" },
      { customerId: "C1", orderDate: "07/04/2026", amount: "10" },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      customerId: "C1",
      totalPurchases: 1,
      totalRevenue: 10,
      lastPurchaseDate: "2026-04-07",
    });
    expect(warnings.map((w) => w.row)).toEqual([1, 3, 4, 5, null]);
    expect(warnings[0]?.message).toContain("Customer ID is blank");
  });

  it("feeds the RFM engine", () => {
    const orders = Array.from({ length: 40 }, (_, i) => ({
      customerId: `C${(i % 8) + 1}`,
      orderDate: `2026-0${(i % 9) + 1}-10`,
      amount: 100 + i,
      orderId: `O${i}`,
    }));
    const { rows } = ordersToRfmRows(orders);
    const result = rfmContract.run(rows, { asOfDate: AS_OF });
    expect(rows).toHaveLength(8);
    expect(result.outputs.summary.totalReady).toBe(8);
  });
});

describe("seeded sample generator", () => {
  it("is the same for the same seed and date, and different for another seed", () => {
    expect(generateRfmSample({ asOfDate: AS_OF })).toEqual(generateRfmSample({ asOfDate: AS_OF }));
    expect(generateRfmSample({ asOfDate: AS_OF, seed: 7 })).not.toEqual(
      generateRfmSample({ asOfDate: AS_OF }),
    );
  });

  it("runs with no warnings and every segment present, on any report date", () => {
    for (const asOfDate of [AS_OF, "2027-03-02", "2030-12-31"]) {
      const rows = generateRfmSample({ asOfDate });
      expect(rows).toHaveLength(70);
      const result = rfmContract.run(rows, { asOfDate });
      expect(result.warnings).toEqual([]);
      expect(result.outputs.summary.totalReady).toBe(70);
      const counts = result.outputs.summary.segmentCounts;
      for (const segment of SEGMENTS)
        expect(counts[segment], `${asOfDate} ${segment}`).toBeGreaterThan(0);
      expect(result.outputs.cutPoints.frequency.source).toBe("data");
    }
  });

  it("uses unique customer ids and the date as a plain date", () => {
    const rows = generateRfmSample({ asOfDate: AS_OF, customers: 140 });
    expect(rows).toHaveLength(140);
    expect(new Set(rows.map((r) => r.customerId)).size).toBe(140);
    for (const r of rows) expect(String(r.lastPurchaseDate)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
