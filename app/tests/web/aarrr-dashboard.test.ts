import { describe, expect, it } from "vitest";
import { AARRR_ORDER, RARRA_ORDER } from "../../src/engines/aarrr-rarra/constants.ts";
import { aarrrContract } from "../../src/engines/aarrr-rarra/contract.ts";
import { runAarrrRarra } from "../../src/engines/aarrr-rarra/index.ts";
import { generateAarrrSample } from "../../src/engines/aarrr-rarra/sample.ts";
import { columnsFor } from "../../src/web/columns.ts";
import { aarrrTable, csvCell, tableToCsv } from "../../src/web/csv-export.ts";
import {
  actionCards,
  channelBars,
  channelReading,
  filterRows,
  flagCounts,
  focusValue,
  lineText,
  orderFor,
  periodLabel,
  ratedOrder,
  retentionReading,
  retentionSeries,
  revenueReading,
  revenueSeries,
  stageBars,
  stageReading,
  stageRows,
  trendLines,
  weakestValue,
} from "../../src/web/dashboard/aarrr-view.ts";
import { EXAMPLE_AS_OF_DATE, sampleRequest } from "../../src/web/examples.ts";
import { autoMatch, missingMessage, suggestHeaderRow } from "../../src/web/import-mapping.ts";
import { buildPrompt } from "../../src/web/prompt.ts";
import { checkTable, rowsFromTable, runTable } from "../../src/web/run-table.ts";
import { aarrrSummary } from "../../src/web/summary.ts";
import { templateCsv, templateTable } from "../../src/web/template.ts";
import { parseCsv } from "../helpers/csv.ts";

function exampleRun() {
  const sample = sampleRequest("aarrr-rarra");
  const out = runTable({
    engine: "aarrr-rarra",
    table: sample.table,
    currency: "NPR",
    asOfDate: EXAMPLE_AS_OF_DATE,
  });
  if (out.engine !== "aarrr-rarra") throw new Error("expected an AARRR-RARRA run");
  return out.result;
}

describe("AARRR-RARRA seeded sample", () => {
  it("gives the same rows for the same seed and date, other rows for another seed", () => {
    const a = generateAarrrSample({ asOfDate: "2026-10-01" });
    expect(generateAarrrSample({ asOfDate: "2026-10-01" })).toEqual(a);
    expect(generateAarrrSample({ asOfDate: "2026-10-01", seed: 7 })).not.toEqual(a);
    expect(a).toHaveLength(63);
  });

  it("keeps every count whole and in funnel order", () => {
    for (const r of generateAarrrSample({ asOfDate: "2026-10-01" })) {
      const n = (v: unknown) => v as number;
      expect(n(r.activated)).toBeLessThanOrEqual(n(r.newUsers));
      expect(n(r.retained)).toBeLessThanOrEqual(n(r.activated));
      expect(n(r.churned)).toBeLessThanOrEqual(n(r.activated));
      expect(n(r.referralConversions)).toBeLessThanOrEqual(n(r.referralsSent));
      expect(Number.isInteger(n(r.newUsers))).toBe(true);
    }
  });

  it("runs with no warnings: Retention is the weakest stage and the RARRA signal is met", () => {
    const result = exampleRun();
    const f = result.outputs.figures;
    expect(result.warnings).toEqual([]);
    expect(f.rowsReady).toBe(63);
    expect(f.rowsPartial).toBe(0);
    expect(f.cohorts).toHaveLength(12);
    expect(f.weakestStage).toBe("retention");
    expect(f.stages.activation.band).toBe("healthy");
    expect(f.stages.retention.band).toBe("monitor");
    expect(f.rarra.met).toBe(true);
    expect(f.rarra.viewUsed).toBe("rarra");
    expect(f.health.counts.healthy).toBeGreaterThan(0);
    expect(f.health.counts.monitor).toBeGreaterThan(0);
    // A small channel that only ran some months.
    expect(f.channels).toHaveLength(6);
    expect(f.channels.find((c) => c.channel === "Events")?.rows).toBe(3);
  });
});

