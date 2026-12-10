import { describe, expect, it } from "vitest";
import { AIDA_COLUMNS } from "../../src/engines/aida/columns.ts";
import { aidaContract } from "../../src/engines/aida/contract.ts";
import { runAida } from "../../src/engines/aida/index.ts";
import { generateAidaSample } from "../../src/engines/aida/sample.ts";
import { AIDA_TEMPLATE_HEADERS, questionTextOf } from "../../src/engines/aida/survey.ts";
import { columnsFor } from "../../src/web/columns.ts";
import { aidaTable, csvCell, tableToCsv } from "../../src/web/csv-export.ts";
import {
  actionCards,
  bottleneckValue,
  channelBars,
  channelReading,
  filterRows,
  flagCounts,
  stageBars,
  stageReading,
  weakBars,
  weakReading,
} from "../../src/web/dashboard/aida-view.ts";
import { EXAMPLE_AS_OF_DATE, sampleRequest } from "../../src/web/examples.ts";
import { autoMatch, missingMessage, suggestHeaderRow } from "../../src/web/import-mapping.ts";
import { buildPrompt } from "../../src/web/prompt.ts";
import { checkTable, rowsFromTable, runTable } from "../../src/web/run-table.ts";
import { aidaSummary } from "../../src/web/summary.ts";
import { aidaFormQuestions, templateCsv, templateTable } from "../../src/web/template.ts";
import { parseCsv } from "../helpers/csv.ts";

function exampleRun() {
  const sample = sampleRequest("aida");
  const out = runTable({
    engine: "aida",
    table: sample.table,
    currency: "NPR",
    asOfDate: EXAMPLE_AS_OF_DATE,
  });
  if (out.engine !== "aida") throw new Error("expected an AIDA run");
  return out.result;
}

describe("AIDA seeded sample", () => {
  it("gives the same rows for the same seed and date, other rows for another seed", () => {
    const a = generateAidaSample({ asOfDate: "2026-10-01" });
    expect(generateAidaSample({ asOfDate: "2026-10-01" })).toEqual(a);
    expect(generateAidaSample({ asOfDate: "2026-10-01", seed: 7 })).not.toEqual(a);
    expect(a).toHaveLength(120);
  });

  it("leaves Purchase Ease blank only on people with no action yet", () => {
    for (const r of generateAidaSample({ asOfDate: "2026-10-01" })) {
      expect(r.purchaseEase === "").toBe(r.actionTaken === "No action yet");
    }
  });

  it("runs with no warnings and shows every band, a clear weakest step and a small channel", () => {
    const result = exampleRun();
    const f = result.outputs.figures;
    expect(result.warnings).toEqual([]);
    expect(f.responses).toBe(120);
    expect(f.bandCounts.healthy).toBeGreaterThan(0);
    expect(f.bandCounts.monitor).toBeGreaterThan(0);
    expect(f.bandCounts.critical).toBeGreaterThan(0);
    expect(f.bottleneck).toEqual({ kind: "single", stage: "awareness" });
    expect(f.discoveryChannel.some((g) => g.tooFew)).toBe(true);
    expect(f.bestConvertingChannel?.label).toBe("Word of Mouth");
    expect(f.noAction.count).toBeGreaterThan(0);
  });
});

describe("AIDA template, Google Form list and column matching", () => {
  it("keeps the questionnaire's 34 columns with three example rows", () => {
    const table = templateTable("aida");
    expect(table).toHaveLength(4);
    expect(table[0]).toEqual([...AIDA_TEMPLATE_HEADERS]);
    expect(AIDA_TEMPLATE_HEADERS).toHaveLength(34);
    for (const row of table) expect(row).toHaveLength(34);
  });

  it("round trips through the CSV and runs: three complete rows, no warnings", () => {
    const table = parseCsv(templateCsv("aida"));
    const rows = rowsFromTable("aida", table);
    expect(rows).toHaveLength(3);
    const run = runAida(rows as never, { asOfDate: EXAMPLE_AS_OF_DATE });
    expect(run.warnings).toEqual([]);
    expect(run.outputs.figures.responses).toBe(3);
    // The third example has no action yet and no Purchase Ease (F5).
    expect(run.outputs.rows[2]?.outcome).toBe("noAction");
  });

  it("loads a Google Form export, where the question text is the header", () => {
    const fields = AIDA_COLUMNS.filter((c) => questionTextOf(c.field) !== undefined);
    const header = fields.map((c) => questionTextOf(c.field) as string);
    expect(() => rowsFromTable("aida", [header, header.map(() => "3")])).not.toThrow();
    const map = autoMatch("aida", header);
    expect(missingMessage("aida", map)).toBeNull();
  });

  it("writes the Google Form question list from the same wording", () => {
    const list = aidaFormQuestions();
    expect(list).toContain("question list for a Google Form");
    expect(list).toContain("Template column: Findability (1–5)");
    expect(list).toContain("Made a purchase");
  });

  it("names the missing columns plainly", () => {
    expect(() => rowsFromTable("aida", [["Response ID"], ["R1"]])).toThrow(
      "Missing required columns:",
    );
    expect(suggestHeaderRow("aida", [[...AIDA_TEMPLATE_HEADERS], ["x"]])).toBe(0);
    expect(columnsFor("aida")).toHaveLength(17);
  });

  it("checks a table with the engine's own flags", () => {
    const sample = sampleRequest("aida");
    const bad = sample.table.map((r) => [...r]);
    // Two rows with an answer that is not a whole number from 1 to 5.
    (bad[1] as string[])[5] = "n/a";
    (bad[2] as string[])[7] = "3.5";
    const check = checkTable("aida", bad, "NPR");
    expect(check.rows).toBe(120);
    expect(check.used).toBe(118);
    expect(check.flagged).toBe(2);
    expect(check.warnings.join(" ")).toContain("Row 1:");
  });
});

