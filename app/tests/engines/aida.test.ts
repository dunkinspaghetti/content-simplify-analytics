import { describe, expect, it } from "vitest";
import { bottleneckOf } from "../../src/engines/aida/calculate.ts";
import { AIDA_COLUMNS } from "../../src/engines/aida/columns.ts";
import { aidaContract, aidaPromptSummary } from "../../src/engines/aida/contract.ts";
import { runAida } from "../../src/engines/aida/index.ts";
import {
  AIDA_SURVEY,
  AIDA_TEMPLATE_HEADERS,
  googleFormQuestionList,
} from "../../src/engines/aida/survey.ts";
import type { AidaInputRow, AidaRunResult } from "../../src/engines/aida/types.ts";
import { matchColumn } from "../../src/engines/shared/contract.ts";
import { RESULT_SCHEMA_VERSION } from "../../src/version.ts";
import { readCsv } from "../helpers/csv.ts";
import { closeTo, describeMismatch, parseDisplayed } from "../helpers/displayed.ts";

const AS_OF = "2026-11-21";

// ---- loading inputs: through the column matcher, so the schema and the files cannot drift ----

function inputOf(ds: string): AidaInputRow[] {
  const [header = [], ...body] = readCsv(`golden/aida/${ds}/input.csv`);
  const fields = header.map((h) => matchColumn(AIDA_COLUMNS, h));
  return body
    .filter((r) => r.some((c) => c !== ""))
    .map(
      (r) =>
        Object.fromEntries(
          fields.flatMap((f, i) => (f === undefined ? [] : [[f, r[i] ?? ""]])),
        ) as unknown as AidaInputRow,
    );
}

function runGolden(ds: string): AidaRunResult {
  return runAida(inputOf(ds), { asOfDate: AS_OF });
}

function expectDisplayed(what: string, actual: number | null, text: string) {
  const expected = parseDisplayed(text);
  expect(closeTo(actual, expected), describeMismatch(what, actual, text)).toBe(true);
}

const r2 = (v: number | null) => (v === null ? null : Math.round(v * 100) / 100);

// ---- small fixtures --------------------------------------------------------------------------

const basic = (o: Partial<AidaInputRow> = {}): AidaInputRow => ({
  responseId: "R1",
  ageRange: "25-34",
  customerType: "First-time",
  discoveryChannel: "Social Media",
  findability: 5,
  knowledge: "Knew specifics",
  contentEngagement: 4,
  benefitComm: 4,
  productFit: 4,
  priceInfluence: 1,
  emotionalConnection: 4,
  actionTaken: "Made a purchase",
  purchaseEase: 3,
  satisfaction: 5,
  decisionTimeline: "Same day",
  wouldRecommend: "Yes",
  ...o,
});
const run = (rows: AidaInputRow[]) => runAida(rows, { asOfDate: AS_OF });
const only = (o: Partial<AidaInputRow>) => run([basic(o)]).outputs.rows[0];

// ---- golden: sheet match on everything the fixes leave alone ---------------------------------

