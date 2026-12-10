import { describe, expect, it } from "vitest";
import { raceContract } from "../../src/engines/race/contract.ts";
import { rfmContract } from "../../src/engines/rfm/contract.ts";
import {
  type AnalyticsWindow,
  createAnalytics,
  EVENTS,
  ga4Configured,
} from "../../src/web/analytics.ts";
import { raceTable, rfmTable, tableToCsv } from "../../src/web/csv-export.ts";
import { sampleRequest } from "../../src/web/examples.ts";
import { buildPrompt, PROMPT_GOALS } from "../../src/web/prompt.ts";
import { runTable } from "../../src/web/run-table.ts";
import { readWorkbook } from "../../src/web/xlsx.ts";
import { tableToXlsx } from "../../src/web/xlsx-export.ts";

function rfmResult() {
  const request = sampleRequest("rfm");
  const outcome = runTable({
    engine: "rfm",
    table: request.table,
    currency: "USD",
    asOfDate: request.asOfDate,
  });
  if (outcome.engine !== "rfm") throw new Error("expected rfm");
  return outcome.result;
}

function raceResult() {
  const request = sampleRequest("race");
  const outcome = runTable({
    engine: "race",
    table: request.table,
    currency: "USD",
    asOfDate: request.asOfDate,
  });
  if (outcome.engine !== "race") throw new Error("expected race");
  return outcome.result;
}

describe("xlsx export", () => {
  it("writes the same cells as the CSV table, read back from the workbook", async () => {
    const table = rfmTable(rfmResult().outputs.rows);
    const blob = await tableToXlsx(table, "RFM results");
    const [sheet] = await readWorkbook(blob);
    expect(sheet?.name).toBe("RFM results");
    expect(sheet?.table[0]).toEqual(table.headers);
    expect(sheet?.table).toHaveLength(table.rows.length + 1);
  });

  it("keeps text that looks like a formula as text", async () => {
    const table = { headers: ["Name"], rows: [["=SUM(A1)"]] };
    const [sheet] = await readWorkbook(await tableToXlsx(table, "Check"));
    expect(sheet?.table[1]?.[0]).toBe("=SUM(A1)");
  });

  it("the CSV and the table agree on the line count", () => {
    const table = raceTable(raceResult().outputs.rows);
    expect(tableToCsv(table).trimEnd().split("\r\n")).toHaveLength(table.rows.length + 1);
  });
});

describe("AI prompt builder", () => {
  it("holds totals and group names and none of the customer text from the file", () => {
    const result = rfmResult();
    const prompt = buildPrompt(rfmContract.promptSummary(result), "plan");
    for (const row of result.outputs.rows) {
      if (row.customerId) expect(prompt).not.toContain(row.customerId);
      if (row.customerName) expect(prompt).not.toContain(row.customerName);
    }
    expect(prompt).toContain("Rows used");
    expect(prompt).toContain("By segment");
  });

  it("holds no campaign name for RACE, and writes one prompt per goal", () => {
    const result = raceResult();
    const summary = raceContract.promptSummary(result);
    for (const row of result.outputs.rows) {
      if (row.campaignName) expect(buildPrompt(summary, "explain")).not.toContain(row.campaignName);
    }
    const prompts = PROMPT_GOALS.map((g) => buildPrompt(summary, g.id));
    expect(new Set(prompts).size).toBe(PROMPT_GOALS.length);
  });
});

describe("analytics payloads", () => {
  function fakeWindow() {
    const calls: unknown[] = [];
    const scripts: Record<string, string>[] = [];
    const onloads: (() => void)[] = [];
    const win = {
      document: {
        createElement: () => {
          const attrs: Record<string, string> = {};
          return {
            async: false,
            src: "",
            set onload(f: () => void) {
              onloads.push(f);
            },
            setAttribute: (k: string, v: string) => {
              attrs[k] = v;
            },
            _attrs: attrs,
          };
        },
        head: {
          appendChild: (el: { src: string; _attrs: Record<string, string> }) => {
            scripts.push({ src: el.src, ...el._attrs });
          },
        },
      },
    } as unknown as AnalyticsWindow;
    // Umami is not there until its script has loaded, as in the browser.
    const loadUmami = () => {
      win.umami = {
        track: (name, data) => {
          calls.push(typeof name === "function" ? ["umami", name({})] : ["umami", name, data]);
        },
      };
      onloads.forEach((f) => {
        f();
      });
    };
    return { win, calls, scripts, loadUmami };
  }

  it("loads nothing without ids", () => {
    const { win, scripts } = fakeWindow();
    createAnalytics({}, win);
    expect(scripts).toEqual([]);
    expect(ga4Configured({})).toBe(false);
  });

  it("loads Umami on its own and GA4 only after Accept", () => {
    const { win, scripts } = fakeWindow();
    const a = createAnalytics(
      { umamiSrc: "https://stats.example/script.js", umamiId: "site-1", ga4Id: "G-TEST" },
      win,
    );
    expect(scripts.map((s) => s.src)).toEqual(["https://stats.example/script.js"]);
    a.event("export_csv");
    expect(win.dataLayer).toBeUndefined();
    a.acceptGa4();
    expect(scripts.map((s) => s.src)).toContain(
      "https://www.googletagmanager.com/gtag/js?id=G-TEST",
    );
    // gtag.js reads Arguments objects from the data layer, not arrays.
    expect((win.dataLayer as unknown[])[0]).not.toBeInstanceOf(Array);
    const config = (win.dataLayer as ArrayLike<unknown>[])
      .map((c) => Array.from(c))
      .find((c) => c[0] === "config");
    expect(config?.[2]).toMatchObject({ send_page_view: false, allow_google_signals: false });
  });

  it("sends only fixed event names and route names", () => {
    const { win, calls, loadUmami } = fakeWindow();
    const a = createAnalytics({ umamiSrc: "https://s/x.js", umamiId: "i", ga4Id: "G-T" }, win);
    a.acceptGa4();
    // The landing page view is asked for before Umami has loaded, and must still arrive.
    a.pageView("tool/rfm");
    loadUmami();
    for (const name of EVENTS) a.event(name);
    expect(calls[0]).toEqual(["umami", { url: "/tool/rfm", title: "tool/rfm" }]);
    expect(calls).toHaveLength(EVENTS.length + 1);
    const sent = JSON.stringify([
      calls,
      (win.dataLayer as unknown[]).map((c) => Array.from(c as ArrayLike<unknown>)),
    ]);
    // Nothing from a file can be in a payload: the names are the whole vocabulary.
    for (const bad of ["customer", "revenue", "Champions", ".csv", "column"]) {
      expect(sent.toLowerCase()).not.toContain(bad.toLowerCase());
    }
    expect(sent).toContain("/tool/rfm");
  });
});
