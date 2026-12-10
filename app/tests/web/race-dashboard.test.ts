import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { runRace } from "../../src/engines/race/index.ts";
import type { RaceInputRow, RaceRunResult } from "../../src/engines/race/types.ts";
import { RaceDashboard } from "../../src/web/dashboard/RaceDashboard.tsx";
import {
  ALL_CHANNELS,
  actionCards,
  BAND_WORD,
  channelNames,
  channelPlan,
  channelScores,
  controlValue,
  filterRows,
  parseTargetDraft,
  scoreReading,
  stageBars,
  stageReading,
  targetsError,
  toTargetDraft,
  trendPoints,
} from "../../src/web/dashboard/race-view.ts";
import { EXAMPLE_AS_OF_DATE, exampleTable } from "../../src/web/examples.ts";
import { RACE_STAGE_TEXT } from "../../src/web/glossary.ts";
import { rowsFromTable, runTable } from "../../src/web/run-table.ts";
import { raceSummary } from "../../src/web/summary.ts";

const row = (o: Partial<Record<keyof RaceInputRow, string>>): RaceInputRow => ({
  period: "2026-01-01",
  channel: "A",
  reach: "1000",
  adSpend: "100",
  interactions: "100",
  microConv: "50",
  macroConv: "20",
  revenue: "900",
  repeatInteractions: "10",
  ...o,
});
const run = (rows: RaceInputRow[]) => runRace(rows, { asOfDate: EXAMPLE_AS_OF_DATE });
const page = (r: RaceRunResult) =>
  renderToStaticMarkup(
    createElement(RaceDashboard, {
      result: r,
      request: null,
      typed: null,
      onTyped: () => {},
      view: "Analyst",
      part: "dashboard",
    }),
  );

const result: RaceRunResult = runRace(
  rowsFromTable("race", exampleTable("race")) as RaceInputRow[],
  { asOfDate: EXAMPLE_AS_OF_DATE },
);

