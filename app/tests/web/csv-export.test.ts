import { describe, expect, it } from "vitest";
import { runRace } from "../../src/engines/race/index.ts";
import { runRfm } from "../../src/engines/rfm/index.ts";
import { csvCell, rfmRowsToCsv, rowsToCsv } from "../../src/web/csv-export.ts";

describe("csvCell", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
  });

  it("neutralises text that a spreadsheet would run as a formula", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("@cmd")).toBe("'@cmd");
  });

  it("leaves numbers alone and writes null as empty", () => {
    expect(csvCell(-3.5)).toBe("-3.5");
    expect(csvCell(null)).toBe("");
  });
});

describe("rowsToCsv", () => {
  it("writes a header and one line per row", () => {
    const result = runRace(
      [{ period: "2025-01-01", channel: "Direct", reach: 1000, interactions: 50, macroConv: 5 }],
      { asOfDate: "2026-10-01" },
    );
    const lines = rowsToCsv(result.outputs.rows).trimEnd().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]?.startsWith("Source row,Period,Channel")).toBe(true);
    expect(lines[1]?.startsWith("1,2025-01-01,Direct,")).toBe(true);
  });
});

describe("rfmRowsToCsv", () => {
  it("writes a header and one line per row, with a formula-looking name neutralised", () => {
    const result = runRfm(
      [
        {
          customerId: "C1",
          customerName: "=cmd",
          lastPurchaseDate: "2026-09-20",
          totalPurchases: 12,
          totalRevenue: 6000,
        },
      ],
      { asOfDate: "2026-10-01" },
    );
    const lines = rfmRowsToCsv(result.outputs.rows).trimEnd().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]?.startsWith("Source row,Customer ID,Customer name")).toBe(true);
    // "=cmd" is run through PROPER first, then the apostrophe is added.
    expect(lines[1]?.startsWith("1,C1,'=Cmd,2026-09-20,12,6000,500,11,5,5,5,15,champion")).toBe(
      true,
    );
  });
});
