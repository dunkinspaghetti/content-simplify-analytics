import { describe, expect, it } from "vitest";
import { SEGMENTS } from "../../src/engines/clv-nps/constants.ts";
import { runClvNps } from "../../src/engines/clv-nps/index.ts";
import { generateClvNpsSample } from "../../src/engines/clv-nps/sample.ts";

const AS_OF = "2026-10-01";

describe("CLV-NPS generic sample", () => {
  const sample = generateClvNpsSample({ asOfDate: AS_OF });
  const run = runClvNps(sample.customers, sample.responses, { asOfDate: AS_OF });

  it("gives the same rows for the same seed and date", () => {
    expect(generateClvNpsSample({ asOfDate: AS_OF })).toEqual(sample);
    expect(generateClvNpsSample({ asOfDate: AS_OF, seed: 7 })).not.toEqual(sample);
  });

  it("runs with no warnings and every row ready", () => {
    expect(run.warnings).toEqual([]);
    expect(run.outputs.overall.customers).toBe(sample.customers.length);
    expect(run.outputs.overall.responses).toBe(sample.responses.length);
  });

  it("numbers customers C0001 up, each once, and links every answer to one", () => {
    const ids = sample.customers.map((c) => c.customerId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe("C0001");
    for (const r of sample.responses) expect(ids).toContain(r.customerId);
  });

  it("covers every group, every answer type, some poor return and a trend", () => {
    const { segments, overall, trend, matrix } = run.outputs;
    for (const s of SEGMENTS) expect(segments[s].customers).toBeGreaterThan(0);
    expect(overall.promoters).toBeGreaterThan(0);
    expect(overall.passives).toBeGreaterThan(0);
    expect(overall.detractors).toBeGreaterThan(0);
    expect(overall.poorReturnCount).toBeGreaterThan(0);
    // Not every customer: an example where all fail would not look like a real business.
    expect(overall.poorReturnCount).toBeLessThan(overall.customers);
    expect(trend.length).toBeGreaterThanOrEqual(2);
    expect(matrix?.linkedCustomers).toBeGreaterThan(0);
  });

  it("is set by a date, so it never ages", () => {
    const dates = sample.responses.map((r) => String(r.responseDate)).sort();
    expect((dates[0] as string) >= "2025-09-01").toBe(true);
    expect((dates[dates.length - 1] as string) <= AS_OF).toBe(true);
  });
});
