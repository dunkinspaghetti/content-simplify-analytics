import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { APP_NAME, APP_VERSION, RESULT_SCHEMA_VERSION } from "../src/version.ts";

const RACE_SAMPLE = fileURLToPath(new URL("./golden/race/sample/input.csv", import.meta.url));

const RACE_HEADER = [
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

describe("toolchain smoke test", () => {
  it("exposes the app identity", () => {
    expect(APP_NAME).toBe("afs-app");
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(RESULT_SCHEMA_VERSION).toBeGreaterThanOrEqual(1);
  });

  it("finds the RACE golden sample with the expected header and row count", () => {
    const lines = readFileSync(RACE_SAMPLE, "utf8").trim().split(/\r?\n/);
    expect(lines[0]?.split(",")).toEqual(RACE_HEADER);
    expect(lines.length - 1).toBe(108);
  });
});