describe("RACE dashboard figures", () => {
  it("the step chart has the three rated steps, each label naming its rating in words", () => {
    const bars = stageBars(result.outputs.dashboard.funnel);
    expect(bars.map((b) => b.stage)).toEqual(["act", "convert", "engage"]);
    for (const b of bars) {
      expect(b.label).toMatch(/Good|Watch|Act/);
      expect(b.label).not.toMatch(/Fair|Needs work/);
    }
    expect(Object.values(BAND_WORD)).toEqual(["Good", "Watch", "Act"]);
  });

  it("channels come best score first and leave out channels with no score", () => {
    const list = channelScores(result.outputs.dashboard.channels);
    const scores = list.map((c) => c.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    const withData = result.outputs.dashboard.channels.filter((c) => c.avgHealthScore !== null);
    expect(list).toHaveLength(withData.length);
  });

  it("the weakest measure gets a card unless every measure is good", () => {
    const cards = actionCards(result);
    const weak = result.outputs.dashboard.kpiPanel.some((k) => k.band && k.band !== "healthy");
    expect(cards.some((c) => c.key === "weakest")).toBe(weak);
    expect(cards.length).toBeLessThanOrEqual(3);
  });

  it("a card is not made for a result with no rows", () => {
    const empty = runRace([], { asOfDate: EXAMPLE_AS_OF_DATE });
    expect(actionCards(empty)).toEqual([]);
    expect(stageBars(empty.outputs.dashboard.funnel)).toEqual([]);
    expect(trendPoints(empty)).toEqual([]);
  });

  it("the channel filter keeps the rows of one channel, and all by default", () => {
    const rows = result.outputs.rows;
    expect(filterRows(rows, ALL_CHANNELS)).toHaveLength(rows.length);
    const first = channelNames(rows)[0] as string;
    const one = filterRows(rows, first);
    expect(one.length).toBeGreaterThan(0);
    expect(one.every((r) => r.channel === first)).toBe(true);
  });
});

describe("RACE review fixes", () => {
  const tied = run([
    row({ channel: "A", adSpend: "100", revenue: "900" }),
    row({ channel: "B", adSpend: "20", revenue: "100" }),
  ]);

  it("no lowest-score card when the channel scores are level", () => {
    const scores = channelScores(tied.outputs.dashboard.channels).map((c) => c.score);
    expect(scores).toHaveLength(2);
    expect(scores[0]).toBe(scores[1]);
    expect(actionCards(tied).some((c) => c.key === "low")).toBe(false);
    expect(scoreReading(channelScores(tied.outputs.dashboard.channels))).toMatch(
      /^Every channel scored /,
    );
  });

  it("the lowest-score card still shows when one channel is behind", () => {
    const uneven = run([
      row({ channel: "A", revenue: "900" }),
      row({
        channel: "B",
        adSpend: "500",
        interactions: "1",
        microConv: "0",
        macroConv: "0",
        revenue: "1",
      }),
    ]);
    const list = channelScores(uneven.outputs.dashboard.channels);
    expect(list[1]?.score).toBeLessThan(list[0]?.score as number);
    expect(scoreReading(list)).toMatch(/^A has the highest score/);
    expect(scoreReading(list)).not.toMatch(/sales/);
  });

  it("the step caption describes the bars drawn, not only the response rate", () => {
    const r = run([
      row({
        reach: "0",
        interactions: "0",
        microConv: "10",
        macroConv: "3",
        repeatInteractions: "0",
      }),
    ]);
    const bars = stageBars(r.outputs.dashboard.funnel);
    const text = stageReading(bars);
    expect(text).not.toMatch(/n\/a/);
    for (const b of bars) {
      expect(text).toContain(RACE_STAGE_TEXT[b.stage].plain.toLowerCase());
    }
    expect(stageReading([])).toBe("There is not enough information to show the steps.");
  });

  it("the channel list is the engine's: ready rows, blanks skipped, case merged", () => {
    const r = run([
      row({ channel: "Facebook" }),
      row({ channel: "facebook" }),
      row({ channel: "all" }),
      row({ channel: "", period: "2026-02-01" }),
      row({ channel: "Ghost", reach: "" }),
    ]);
    const rows = r.outputs.rows;
    expect(channelNames(rows)).toEqual(
      r.outputs.dashboard.channels.map((c) => c.channel).sort((a, b) => a.localeCompare(b)),
    );
    expect(channelNames(rows)).toEqual(["all", "Facebook"]);
    expect(filterRows(rows, "Facebook")).toHaveLength(2);
    // A channel really named "all" is its own choice, apart from every channel.
    expect(filterRows(rows, "all")).toHaveLength(1);
    expect(filterRows(rows, ALL_CHANNELS)).toHaveLength(rows.length);
  });

  it("a file with one period shows a plain note in place of the trend chart", () => {
    expect(trendPoints(tied)).toEqual([]);
    const html = page(tied);
    expect(html).toContain("needs at least two periods");
    expect(html).not.toContain("Overall score over time");
    expect(page(result)).toContain("Overall score over time");
  });

  it("the top sales channel is worked out once and said once", () => {
    const r = run([row({ channel: "A", revenue: "100" }), row({ channel: "B", revenue: "900" })]);
    const said = [
      ...raceSummary(r).lines,
      ...actionCards(r).map((c) => c.what),
      scoreReading(channelScores(r.outputs.dashboard.channels)),
    ].filter((t) => /most sales/.test(t));
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("B brought in the most sales");
    expect(actionCards(r).find((c) => c.key === "best")?.what).toContain("B");
  });

  it("the channel table names the money label and no band word is Fair or Needs work", () => {
    const html = page(result);
    expect(html).toContain(`Sales money (${result.currency})`);
    expect(html).not.toMatch(/\bFair\b|Needs work|need work/);
  });
});

describe("RACE targets editor", () => {
  it("blank boxes mean no targets, and a draft round trips", () => {
    expect(parseTargetDraft(toTargetDraft(null))).toEqual({});
    const typed = { revenue: 5000000, actRatePct: 5, roas: 4.5, nps: -10 };
    expect(parseTargetDraft(toTargetDraft(typed))).toEqual(typed);
    expect(targetsError({})).toBeNull();
    expect(targetsError(typed)).toBeNull();
  });

  it("refuses zero, negatives, percents over 100 and unreadable boxes in plain words", () => {
    expect(targetsError({ revenue: 0 })).toBe("Sales money: the target must be more than 0.");
    expect(targetsError({ reach: -5 })).toMatch(/People reached: .*more than 0/);
    expect(targetsError({ macroCvrPct: 150 })).toMatch(/Interested people who bought: .*up to 100/);
    expect(targetsError({ nps: 120 })).toMatch(/between -100 and 100/);
    expect(targetsError({ nps: 0 })).toBeNull();
    expect(targetsError(parseTargetDraft({ ...toTargetDraft(null), roas: "-" }))).toMatch(
      /Sales for each 1 spent: type a number/,
    );
  });

  it("a typed Macro-CVR percent shows as that percent, next to an actual that is a fraction", () => {
    expect(controlValue("macroCvr", 25, "target")).toBe("25.00%");
    expect(controlValue("macroCvr", 0.2974, "actual")).toBe("29.74%");
    expect(controlValue("revenue", 1234567, "target")).toBe("1,234,567");
    expect(controlValue("nps", null, "actual")).toBe("n/a");
  });

  it("typed targets run the same engine and fill the targets, with the rows unchanged", () => {
    const request = { engine: "race" as const, table: exampleTable("race"), currency: "NPR" };
    const run = (targets?: { revenue: number; actRatePct: number }) => {
      const out = runTable({
        ...request,
        asOfDate: EXAMPLE_AS_OF_DATE,
        ...(targets ? { targets } : {}),
      });
      if (out.engine !== "race") throw new Error("expected a RACE run");
      return out.result;
    };
    const plain = run();
    const typed = run({ revenue: 1_000_000_000, actRatePct: 1 });
    expect(plain.outputs.dashboard.control.every((c) => c.target === null)).toBe(true);
    const revenue = typed.outputs.dashboard.control.find((c) => c.kpi === "revenue");
    expect(revenue?.target).toBe(1_000_000_000);
    expect(revenue?.status).toBe("behind");
    const act = typed.outputs.dashboard.kpiPanel.find((k) => k.kpi === "actRate");
    expect(act?.target).toBe(0.01);
    expect(act?.vsTarget).toBe("above");
    expect(typed.outputs.summary).toEqual(plain.outputs.summary);
  });
});

describe("channelPlan", () => {
  it("lists every channel worst score first, each with a rating and a to-do", () => {
    const plan = channelPlan(result.outputs.dashboard.channels);
    expect(plan).toHaveLength(result.outputs.dashboard.channels.length);
    const scores = plan.map((p) => p.score ?? 101);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    for (const p of plan) {
      expect(["Good", "Watch", "Act"]).toContain(p.word);
      expect(p.todo.length).toBeGreaterThan(0);
      if (p.weakest === null) expect(p.todo).toMatch(/^Keep what works/);
    }
  });
});
