import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import type { RfmThresholds } from "../../src/engines/rfm/constants.ts";
import { sampleRequest } from "../../src/web/examples.ts";
import { type RunRequest, runTable } from "../../src/web/run-table.ts";
import { healthRows, healthTotals } from "../../src/web/shell/health.ts";
import { Privacy } from "../../src/web/shell/Privacy.tsx";
import { parseRoute } from "../../src/web/shell/route.ts";
import { TOOLS } from "../../src/web/shell/tools.ts";
import {
  atCurrency,
  getVisit,
  setVisit,
  shownOutcome,
  type VisitEntry,
} from "../../src/web/visit.ts";

function entryFor(engine: "rfm" | "race" | "clv-nps" | "aida" | "aarrr-rarra", currency = "USD") {
  const request: RunRequest = { engine, ...sampleRequest(engine), currency, example: true };
  return { outcome: runTable(request), request } satisfies VisitEntry;
}

const visitOf = (...engines: Parameters<typeof entryFor>[0][]) =>
  new Map(engines.map((e) => [e, entryFor(e)]));

describe("health route", () => {
  it("reads #/health", () => expect(parseRoute("#/health")).toEqual({ name: "health" }));
});

describe("health rows", () => {
  it("lists the five tools in TOOLS order, all not run when nothing ran", () => {
    const rows = healthRows(new Map(), "USD");
    expect(rows.map((r) => r.tool.id)).toEqual(TOOLS.map((t) => t.id));
    expect(rows.every((r) => r.run === null)).toBe(true);
    expect(healthTotals(rows)).toEqual({ ran: 0, act: 0 });
  });

  it("fills a row for each tool that ran, with a band word, a card and what it rests on", () => {
    const rows = healthRows(visitOf("rfm", "aida"), "USD");
    const ran = rows.filter((r) => r.run);
    expect(ran.map((r) => r.tool.id)).toEqual(["rfm", "aida"]);
    for (const { run } of ran) {
      expect(run?.headline.length).toBeGreaterThan(0);
      expect(run?.word).toMatch(/^(Good|Watch|Act)$/);
      expect(run?.title).toBeTruthy();
      expect(run?.rests).toMatch(/^Rests on /);
      expect(run?.example).toBe(true);
    }
    expect(rows.filter((r) => !r.run)).toHaveLength(3);
  });

  it("covers all five engines and counts the Act bands among the tools that ran", () => {
    const rows = healthRows(visitOf("rfm", "clv-nps", "race", "aida", "aarrr-rarra"), "USD");
    expect(rows.every((r) => r.run)).toBe(true);
    const acts = rows.filter((r) => r.run?.word === "Act").length;
    expect(healthTotals(rows)).toEqual({ ran: 5, act: acts });
    // The RFM example has customers who went quiet, so its worst band is Act.
    expect(rows[0]?.run?.word).toBe("Act");
  });

  it("shows money in the header label, not the label the tool ran with", () => {
    const rows = healthRows(visitOf("rfm"), "EUR");
    expect(rows[0]?.run?.rests).toContain("EUR");
    expect(healthRows(visitOf("rfm"), "USD")[0]?.run?.rests).not.toContain("EUR");
  });
});

describe("visit store", () => {
  beforeEach(() => setVisit("rfm", null));

  it("keeps the latest result per tool in memory and clears it on null", () => {
    expect(getVisit("rfm")).toBeUndefined();
    const entry = entryFor("rfm");
    setVisit("rfm", entry);
    expect(getVisit("rfm")).toBe(entry);
    setVisit("rfm", null);
    expect(getVisit("rfm")).toBeUndefined();
  });

  it("works the same rows out again in a new money label", () => {
    const entry = entryFor("rfm");
    expect(atCurrency(entry, "USD")).toBe(entry);
    expect(atCurrency(entry, "EUR").outcome.result.currency).toBe("EUR");
  });

  it("never touches browser storage", () => {
    // The store module has no reference to any storage API.
    const src = [setVisit, getVisit, atCurrency].map(String).join("");
    expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|cookie/);
  });
});

describe("privacy page", () => {
  it("says what the health page keeps and where", () => {
    const html = renderToStaticMarkup(createElement(Privacy));
    expect(html).toContain("Business health");
    expect(html).toContain("memory of this tab only");
  });
});

describe("typed dashboard values", () => {
  it("are kept, so the health row and a reopened dashboard use them", () => {
    const base = entryFor("rfm");
    const thresholds: RfmThresholds = {
      recency: [100000, 100001, 100002, 100003],
      frequency: [1, 1, 1, 1],
      monetary: [1, 1, 1, 1],
    };
    const entry: VisitEntry = { ...base, typed: { thresholds } };
    const shown = shownOutcome(entry);
    expect(shown).not.toEqual(base.outcome);
    const { asOfDate, currency } = base.outcome.result;
    expect(shown).toEqual(runTable({ ...base.request, thresholds, asOfDate, currency }));
    // No typed value: the stored result as it is.
    expect(shownOutcome({ ...base, typed: {} })).toBe(base.outcome);
    // A money label change keeps them.
    expect(atCurrency(entry, "EUR").typed).toEqual(entry.typed);
  });
});
