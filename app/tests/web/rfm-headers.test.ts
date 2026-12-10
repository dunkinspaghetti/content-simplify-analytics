import { describe, expect, it } from "vitest";
import { buildRfmRows, mapRfmHeaders } from "../../src/web/rfm-headers.ts";

const RAW_HEADER = [
  "Customer ID",
  "Customer Name",
  "Last Purchase Date",
  "Total Purchases",
  "Total Revenue",
];

describe("mapRfmHeaders", () => {
  it("maps the raw tab header", () => {
    const map = mapRfmHeaders(RAW_HEADER);
    expect(map.fields).toEqual([
      "customerId",
      "customerName",
      "lastPurchaseDate",
      "totalPurchases",
      "totalRevenue",
    ]);
    expect(map.missing).toEqual([]);
    expect(map.ignored).toEqual([]);
  });

  it("does not read Customer Name as the id, and ignores case and punctuation", () => {
    const map = mapRfmHeaders(["customer_name", "CUSTOMER-ID", "last purchase", "orders", "spend"]);
    expect(map.fields).toEqual([
      "customerName",
      "customerId",
      "lastPurchaseDate",
      "totalPurchases",
      "totalRevenue",
    ]);
  });

  it("names missing required columns and lists ignored ones", () => {
    const map = mapRfmHeaders(["Customer ID", "Email", "Total Revenue"]);
    expect(map.missing).toEqual(["Last Purchase Date", "Total Purchases"]);
    expect(map.ignored).toEqual(["Email"]);
  });

  it("lets the first column win when a field appears twice", () => {
    const map = mapRfmHeaders([...RAW_HEADER, "Revenue"]);
    expect(map.fields[5]).toBeUndefined();
    expect(map.ignored).toEqual(["Revenue"]);
  });
});

describe("buildRfmRows", () => {
  it("builds rows by field name and fills short rows with empty text", () => {
    const rows = buildRfmRows(mapRfmHeaders(RAW_HEADER), [
      ["C1", "Maya", "2025-07-03", "14", "14378"],
      ["C2", "Sita"],
    ]);
    expect(rows[0]).toEqual({
      customerId: "C1",
      customerName: "Maya",
      lastPurchaseDate: "2025-07-03",
      totalPurchases: "14",
      totalRevenue: "14378",
    });
    expect(rows[1]?.totalRevenue).toBe("");
  });
});
