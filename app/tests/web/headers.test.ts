import { describe, expect, it } from "vitest";
import { buildRows, mapHeaders, normaliseHeader } from "../../src/web/headers.ts";

describe("normaliseHeader", () => {
  it("ignores case, spaces and punctuation", () => {
    expect(normaliseHeader("Reach / Impressions")).toBe("reach impressions");
    expect(normaliseHeader("  REACH_impressions ")).toBe("reach impressions");
    expect(normaliseHeader("% New Audience")).toBe("new audience");
    expect(normaliseHeader("Micro-Conversions (Leads)")).toBe("micro conversions leads");
  });

  it("drops a byte order mark and line breaks inside a header", () => {
    expect(normaliseHeader("﻿Period")).toBe("period");
    expect(normaliseHeader("Ad\nSpend")).toBe("ad spend");
  });
});

describe("mapHeaders", () => {
  const sampleHeader = [
    "Period",
    "Channel",
    "Ad Spend",
    "Reach / Impressions",
    "% New Audience",
    "Interactions / Clicks",
    "Micro-Conversions (Leads)",
    "Macro-Conversions (Sales)",
    "Revenue Generated",
    "Repeat Buyers",
  ];

  it("maps the sample header and finds every required column", () => {
    const map = mapHeaders(sampleHeader);
    expect(map.missing).toEqual([]);
    expect(map.ignored).toEqual([]);
    expect(map.fields).toEqual([
      "period",
      "channel",
      "adSpend",
      "reach",
      "newAudiencePct",
      "interactions",
      "microConv",
      "macroConv",
      "revenue",
      "repeatInteractions",
    ]);
  });

  it("maps differently written headers to the same fields", () => {
    const map = mapHeaders([
      "PERIOD",
      "channel",
      "reach_impressions",
      "clicks",
      "macro conversions",
    ]);
    expect(map.missing).toEqual([]);
    expect(map.fields).toEqual(["period", "channel", "reach", "interactions", "macroConv"]);
  });

  it("lists missing required columns and ignored columns", () => {
    const map = mapHeaders(["Period", "Channel", "Notes"]);
    expect(map.missing).toEqual([
      "Reach / Impressions",
      "Interactions / Clicks",
      "Macro-Conversions (Sales)",
    ]);
    expect(map.ignored).toEqual(["Notes"]);
  });

  it("keeps the first column when a field appears twice", () => {
    const map = mapHeaders(["Revenue", "Revenue Generated"]);
    expect(map.fields).toEqual(["revenue", undefined]);
  });
});

describe("buildRows", () => {
  it("builds rows from the mapped columns and pads short rows", () => {
    const map = mapHeaders(["Period", "Channel", "Reach", "Clicks", "Macro"]);
    const rows = buildRows(map, [["2025-01-01", "Direct", "100"]]);
    expect(rows).toEqual([
      { period: "2025-01-01", channel: "Direct", reach: "100", interactions: "", macroConv: "" },
    ]);
  });
});