describe("AIDA dashboard numbers", () => {
  const result = exampleRun();
  const f = result.outputs.figures;

  it("draws the four steps in funnel order and reads them truthfully", () => {
    const bars = stageBars(f);
    expect(bars.map((b) => b.stage)).toEqual(["awareness", "interest", "desire", "action"]);
    expect(bars[0]?.value).toBe(f.stageMeans.awareness);
    expect(stageReading(f)).toMatch(/is the lowest, 2\.8\d\. 4 or more is Good\.$/);
  });

  it("draws weak shares as percents with their counts", () => {
    const bars = weakBars(f);
    expect(bars.map((b) => b.count)).toEqual([
      f.weak.awareness.count,
      f.weak.interest.count,
      f.weak.desire.count,
      f.weak.action.count,
    ]);
    expect(bars[0]?.value).toBeCloseTo((f.weak.awareness.share as number) * 100, 9);
    expect(weakReading(f)).toContain("Awareness has the most people scoring it low");
  });

  it("leaves channels with fewer than 5 answers out of the chart and says so", () => {
    const bars = channelBars(f);
    expect(bars.map((b) => b.label)).not.toContain("Event / Fair");
    expect(bars[0]?.label).toBe("Word of Mouth");
    expect(channelReading(f)).toContain("fewer than 5 answers");
    const sorted = [...bars].sort((a, b) => b.value - a.value);
    expect(bars).toEqual(sorted);
  });

  it("names the bottleneck, or says no single step", () => {
    expect(bottleneckValue(f.bottleneck)).toBe("Awareness");
    expect(bottleneckValue({ kind: "level", stages: ["desire", "action"] })).toBe("No single step");
    expect(bottleneckValue(null)).toBe("n/a");
  });

  it("gives up to three action cards, each resting on a number", () => {
    const cards = actionCards(result);
    expect(cards.map((c) => c.key)).toEqual(["weakest", "noAction", "channel"]);
    for (const c of cards) {
      expect(c.rests).toMatch(/^Rests on [\d,]+ /);
      expect(c.todo.length).toBeGreaterThan(20);
    }
    expect(cards[0]?.title).toBe("Strengthen awareness first");
    expect(cards[2]?.title).toBe("Put more effort into Word of Mouth");
  });

  it("shows no card when nothing is complete", () => {
    const none = runAida([], { asOfDate: EXAMPLE_AS_OF_DATE });
    expect(actionCards(none)).toEqual([]);
    expect(aidaSummary(none).headline).toContain("no complete survey answers");
  });

  it("filters rows by data state and by what they did", () => {
    const rows = result.outputs.rows;
    expect(filterRows(rows, "", "")).toHaveLength(120);
    expect(filterRows(rows, "ready", "")).toHaveLength(120);
    expect(filterRows(rows, "flagged", "")).toHaveLength(0);
    expect(filterRows(rows, "", "noAction")).toHaveLength(f.noAction.count);
    expect(filterRows(rows, "ready", "converted")).toHaveLength(f.converted.count);
  });

  it("counts left out rows by reason, most common first", () => {
    const sample = sampleRequest("aida");
    const table = sample.table.map((r) => [...r]);
    (table[1] as string[])[5] = "n/a";
    (table[2] as string[])[5] = "0";
    (table[3] as string[])[0] = (table[4] as string[])[0] as string;
    const run = runTable({ engine: "aida", table, currency: "NPR", asOfDate: EXAMPLE_AS_OF_DATE });
    if (run.engine !== "aida") throw new Error("expected AIDA");
    expect(flagCounts(run.result.outputs.figures)).toEqual([
      ["Answer is not a whole number from 1 to 5", 2],
      ["Repeated Response ID", 1],
    ]);
  });

  it("summarises in plain words, with the overall score and the weakest step", () => {
    const s = aidaSummary(result);
    expect(s.headline).toMatch(
      /^120 survey answers were counted\. Your funnel scores 3\.\d\d out of 5/,
    );
    expect(s.lines[0]).toMatch(/^Awareness is the weakest step, at 2\.\d\d out of 5\./);
    expect(s.lines.join(" ")).not.toContain("left out");
  });
});

describe("AIDA downloads and the question for an AI", () => {
  const result = exampleRun();

  it("exports one line per answer with scores and no open answers", () => {
    const table = aidaTable(result.outputs.rows);
    expect(table.rows).toHaveLength(120);
    expect(table.headers).toContain("Overall AIDA score");
    expect(table.headers.join(" ")).not.toMatch(/open|comment/i);
    expect(tableToCsv(table).split("\r\n")).toHaveLength(122);
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
  });

  it("builds a prompt from totals only, with no response IDs", () => {
    const text = buildPrompt(aidaContract.promptSummary(result), "plan");
    expect(text).toContain("sales funnel survey check");
    expect(text).toContain("overallMean");
    expect(text).not.toContain("RES-");
    expect(text).not.toContain("Word of Mouth");
  });
});