describe.each(["normal", "messy"])("AIDA golden: %s", (ds) => {
  const result = runGolden(ds);
  const { rows } = result.outputs;
  const clean = readCsv(`golden/aida/${ds}/expected/data-cleaning.csv`).slice(2);
  const calc = readCsv(`golden/aida/${ds}/expected/calculations.csv`).slice(2);
  const dash = readCsv(`golden/aida/${ds}/expected/dashboard.csv`);
  const n = ds === "normal" ? 150 : 120;

  it("stamps the engine identity and reads every row", () => {
    expect(result).toMatchObject({
      engineId: "aida",
      engineVersion: "2.0.0",
      schemaVersion: RESULT_SCHEMA_VERSION,
      asOfDate: AS_OF,
      inputRowCount: n,
    });
    expect(rows).toHaveLength(n);
  });

  it("matches Data Cleaning for each row: ID, profile, answers and the sheet's own flag", () => {
    rows.forEach((row, i) => {
      const sheet = clean[i] ?? [];
      const at = `row ${i + 1}`;
      expect(row.responseId, `${at} id`).toBe(sheet[0]);
      expect(row.ageRange, `${at} age`).toBe(sheet[3]);
      expect(row.customerType, `${at} type`).toBe(sheet[6]);
      expect(row.discoveryChannel, `${at} channel`).toBe(sheet[7]);
      expect(row.actionTaken, `${at} action`).toBe(sheet[23]);
      // Findability K, Content O, Benefit Q, Fit T, Price V, Emotion W, Ease Y, Satisfaction AD.
      const cols: [keyof typeof row.answers, number][] = [
        ["findability", 10],
        ["contentEngagement", 14],
        ["benefitComm", 16],
        ["productFit", 19],
        ["priceInfluence", 21],
        ["emotionalConnection", 22],
        ["purchaseEase", 24],
        ["satisfaction", 29],
      ];
      let sheetBad = false;
      for (const [field, col] of cols) {
        const cell = sheet[col] ?? "";
        if (cell.startsWith("FLAG")) {
          sheetBad = true;
          expect(row.answers[field], `${at} ${field}`).toBeNull();
        } else if (cell !== "") {
          expect(row.answers[field], `${at} ${field}`).toBe(Number(cell));
        }
      }
      // The sheet flags a row for any bad answer. The engine adds missing answers and repeats.
      expect(
        row.flagReasons.includes("Answer is not a whole number from 1 to 5"),
        `${at} bad`,
      ).toBe(sheetBad);
      if ((sheet[37] ?? "").includes("FLAGGED"))
        expect(row.cleanedFlag, `${at} flag`).toBe("flagged");
    });
  });

  it("matches the sheet's stage scores wherever the fixes leave them alone", () => {
    rows.forEach((row, i) => {
      const sheet = calc[i] ?? [];
      const at = `row ${i + 1}`;
      const a = row.answers;
      if (row.cleanedFlag !== "ready") return;
      // Interest (D) is unchanged. Awareness (C), Desire (E) and Action (F) change under F5 to F7,
      // so the sheet's own formula is re-applied to the cleaned answers and must give the sheet's cell.
      expectDisplayed(`${at} interest`, row.scores?.interest ?? null, sheet[3] ?? "");
      expectDisplayed(`${at} sheet awareness`, a.findability, sheet[2] ?? "");
      expectDisplayed(
        `${at} sheet desire`,
        ((a.productFit ?? 0) + (a.priceInfluence ?? 0) + (a.emotionalConnection ?? 0)) / 3,
        sheet[4] ?? "",
      );
      expectDisplayed(
        `${at} sheet action`,
        ((a.purchaseEase ?? 0) + (a.satisfaction ?? 0)) / 2,
        sheet[5] ?? "",
      );
    });
  });

  it("matches the sheet's outcome counts and segment counts over all rows", () => {
    const find = (label: string, offset = 1) => {
      const row = dash.find((r) => r.includes(label));
      return Number(row?.[row.indexOf(label) + offset]);
    };
    expect(rows.filter((r) => r.outcome === "converted").length).toBe(find("Converted (Count)"));
    expect(rows.filter((r) => r.outcome === "noAction").length).toBe(find("Stalled at Desire"));
    const count = (pick: (r: (typeof rows)[number]) => string, label: string) =>
      rows.filter((r) => pick(r) === label).length;
    for (const age of ["Under 18", "18-24", "25-34", "35-44", "45-54", "55+"]) {
      const line = dash.find((r) => r[1] === age);
      expect(
        count((r) => r.ageRange, age),
        age,
      ).toBe(Number(line?.[2]));
    }
    for (const type of ["First-time", "Returning (2-3x)", "Loyal (4+)"]) {
      const line = dash.find((r) => r[4] === type);
      expect(
        count((r) => r.customerType, type),
        type,
      ).toBe(Number(line?.[5]));
    }
    for (const ch of ["Social Media", "Search Engine", "Word of Mouth", "Advertisement"]) {
      const line = dash.find((r) => r[7] === ch);
      expect(
        count((r) => r.discoveryChannel, ch),
        ch,
      ).toBe(Number(line?.[8]));
    }
  });

  it("reads the timestamp for display only", () => {
    expect(rows.filter((r) => r.timestamp !== null).length).toBeGreaterThan(n - 10);
  });
});

// ---- golden: engine 2.0.0 values, hand-checked in docs/specs/aida.md section 6 ----------------