describe("AARRR-RARRA template and column matching", () => {
  it("keeps the sheet's 11 input columns, Notes last, with three example rows", () => {
    const table = templateTable("aarrr-rarra");
    expect(table).toHaveLength(4);
    expect(table[0]).toHaveLength(11);
    expect(table[0]?.[0]).toBe("Cohort Period");
    expect(table[0]?.[10]).toBe("Notes");
    for (const row of table) expect(row).toHaveLength(11);
  });

  it("round trips through the CSV and runs: three complete rows, no warnings", () => {
    const table = parseCsv(templateCsv("aarrr-rarra"));
    const rows = rowsFromTable("aarrr-rarra", table);
    expect(rows).toHaveLength(3);
    const run = runAarrrRarra(rows as never, { asOfDate: EXAMPLE_AS_OF_DATE });
    expect(run.warnings).toEqual([]);
    expect(run.outputs.figures.rowsReady).toBe(3);
  });

  it("reads day first dates and says so once", () => {
    const table = [
      [
        "Cohort Period",
        "New Users",
        "Activated Users",
        "Retained Users",
        "Paying Users",
        "Revenue",
      ],
      ["03/07/2025", "1000", "400", "100", "50", "50000"],
      ["04/07/2025", "1000", "400", "100", "50", "50000"],
    ];
    const run = runTable({ engine: "aarrr-rarra", table, currency: "NPR", asOfDate: "2026-01-01" });
    if (run.engine !== "aarrr-rarra") throw new Error("expected AARRR-RARRA");
    expect(run.result.outputs.figures.rowsReady).toBe(2);
    expect(run.result.outputs.rows[0]?.cohortPeriod).toBe("2025-07-03");
    expect(run.result.warnings.map((w) => w.message).join(" ")).toContain("read day first");
  });

  it("names the missing columns plainly and finds the header row", () => {
    expect(() => rowsFromTable("aarrr-rarra", [["Cohort Period"], ["2025-01-01"]])).toThrow(
      "Missing required columns:",
    );
    const header = columnsFor("aarrr-rarra").map((c) => c.label);
    expect(suggestHeaderRow("aarrr-rarra", [header, header.map(() => "1")])).toBe(0);
    expect(missingMessage("aarrr-rarra", autoMatch("aarrr-rarra", header))).toBeNull();
    expect(columnsFor("aarrr-rarra")).toHaveLength(10);
  });

  it("checks a table with the engine's own flags", () => {
    const bad = sampleRequest("aarrr-rarra").table.map((r) => [...r]);
    // Retained above Activated, and a count that is not a number.
    (bad[1] as string[])[4] = "99999999";
    (bad[2] as string[])[3] = "n/a";
    const check = checkTable("aarrr-rarra", bad, "NPR");
    expect(check.rows).toBe(63);
    expect(check.used).toBe(61);
    expect(check.flagged).toBe(2);
    expect(check.warnings.join(" ")).toContain("Row 1:");
  });
});

