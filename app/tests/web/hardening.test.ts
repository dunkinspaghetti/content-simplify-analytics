import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Chart } from "../../src/web/dashboard/Chart.tsx";
import { readTables } from "../../src/web/file-input.ts";
import { runTable } from "../../src/web/run-table.ts";
import { clearVisit, getVisit, setVisit } from "../../src/web/visit.ts";

const csv = (text: string, name = "a.csv") => new File([text], name, { type: "text/csv" });

// Empty and header only files need the browser CSV reader, so e2e/errors.spec.ts covers them.
describe("a file that cannot be read says why", () => {
  it("wrong file type", async () => {
    await expect(readTables(csv("%PDF-1.4", "a.pdf"))).rejects.toThrow(/file type/);
  });
  it("old .xls", async () => {
    await expect(readTables(csv("x", "a.xls"))).rejects.toThrow(/\.xlsx/);
  });
  it("a workbook that is not a workbook", async () => {
    await expect(readTables(csv("not a zip", "a.xlsx"))).rejects.toThrow(/Excel workbook/);
  });
});

describe("a run with no usable row stops with a message", () => {
  const bad: Record<string, string[][]> = {
    rfm: [
      ["Customer ID", "Last Purchase Date", "Total Purchases", "Total Revenue"],
      ["C1", "notadate", "abc", "xyz"],
    ],
    "clv-nps": [
      [
        "Avg Order Value (AOV)",
        "Purchase Frequency /yr",
        "Customer Lifespan (yrs)",
        "Gross Margin %",
      ],
      ["abc", "abc", "abc", "abc"],
    ],
    "aarrr-rarra": [
      [
        "Cohort Period",
        "New Visitors / Installs",
        "Activated Users",
        "Retained Users",
        "Paying Users",
        "Revenue",
      ],
      ["notadate", "x", "x", "x", "x", "x"],
    ],
    race: [
      [
        "Period",
        "Channel",
        "Reach / Impressions",
        "Interactions / Clicks",
        "Macro-Conversions (Sales)",
      ],
      ["bad", "Email", "x", "x", "x"],
    ],
  };
  for (const [engine, table] of Object.entries(bad)) {
    it(engine, () => {
      expect(() => runTable({ engine: engine as "rfm", table, currency: "USD" })).toThrow(
        /None of the 1 row in your file could be used\./,
      );
    });
  }
});

describe("the visit store", () => {
  it("clearVisit forgets every tool", () => {
    setVisit("rfm", { outcome: {} as never, request: null });
    clearVisit();
    expect(getVisit("rfm")).toBeUndefined();
  });
});

describe("a chart with no rows", () => {
  const chart = (rows: (string | number)[][]) =>
    renderToStaticMarkup(
      createElement(Chart, {
        title: "T",
        reading: "R",
        option: {},
        table: { head: ["A", "B"], rows },
      }),
    );
  it("says so in words and offers no table switch", () => {
    const html = chart([]);
    expect(html).toContain("There is nothing to chart yet");
    expect(html).not.toContain("Show as table");
    expect(html).not.toContain('role="img"');
  });
  it("draws a chart frame when there are rows", () => {
    const html = chart([["x", 1]]);
    expect(html).toContain("Show as table");
    expect(html).toContain('role="img"');
  });
});