describe("AIDA golden: normal, engine 2.0.0", () => {
  const f = runGolden("normal").outputs.figures;
  it("counts READY responses and the stage means", () => {
    expect(f.responses).toBe(150);
    expect(f.flaggedRows).toBe(0);
    expect(STAGE_ORDER.map((s) => r2(f.stageMeans[s]))).toEqual([2.93, 3.12, 2.98, 2.97]);
    expect(r2(f.overallMean)).toBe(3.0);
    expect(STAGE_ORDER.map((s) => f.stageBands[s])).toEqual(Array(4).fill("monitor"));
    expect(f.overallBand).toBe("monitor");
  });
  it("counts weak stages, outcomes and rates", () => {
    expect(STAGE_ORDER.map((s) => f.weak[s].count)).toEqual([69, 54, 61, 57]);
    expect(f.weak.awareness.share).toBeCloseTo(0.46, 4);
    expect(f.converted.count).toBe(83);
    expect(f.converted.share).toBeCloseTo(0.5533, 3);
    expect(f.noAction.count).toBe(34);
    expect(f.noAction.share).toBeCloseTo(0.2267, 3);
    expect(f.wouldRecommend.pct).toBeCloseTo(0.54, 4);
    expect(f.priceLed.count).toBe(61);
    expect(f.priceLed.share).toBeCloseTo(0.4067, 3);
  });
  it("names the level stages, the top channel and the bands", () => {
    expect(f.bottleneck).toEqual({ kind: "level", stages: ["awareness", "action", "desire"] });
    expect(f.topChannel).toEqual({ labels: ["Word of Mouth"], count: 31 });
    expect(f.bestConvertingChannel?.label).toBe("Email / Newsletter");
    expect(f.bestConvertingChannel?.count).toBe(19);
    expect(f.bestConvertingChannel?.conversion).toBeCloseTo(0.684, 3);
    expect(f.bandCounts).toEqual({ healthy: 4, monitor: 117, critical: 29 });
    const wom = f.discoveryChannel.find((g) => g.label === "Word of Mouth");
    expect(r2(wom?.meanOverall ?? null)).toBe(2.75);
  });
});

describe("AIDA golden: messy, engine 2.0.0", () => {
  const result = runGolden("messy");
  const f = result.outputs.figures;
  it("flags bad answers, missing answers and repeated IDs", () => {
    expect(f.responses).toBe(110);
    expect(f.flaggedRows).toBe(10);
    expect(f.flaggedByReason).toEqual({
      "Answer is not a whole number from 1 to 5": 4,
      "Missing answer": 2,
      "Repeated Response ID": 4,
    });
    const repeats = result.outputs.rows
      .filter((r) => r.flagReasons.includes("Repeated Response ID"))
      .map((r) => r.responseId)
      .sort();
    expect(repeats).toEqual(["RES-0001", "RES-0015", "RES-0033", "RES-0046"]);
    expect(result.warnings.filter((w) => w.row !== null)).toHaveLength(10);
  });
  it("matches the stage means and counts", () => {
    expect(STAGE_ORDER.map((s) => r2(f.stageMeans[s]))).toEqual([3.03, 3.06, 2.9, 3.06]);
    expect(r2(f.overallMean)).toBe(3.01);
    expect(STAGE_ORDER.map((s) => f.weak[s].count)).toEqual([45, 42, 51, 41]);
    expect(f.converted.count).toBe(69);
    expect(f.converted.share).toBeCloseTo(0.627, 3);
    expect(f.noAction.count).toBe(17);
    expect(f.wouldRecommend.pct).toBeCloseTo(0.464, 3);
    expect(f.priceLed.count).toBe(50);
    expect(f.priceLed.share).toBeCloseTo(0.4545, 3);
  });
  it("names the bottleneck, the channels and the bands", () => {
    expect(f.bottleneck).toEqual({ kind: "single", stage: "desire" });
    expect(f.topChannel).toEqual({ labels: ["Advertisement"], count: 24 });
    expect(f.bestConvertingChannel?.label).toBe("Event / Fair");
    expect(f.bestConvertingChannel?.count).toBe(11);
    expect(f.bestConvertingChannel?.conversion).toBeCloseTo(0.818, 3);
    expect(f.bandCounts).toEqual({ healthy: 1, monitor: 93, critical: 16 });
    expect(f.discoveryChannel.find((g) => g.label === "Social Media")?.count).toBe(8);
  });
});