describe("AARRR-RARRA dashboard numbers", () => {
  const result = exampleRun();
  const f = result.outputs.figures;

  it("turns months into words", () => {
    expect(periodLabel("2026-06-01")).toBe("Jun 2026");
    expect(periodLabel("2026-06-08")).toBe("8 Jun 2026");
    expect(periodLabel("nonsense")).toBe("nonsense");
  });

  it("states each line the way a shop owner reads it", () => {
    expect(lineText("activation")).toBe("Good at 40% or more. Watch from 20%.");
    expect(lineText("churn")).toBe("Good at 5% or less. Watch up to 10%.");
  });

  it("puts Retention first in the RARRA order and keeps every figure the same", () => {
    expect(orderFor(f.rarra, "aarrr")).toEqual(AARRR_ORDER);
    expect(orderFor(f.rarra, "rarra")).toEqual(RARRA_ORDER);
    expect(orderFor(f.rarra, "auto")).toEqual(RARRA_ORDER);
    expect(ratedOrder(AARRR_ORDER)).toEqual([
      "activation",
      "retention",
      "churn",
      "referral",
      "monetization",
    ]);
    const a = stageRows(f, AARRR_ORDER, "NPR");
    const r = stageRows(f, RARRA_ORDER, "NPR");
    expect(a[0]?.measure).toBe("New users");
    expect(r[0]?.stage).toBe("retention");
    const byMeasure = (rows: typeof a) => rows.map((x) => `${x.measure}=${x.value}`).sort();
    expect(byMeasure(r)).toEqual(byMeasure(a));
  });

  it("draws the rated stages and reads the weakest truthfully", () => {
    const bars = stageBars(f);
    expect(bars.map((b) => b.stage)).toEqual(ratedOrder(f.rarra.order));
    expect(bars.find((b) => b.stage === "retention")?.value).toBeCloseTo(
      (f.stages.retention.rate as number) * 100,
      9,
    );
    expect(weakestValue(f)).toBe("Staying");
    expect(stageReading(f)).toMatch(
      /^Staying is the weakest, \d+\.\d% across all months, rated Watch\. Good at 25%/,
    );
  });

  it("draws money and retention by month, oldest first", () => {
    const rev = revenueSeries(f);
    expect(rev.labels).toHaveLength(12);
    expect(rev.labels[0]).toBe("Sep 2025");
    expect(rev.values).toEqual(f.cohorts.map((c) => c.revenue));
    expect(revenueReading(f, "NPR")).toMatch(
      /^Aug 2026 brought in NPR [\d,]+, (up|down) \d+\.\d% on Jul 2026\.$/,
    );
    expect(retentionSeries(f).values).toHaveLength(12);
    expect(retentionReading(f)).toMatch(
      /^Retention has been 20% or more for the latest \d+ months in a row\. That is enough/,
    );
    expect(focusValue(f.rarra)).toBe("Keep customers first");
  });

  it("lists channels by retention, best first, and trends as points", () => {
    const bars = channelBars(f);
    expect(bars).toEqual([...bars].sort((a, b) => b.value - a.value));
    expect(bars[0]?.label).toBe("Email / Newsletter");
    expect(channelReading(f)).toContain("Email / Newsletter keeps the most");
    const t = trendLines(f, "NPR");
    expect(t.map((x) => x.metric)).toEqual(["activation", "retention", "monetization", "arpu"]);
    expect(t[1]?.meaning).toMatch(/^(Up|Down) \d+\.\d points on the month before\.$/);
    expect(t[3]?.value).toMatch(/^NPR [\d,]+$/);
  });

  it("gives up to three action cards, each resting on a number", () => {
    const cards = actionCards(result);
    expect(cards.map((c) => c.key)).toEqual(["weakest", "focus", "channel"]);
    for (const c of cards) {
      expect(c.rests).toMatch(/^Rests on /);
      expect(c.todo.length).toBeGreaterThan(20);
    }
    expect(cards[0]?.title).toBe("Fix staying first");
  });

  it("shows no card when nothing is complete", () => {
    const none = runAarrrRarra([], { asOfDate: EXAMPLE_AS_OF_DATE });
    expect(actionCards(none)).toEqual([]);
    expect(aarrrSummary(none).headline).toContain("no complete rows");
  });

  it("filters rows by data state and by weakest stage", () => {
    const rows = result.outputs.rows;
    expect(filterRows(rows, "", "")).toHaveLength(63);
    expect(filterRows(rows, "ready", "")).toHaveLength(63);
    expect(filterRows(rows, "flagged", "")).toHaveLength(0);
    expect(filterRows(rows, "", "retention")).toHaveLength(f.stages.retention.weakRows);
  });

  it("counts left out rows by reason, most common first", () => {
    const table = sampleRequest("aarrr-rarra").table.map((r) => [...r]);
    (table[1] as string[])[2] = "0";
    (table[2] as string[])[2] = "0";
    (table[3] as string[])[3] = "n/a";
    const run = runTable({
      engine: "aarrr-rarra",
      table,
      currency: "NPR",
      asOfDate: EXAMPLE_AS_OF_DATE,
    });
    if (run.engine !== "aarrr-rarra") throw new Error("expected AARRR-RARRA");
    const counts = flagCounts(run.result.outputs.rows);
    expect(counts.length).toBeGreaterThan(0);
    expect(counts.reduce((s, [, n]) => s + n, 0)).toBeGreaterThanOrEqual(3);
    expect(counts[0]?.[1]).toBeGreaterThanOrEqual(counts[counts.length - 1]?.[1] as number);
  });

  it("summarises in plain words, with the health score and the weakest stage", () => {
    const s = aarrrSummary(result);
    expect(s.headline).toMatch(
      /^63 of 63 rows were counted\. Your growth health is \d+ out of 100\.$/,
    );
    expect(s.lines[0]).toMatch(/^Retention is the weakest stage, at \d+\.\d% across all months\.$/);
    expect(s.lines.join(" ")).toContain("Retention has been 20% or more for");
    expect(s.lines.join(" ")).not.toContain("left out");
  });
});

describe("AARRR-RARRA downloads and the question for an AI", () => {
  const result = exampleRun();

  it("exports one line per row with counts and rates and no notes", () => {
    const table = aarrrTable(result.outputs.rows);
    expect(table.rows).toHaveLength(63);
    expect(table.headers).toContain("Health score");
    expect(table.headers.join(" ")).not.toMatch(/notes/i);
    expect(tableToCsv(table).split("\r\n")).toHaveLength(65);
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
  });

  it("builds a prompt from totals only, with no channel names", () => {
    const text = buildPrompt(aarrrContract.promptSummary(result), "plan");
    expect(text).toContain("growth check");
    expect(text).toContain("retentionRate");
    expect(text).not.toContain("Search Engine");
    expect(text).not.toContain("2026-0");
  });
});