const STAGE_ORDER = ["awareness", "interest", "desire", "action"] as const;

// ---- small fixtures from the spec ------------------------------------------------------------

describe("AIDA fixtures", () => {
  it("scores a basic row", () => {
    const row = only({});
    expect(row?.scores).toEqual({ awareness: 5, interest: 4, desire: 4, action: 4 });
    expect(r2(row?.overall ?? null)).toBe(4.2);
    expect(row?.band).toBe("healthy");
    expect(row?.outcome).toBe("converted");
    expect(row?.priceLed).toBe(false);
  });

  it("scores No action yet from Satisfaction alone, with Purchase Ease blank", () => {
    const row = only({ actionTaken: "No action yet", purchaseEase: "", satisfaction: 3 });
    expect(row?.cleanedFlag).toBe("ready");
    expect(row?.scores?.action).toBe(3);
    expect(r2(row?.overall ?? null)).toBe(3.95);
    expect(row?.band).toBe("monitor");
    expect(row?.outcome).toBe("noAction");
  });

  it("flags a blank Purchase Ease for anyone who acted", () => {
    const row = only({ purchaseEase: "" });
    expect(row?.cleanedFlag).toBe("flagged");
    expect(row?.flagReasons).toEqual(["Missing answer"]);
  });

  it("maps Pre-Engagement Awareness in equal steps, case and spaces ignored", () => {
    expect(
      r2(only({ findability: 3, knowledge: " vague  IDEA " })?.scores?.awareness ?? null),
    ).toBe(2.67);
    expect(only({ findability: 3, knowledge: "No idea what you sold" })?.scores?.awareness).toBe(2);
    expect(
      r2(
        only({ findability: 3, knowledge: "Knew product/service category" })?.scores?.awareness ??
          null,
      ),
    ).toBe(3.33);
  });

  it("uses Findability alone when Pre-Engagement Awareness is unknown, and counts those rows", () => {
    const result = run([
      basic({ findability: 3, knowledge: "Somewhat" }),
      basic({ responseId: "R2", findability: 3, knowledge: "" }),
    ]);
    expect(result.outputs.rows.map((r) => r.scores?.awareness)).toEqual([3, 3]);
    expect(result.outputs.figures.knowledgeUnknownRows).toBe(2);
    expect(
      result.warnings.some((w) => w.row === null && w.message.includes("Findability alone")),
    ).toBe(true);
  });

  it("flags answers that are not whole numbers from 1 to 5 and accepts trimmed text", () => {
    const rows = run(
      ["3.5", "0", "6", "n/a", " 4 ", "", 2, "-4"].map((v, i) =>
        basic({ responseId: `R${i}`, contentEngagement: v }),
      ),
    ).outputs.rows;
    expect(rows.map((r) => r.cleanedFlag)).toEqual([
      "flagged",
      "flagged",
      "flagged",
      "flagged",
      "ready",
      "flagged",
      "ready",
      "flagged",
    ]);
    expect(rows.map((r) => r.flagReasons[0])).toEqual([
      "Answer is not a whole number from 1 to 5",
      "Answer is not a whole number from 1 to 5",
      "Answer is not a whole number from 1 to 5",
      "Answer is not a whole number from 1 to 5",
      undefined,
      "Missing answer",
      undefined,
      "Answer is not a whole number from 1 to 5",
    ]);
    expect(rows[0]?.flagFields).toEqual(["Content Engagement"]);
  });

  it("flags a blank Action Taken", () => {
    const row = only({ actionTaken: "" });
    expect(row?.flagReasons).toContain("Missing Action Taken");
    expect(row?.outcome).toBeNull();
  });

  it("flags a repeated Response ID after trimming, ignoring case, whatever the first row's state", () => {
    const rows = run([
      basic({ responseId: "RES-1" }),
      basic({ responseId: " res-1 " }),
      basic({ responseId: "" }),
      basic({ responseId: "" }),
      basic({ responseId: "RES-2", findability: "n/a" }),
      basic({ responseId: "res-2" }),
    ]).outputs.rows;
    expect(rows.map((r) => r.cleanedFlag)).toEqual([
      "ready",
      "flagged",
      "ready",
      "ready",
      "flagged",
      "flagged",
    ]);
    expect(rows[1]?.flagReasons).toEqual(["Repeated Response ID"]);
    expect(rows[5]?.flagReasons).toEqual(["Repeated Response ID"]);
    expect(rows[1]?.responseId).toBe("RES-1");
  });

  it("works out Would Recommend over the rows that answered", () => {
    const rows = ["Yes", "yes", "No", ""].map((v, i) =>
      basic({ responseId: `R${i}`, wouldRecommend: v }),
    );
    expect(run(rows).outputs.figures.wouldRecommend).toEqual({ yes: 2, no: 1, pct: 2 / 3 });
  });

  it("counts Price-led from 4 and keeps Price Influence out of Desire", () => {
    const rows = run([
      basic({ priceInfluence: 5 }),
      basic({ responseId: "R2", priceInfluence: 4 }),
      basic({ responseId: "R3", priceInfluence: 3 }),
    ]).outputs;
    expect(rows.figures.priceLed.count).toBe(2);
    expect(rows.rows[0]?.scores?.desire).toBe(4);
  });

  it("calls stages level within 0.10 and a single bottleneck at 0.10 or more", () => {
    const means = (a: number, i: number, d: number, x: number) => ({
      awareness: a,
      interest: i,
      desire: d,
      action: x,
    });
    expect(bottleneckOf(means(3.0, 3.05, 3.4, 3.6))).toEqual({
      kind: "level",
      stages: ["awareness", "interest"],
    });
    expect(bottleneckOf(means(3.0, 3.1, 3.4, 3.6))).toEqual({ kind: "single", stage: "awareness" });
    expect(bottleneckOf(means(3.2, 3.0, 3.0, 3.6))).toEqual({
      kind: "level",
      stages: ["interest", "desire"],
    });
    expect(
      bottleneckOf({ awareness: null, interest: null, desire: null, action: null }),
    ).toBeNull();
  });

  it("shows a small group as too few and merges spellings", () => {
    const rows: AidaInputRow[] = [];
    for (let i = 0; i < 4; i++)
      rows.push(basic({ responseId: `A${i}`, discoveryChannel: "Event / Fair" }));
    rows.push(basic({ responseId: "B0", discoveryChannel: "social media" }));
    for (let i = 1; i < 6; i++)
      rows.push(basic({ responseId: `B${i}`, discoveryChannel: "Social Media" }));
    const f = run(rows).outputs.figures;
    const event = f.discoveryChannel.find((g) => g.label === "Event / Fair");
    expect(event).toMatchObject({ count: 4, conversion: null, meanOverall: null, tooFew: true });
    expect(f.discoveryChannel.filter((g) => g.label.toLowerCase() === "social media")).toHaveLength(
      1,
    );
    expect(f.discoveryChannel[0]).toMatchObject({ label: "social media", count: 6, tooFew: false });
    expect(f.bestConvertingChannel?.label).toBe("social media");
  });

  it("names every tied top channel", () => {
    const f = run([
      basic({ discoveryChannel: "Email / Newsletter" }),
      basic({ responseId: "R2", discoveryChannel: "Search Engine" }),
    ]).outputs.figures;
    expect(f.topChannel).toEqual({ labels: ["Email / Newsletter", "Search Engine"], count: 1 });
  });

  it("skips empty rows, never throws on empty input and reports no figures", () => {
    const empty = run([]);
    expect(empty.outputs.figures.responses).toBe(0);
    expect(empty.outputs.figures.overallMean).toBeNull();
    expect(empty.outputs.figures.bottleneck).toBeNull();
    expect(empty.outputs.figures.topChannel).toBeNull();
    const blank = run([
      {
        findability: "",
        contentEngagement: "",
        benefitComm: "",
        productFit: "",
        priceInfluence: "",
        emotionalConnection: "",
        actionTaken: "",
        purchaseEase: "",
        satisfaction: "",
      },
    ]);
    expect(blank.outputs.rows).toHaveLength(0);
    const allBad = run([basic({ findability: "x" })]);
    expect(allBad.warnings.some((w) => w.message.includes("No row is complete"))).toBe(true);
  });

  it("reads Decision Timeline with plain or en dashes", () => {
    expect(only({ decisionTimeline: "2–3 days" })?.decisionSpeed).toBe(4);
    expect(only({ decisionTimeline: "More than a month" })?.decisionSpeed).toBe(1);
    expect(only({ decisionTimeline: "whenever" })?.decisionSpeed).toBeNull();
  });
});

// ---- contract, template and form -------------------------------------------------------------

describe("AIDA contract", () => {
  it("lists required columns and loads Google Form headers", () => {
    expect(aidaContract.id).toBe("aida");
    expect(aidaContract.version).toBe("2.0.0");
    const required = AIDA_COLUMNS.filter((c) => c.required).map((c) => c.field);
    expect(required).toEqual([
      "findability",
      "contentEngagement",
      "benefitComm",
      "productFit",
      "priceInfluence",
      "emotionalConnection",
      "actionTaken",
      "purchaseEase",
      "satisfaction",
    ]);
    expect(matchColumn(AIDA_COLUMNS, "Findability\n(1–5)")).toBe("findability");
    expect(
      matchColumn(
        AIDA_COLUMNS,
        "How easy was it to find information about us when you first looked?",
      ),
    ).toBe("findability");
    expect(matchColumn(AIDA_COLUMNS, "Open: Awareness")).toBeUndefined();
    expect(matchColumn(AIDA_COLUMNS, "Gender")).toBeUndefined();
  });

  it("builds a prompt summary with aggregates only", () => {
    const text = JSON.stringify(aidaPromptSummary(runGolden("normal")));
    expect(text).not.toContain("RES-0001");
    expect(text).not.toContain("Saw it on social media");
    const s = aidaContract.promptSummary(runGolden("messy"));
    expect(s).toMatchObject({ engineId: "aida", usedRows: 110, flaggedRows: 10 });
    expect(s.metrics.find((m) => m.id === "overallMean")?.band).toBe("monitor");
  });
});

describe("AIDA survey wording (D-66)", () => {
  it("makes the 34 template columns the sheet's, in order, once each", () => {
    expect(AIDA_TEMPLATE_HEADERS).toHaveLength(34);
    expect(new Set(AIDA_TEMPLATE_HEADERS).size).toBe(34);
    const [header = []] = readCsv("golden/aida/normal/input.csv");
    const flat = (h: string) => h.replace(/\s+/g, " ").trim();
    expect(AIDA_TEMPLATE_HEADERS.map(flat)).toEqual(header.map(flat));
  });

  it("gives every field the engine reads a template column", () => {
    for (const c of AIDA_COLUMNS) {
      expect(
        AIDA_SURVEY.some((q) => q.field === c.field && q.col !== null),
        c.field,
      ).toBe(true);
    }
  });

  it("writes the Google Form list from the same questions and options", () => {
    const list = googleFormQuestionList();
    for (const q of AIDA_SURVEY.filter((x) => x.section !== "meta")) {
      expect(list, q.id).toContain(`${q.id}. ${q.question}`);
      for (const o of q.options ?? []) expect(list, `${q.id} ${o}`).toContain(o);
    }
    expect(list).toContain("Template column: Findability (1–5)");
    expect(list).toContain("Not loaded");
    expect(list).toContain("Not required when D1 is No action yet");
    expect(list).not.toContain("\u2014");
  });

  it("offers answer choices the engine reads as written", () => {
    const action = AIDA_SURVEY.find((q) => q.id === "D1")?.options ?? [];
    const outcomes = action.map(
      (a) => only({ actionTaken: a, purchaseEase: a === "No action yet" ? "" : 3 })?.outcome,
    );
    expect(outcomes).toEqual(["converted", "converted", "converted", "other", "noAction", "other"]);
    const knowledge = AIDA_SURVEY.find((q) => q.id === "A5")?.options ?? [];
    expect(
      knowledge
        .map((k) => only({ findability: 1, knowledge: k })?.scores?.awareness)
        .map((v) => r2(v ?? null)),
    ).toEqual([1, 1.67, 2.33, 3]);
    const timeline = AIDA_SURVEY.find((q) => q.id === "D4")?.options ?? [];
    expect(timeline.map((t) => only({ decisionTimeline: t })?.decisionSpeed)).toEqual([
      5, 4, 3, 2, 1,
    ]);
  });
});
