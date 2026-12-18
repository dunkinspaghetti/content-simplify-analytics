// The Click-to-Cash Leak Detector dashboard (wave 6.3): Owner view and Analyst view on the RACE
// engine result, built to design.md and drawn like the RFM dashboard. Charts are ECharts.

import { type ReactNode, useMemo, useState } from "react";
import { raceContract } from "../../engines/race/contract.ts";
import type {
  RaceKpiName,
  RaceRunResult,
  RaceTargets,
  TargetStatus,
} from "../../engines/race/types.ts";
import { raceTable } from "../csv-export.ts";
import { INK, SERIES } from "../echarts-theme.ts";
import { percent, ratio, score, whole, withCurrency } from "../format.ts";
import {
  RACE_COLUMN_TEXT,
  RACE_STAGE_ORDER,
  RACE_STAGE_TEXT,
  RACE_TILE_TEXT,
  ROW_STATUS_TEXT,
} from "../glossary.ts";
import { PREVIEW_ROWS, scrollRegion, visibleRows } from "../Plain.tsx";
import { type RunRequest, runTable } from "../run-table.ts";
import { BandTag, Button, Card, Kpi, Label, Notice, TD, TH } from "../shell/ui.tsx";
import { raceSummary } from "../summary.ts";
import { Chart } from "./Chart.tsx";
import { DataNotice } from "./DataNotice.tsx";
import { NextStep } from "./NextStep.tsx";
import {
  ALL_CHANNELS,
  actionCards,
  BAND_WORD,
  BLANK_TARGETS,
  type ChannelFilter,
  channelNames,
  channelPlan,
  channelScores,
  controlValue,
  filterRows,
  hasTargets,
  longDate,
  many,
  PANEL_TARGET_KPIS,
  parseTargetDraft,
  scoreReading,
  stageBars,
  stageReading,
  TARGET_FIELDS,
  type TargetDraft,
  TREND_NOTE,
  targetsError,
  toTargetDraft,
  trendPoints,
  WORD,
} from "./race-view.ts";

const th = "sticky top-0 bg-sunken px-3 py-2 font-head text-label font-semibold text-muted";
const td = "border-b border-hairline px-3 py-2 align-top";
const num = "text-right font-num tabular-nums";

const rate = (k: RaceKpiName, v: number | null) => (k === "roas" ? ratio(v) : percent(v));

const TARGET_WORD: Record<TargetStatus, "Good" | "Watch" | "Act"> = {
  met: "Good",
  close: "Watch",
  behind: "Act",
};
const TARGET_NAME = {
  revenue: "Sales money",
  reach: "People reached",
  macroCvr: "Interested people who bought",
  nps: "Customer score (NPS)",
} as const;

export function RaceDashboard({
  result: base,
  request,
  typed,
  onTyped,
  view,
  part,
  banner,
}: {
  // The run as the page first made it.
  result: RaceRunResult;
  // The request that made it, so the Analyst view can work the results out again with targets.
  request: RunRequest | null;
  // Targets typed in the Analyst view, kept by the page so a money label change keeps them.
  typed: RaceTargets | null;
  onTyped: (t: RaceTargets | null) => void;
  view: "Owner" | "Analyst";
  // Step 4 draws the dashboard, step 5 the plan, the exports and the AI prompt.
  part: "dashboard" | "next";
  banner?: ReactNode;
}) {
  // The typing boxes live here, so they survive a switch between Owner and Analyst.
  const [draft, setDraft] = useState<TargetDraft>(() => toTargetDraft(typed));
  const result = useMemo(() => {
    if (!typed || !request) return base;
    const rerun = runTable({
      ...request,
      asOfDate: base.asOfDate,
      currency: base.currency,
      targets: typed,
    });
    return rerun.engine === "race" ? rerun.result : base;
  }, [typed, request, base]);
  const { summary, dashboard, rows } = result.outputs;
  const m = (n: number) => withCurrency(result.currency, n);
  const plain = raceSummary(result);
  const bars = useMemo(() => stageBars(dashboard.funnel), [dashboard]);
  const channels = useMemo(() => channelScores(dashboard.channels), [dashboard]);
  const cards = useMemo(() => actionCards(result), [result]);
  const kpi = (k: RaceKpiName) => dashboard.kpiPanel.find((p) => p.kpi === k);
  const bandOf = (k: RaceKpiName) => {
    const b = kpi(k)?.band;
    return b ? WORD[b] : undefined;
  };
  const reach = dashboard.funnel.find((s) => s.stage === "reach");

  const stageOption = useMemo(
    () => ({
      grid: { left: 200, right: 56, top: 8, bottom: 24 },
      xAxis: { type: "value", axisLabel: { formatter: (v: number) => `${Math.round(v * 100)}%` } },
      yAxis: { type: "category", inverse: true, data: bars.map((b) => b.label) },
      tooltip: { trigger: "item", valueFormatter: (v: number) => percent(v) },
      series: [
        {
          type: "bar",
          data: bars.map((b) => ({
            value: b.rate,
            label: { show: true, position: "right", color: INK, formatter: () => percent(b.rate) },
          })),
          itemStyle: { color: SERIES[0] },
          barCategoryGap: 10,
        },
      ],
    }),
    [bars],
  );

  const channelOption = useMemo(
    () => ({
      grid: { left: 150, right: 56, top: 8, bottom: 24 },
      xAxis: { type: "value", min: 0, max: 100 },
      yAxis: { type: "category", inverse: true, data: channels.map((c) => c.channel) },
      tooltip: { trigger: "item", valueFormatter: (v: number) => `${score(v)} of 100` },
      series: [
        {
          type: "bar",
          data: channels.map((c) => ({
            value: c.score,
            label: { show: true, position: "right", color: INK, formatter: () => score(c.score) },
          })),
          itemStyle: { color: SERIES[0] },
          barCategoryGap: 10,
        },
      ],
    }),
    [channels],
  );

  if (part === "next")
    return (
      <NextStep
        planTitle="Plan by channel"
        plan={<Plan channels={dashboard.channels} />}
        table={raceTable(rows)}
        fileBase={`race-results-${result.asOfDate}`}
        sheetName="Race results"
        summary={raceContract.promptSummary(result)}
        includesNames={true}
      />
    );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Label>Step 4 of 5 · {view} view</Label>
        <h1
          data-step-heading
          tabIndex={-1}
          className="mt-2 font-title text-page-title font-semibold outline-none"
        >
          Your marketing
        </h1>
        <p className="mt-2 text-ink-2">
          {summary.totalReady} of {result.inputRowCount} rows used as of {longDate(result.asOfDate)}
          . Money in {result.currency}.
        </p>
      </div>

      {banner}

      <section
        aria-labelledby="summary-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="summary-heading" className="font-head text-section font-semibold">
          {plain.headline}
        </h2>
        <ul className="mt-2 list-disc pl-5 text-ink-2">
          {plain.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      {typed && (
        <Notice kind="info" title="Using your targets">
          The Against your targets table uses the targets you typed in the Analyst view. Press Clear
          targets there to remove them.
        </Notice>
      )}

      <DataNotice warnings={result.warnings} />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Kpi
          hero
          label="Overall marketing score"
          value={summary.avgHealthScore === null ? "n/a" : `${score(summary.avgHealthScore)}`}
          meaning={`Out of 100. ${many(summary.countHealthy, "row")} good, ${summary.countMonitor} watch, ${summary.countCritical} act.`}
        />
        <Kpi
          label="Sales money"
          value={m(summary.totalRevenue)}
          meaning={
            summary.totalAdSpend > 0
              ? `From ${m(summary.totalAdSpend)} spent on ads.`
              : "No ad spend was in your file."
          }
        />
        <Kpi
          label="Sales for each 1 spent"
          value={ratio(summary.roas)}
          meaning={RACE_TILE_TEXT.roas.good}
          band={bandOf("roas")}
        />
        <Kpi
          label="People reached"
          value={whole(summary.totalReach)}
          meaning={
            reach?.value == null
              ? "How many people saw your marketing."
              : `About ${whole(reach.value)} for each row.`
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Chart
          title="How each step is doing"
          reading={stageReading(bars)}
          option={stageOption}
          table={{
            head: ["Step", "Rate", "Rating"],
            rows: bars.map((b) => [
              RACE_STAGE_TEXT[b.stage].plain,
              percent(b.rate),
              b.band ? BAND_WORD[b.band] : "No rating",
            ]),
          }}
        />
        <Chart
          title="Marketing score for each channel"
          reading={scoreReading(channels)}
          option={channelOption}
          table={{
            head: ["Channel", "Score out of 100"],
            rows: channels.map((c) => [c.channel, score(c.score)]),
          }}
        />
      </div>

      <section aria-labelledby="steps-heading">
        <h2 id="steps-heading" className="mb-4 font-head text-section font-semibold">
          Your five measures
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:grid-cols-5">
          {dashboard.kpiPanel.map((k) => (
            <Kpi
              key={k.kpi}
              label={RACE_TILE_TEXT[k.kpi].plain}
              value={rate(k.kpi, k.value)}
              meaning={RACE_TILE_TEXT[k.kpi].good}
              band={bandOf(k.kpi)}
            />
          ))}
        </div>
      </section>

      {cards.length > 0 && (
        <section aria-labelledby="todo-heading">
          <h2 id="todo-heading" className="mb-4 font-head text-section font-semibold">
            What to do first
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {cards.map((c) => (
              <article
                key={c.key}
                className="flex flex-col gap-3 rounded-card border border-hairline bg-card shadow-card p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <BandTag word={c.word} />
                  <Label as="span">{c.title}</Label>
                </div>
                <p>{c.what}</p>
                <p className="font-head text-small font-semibold">{c.todo}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {view === "Analyst" ? (
        <Analyst
          result={result}
          canApply={request !== null}
          draft={draft}
          setDraft={setDraft}
          onApply={onTyped}
        />
      ) : (
        <p className="text-small text-muted print:hidden">
          The channel table, the targets and the row by row table are in the Analyst view. Switch to
          it at the top of the page.
        </p>
      )}

      <p className="hidden text-small text-muted print:block">
        Prepared with Content Simplify Analytics.
      </p>
    </div>
  );
}

// The plan, one row per channel, worst score first.
function Plan({ channels }: { channels: RaceRunResult["outputs"]["dashboard"]["channels"] }) {
  const rows = channelPlan(channels);
  if (rows.length === 0) return <p className="text-ink-2">There are no channels to plan for.</p>;
  return (
    <div
      {...scrollRegion("Channel plan table")}
      className="max-h-[420px] overflow-auto print:max-h-none print:overflow-visible"
    >
      <table className="w-full text-table">
        <thead>
          <tr>
            <th className={TH}>Channel</th>
            <th className={`${TH} text-right`}>Score</th>
            <th className={TH}>Rating</th>
            <th className={TH}>Weakest measure</th>
            <th className={TH}>What to do</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.channel}>
              <td className={TD}>{p.channel}</td>
              <td className={`${TD} ${num}`}>{p.score === null ? "n/a" : score(p.score)}</td>
              <td className={TD}>
                <BandTag word={p.word} />
              </td>
              <td className={TD}>{p.weakest ? RACE_TILE_TEXT[p.weakest].plain : "None"}</td>
              <td className={TD}>{p.todo}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Analyst({
  result,
  canApply,
  draft,
  setDraft,
  onApply,
}: {
  result: RaceRunResult;
  canApply: boolean;
  draft: TargetDraft;
  setDraft: (d: TargetDraft) => void;
  onApply: (t: RaceTargets | null) => void;
}) {
  const { rows, dashboard } = result.outputs;
  const [channel, setChannel] = useState<ChannelFilter>(ALL_CHANNELS);
  const [showAll, setShowAll] = useState(false);
  const names = useMemo(() => channelNames(rows), [rows]);
  const list = filterRows(rows, channel);
  const shown = visibleRows(list, showAll);
  const trend = useMemo(() => trendPoints(result), [result]);
  const targeted = dashboard.control.filter((c) => c.target !== null);
  const panelTargeted = dashboard.kpiPanel.filter(
    (k) => PANEL_TARGET_KPIS.includes(k.kpi) && k.target !== null,
  );
  const error = targetsError(parseTargetDraft(draft));
  const money = (u: string) => (u === "money" ? result.currency : u);

  const trendOption = useMemo(
    () => ({
      grid: { left: 48, right: 16, top: 16, bottom: 32 },
      xAxis: { type: "category", data: trend.map((p) => p.period) },
      yAxis: { type: "value", min: 0, max: 100 },
      tooltip: { trigger: "axis", valueFormatter: (v: number) => `${score(v)} of 100` },
      series: [
        {
          type: "line",
          data: trend.map((p) => p.score),
          itemStyle: { color: SERIES[0] },
          lineStyle: { color: SERIES[0] },
        },
      ],
    }),
    [trend],
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 border-y border-hairline py-4 print:hidden">
        <Label as="span">Analyst view</Label>
        <label className="ml-auto flex items-center gap-2">
          <Label as="span">Channel</Label>
          <select
            aria-label="Channel"
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value);
              setShowAll(false);
            }}
            className="h-8 rounded-sm border border-edge bg-card px-2 text-small"
          >
            <option value={ALL_CHANNELS}>All channels</option>
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      <h2 className="sr-only">Trend and channel table</h2>
      {trend.length === 0 ? (
        <p className="text-ink-2">{TREND_NOTE}</p>
      ) : (
        <Chart
          title="Overall score over time"
          reading={`From ${trend[0]?.period} to ${trend[trend.length - 1]?.period}. A full line would be 100 out of 100.`}
          option={trendOption}
          height={240}
          table={{
            head: ["Period", "Score out of 100"],
            rows: trend.map((p) => [p.period, score(p.score)]),
          }}
        />
      )}

      <section
        aria-labelledby="channels-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="channels-heading" className="font-head text-section font-semibold">
          Channel by channel
        </h2>
        <div
          {...scrollRegion("Channel table")}
          className="mt-4 max-h-[420px] overflow-auto print:max-h-none print:overflow-visible"
        >
          <table className="w-full text-table">
            <thead>
              <tr>
                {[
                  "Channel",
                  "People reached",
                  "Responded",
                  "Interested",
                  "Bought",
                  "Sales per 1 spent",
                  "Came back",
                  `Sales money (${result.currency})`,
                  "Score",
                ].map((h, i) => (
                  <th key={h} className={`${th} ${i ? "text-right" : "text-left"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dashboard.channels.map((c) => (
                <tr key={c.channel}>
                  <td className={td}>{c.channel}</td>
                  <td className={`${td} ${num}`}>{whole(c.totalReach)}</td>
                  <td className={`${td} ${num}`}>{percent(c.actRate)}</td>
                  <td className={`${td} ${num}`}>{percent(c.microCvr)}</td>
                  <td className={`${td} ${num}`}>{percent(c.macroCvr)}</td>
                  <td className={`${td} ${num}`}>{ratio(c.roas)}</td>
                  <td className={`${td} ${num}`}>{percent(c.loyaltyRate)}</td>
                  <td className={`${td} ${num}`}>{whole(c.totalRevenue)}</td>
                  <td className={`${td} ${num}`}>{score(c.avgHealthScore)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Card title="Against your targets">
        {targeted.length + panelTargeted.length === 0 ? (
          <p className="text-ink-2">No targets were set for this run.</p>
        ) : (
          <table className="w-full text-table">
            <thead>
              <tr>
                <th className={`${th} text-left`}>Measure</th>
                <th className={`${th} text-right`}>Target</th>
                <th className={`${th} text-right`}>Now</th>
                <th className={`${th} text-left`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {targeted.map((c) => {
                return (
                  <tr key={c.kpi}>
                    <td className={td}>{TARGET_NAME[c.kpi]}</td>
                    <td className={`${td} ${num}`}>{controlValue(c.kpi, c.target, "target")}</td>
                    <td className={`${td} ${num}`}>{controlValue(c.kpi, c.actual, "actual")}</td>
                    <td className={td}>
                      <BandTag word={TARGET_WORD[c.status]} />
                    </td>
                  </tr>
                );
              })}
              {panelTargeted.map((k) => (
                <tr key={k.kpi}>
                  <td className={td}>{RACE_TILE_TEXT[k.kpi].plain}</td>
                  <td className={`${td} ${num}`}>{rate(k.kpi, k.target)}</td>
                  <td className={`${td} ${num}`}>{rate(k.kpi, k.value)}</td>
                  <td className={td}>
                    {k.vsTarget ? (
                      <BandTag word={k.vsTarget === "above" ? "Good" : "Act"} />
                    ) : (
                      <span className="text-muted">n/a</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="mt-6 border-t border-hairline pt-4 print:hidden">
          <h3 className="font-head text-label font-semibold text-muted">Set your targets</h3>
          <p className="mt-2 text-small text-ink-2">
            This is optional. Type what you aim for and press Apply targets. Leave a box empty to
            set no target for it. Percent boxes take a number up to 100, so 5 means 5 in 100.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            {TARGET_FIELDS.map((f) => (
              <label key={f.key} className="flex flex-col gap-1">
                <span className="text-small text-ink-2">
                  {f.label} ({money(f.unit)})
                </span>
                <input
                  type="number"
                  step="any"
                  aria-label={`${f.label} target (${money(f.unit)})`}
                  aria-invalid={error !== null}
                  aria-describedby={error === null ? undefined : "target-error"}
                  value={draft[f.key]}
                  onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  className="h-9 w-32 rounded-sm border border-edge bg-card px-2 text-right font-num tabular-nums"
                />
              </label>
            ))}
            <div className="flex gap-4 pb-1">
              <Button
                disabled={!canApply || error !== null}
                onClick={() => {
                  const t = parseTargetDraft(draft);
                  onApply(hasTargets(t) ? t : null);
                }}
              >
                Apply targets
              </Button>
              <Button
                kind="text"
                onClick={() => {
                  setDraft({ ...BLANK_TARGETS });
                  onApply(null);
                }}
              >
                Clear targets
              </Button>
            </div>
          </div>
          <p id="target-error" role="status" className="mt-2 text-small text-act-fg">
            {error}
          </p>
        </div>
      </Card>

      <section
        aria-labelledby="rows-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="rows-heading" className="font-head text-section font-semibold">
          Row by row ({list.length})
        </h2>
        {channel !== ALL_CHANNELS && (
          <p className="mt-2 hidden text-ink-2 print:block">Channel: {channel}</p>
        )}
        {list.length === 0 ? (
          <p className="mt-4 text-ink-2">No rows for this channel.</p>
        ) : (
          <div
            {...scrollRegion("Row table")}
            className="mt-4 max-h-[560px] overflow-auto print:max-h-none print:overflow-visible"
          >
            <table className="w-full text-table">
              <thead>
                <tr>
                  {(
                    [
                      "row",
                      "period",
                      "channel",
                      "reach",
                      "actRate",
                      "microCvr",
                      "macroCvr",
                      "roas",
                      "loyaltyRate",
                      "health",
                      "rowHealth",
                      "data",
                    ] as const
                  ).map((id, i) => (
                    <th
                      key={id}
                      className={`${th} ${i > 2 && i < 10 ? "text-right" : "text-left"}`}
                    >
                      {RACE_COLUMN_TEXT[id].plain}
                      <span className="block font-normal normal-case text-muted">
                        {RACE_COLUMN_TEXT[id].short}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.sourceRow}>
                    <td className={`${td} font-num`}>{r.sourceRow}</td>
                    <td className={td}>{r.period}</td>
                    <td className={td}>{r.channel}</td>
                    <td className={`${td} ${num}`}>{whole(r.reach)}</td>
                    <td className={`${td} ${num}`}>{percent(r.actRate)}</td>
                    <td className={`${td} ${num}`}>{percent(r.microCvr)}</td>
                    <td className={`${td} ${num}`}>{percent(r.macroCvr)}</td>
                    <td className={`${td} ${num}`}>{ratio(r.roas)}</td>
                    <td className={`${td} ${num}`}>{percent(r.loyaltyRate)}</td>
                    <td className={`${td} ${num}`}>{score(r.healthScore)}</td>
                    <td className={td}>
                      {r.rowHealth ? (
                        <BandTag word={WORD[r.rowHealth]} />
                      ) : (
                        <span className="text-muted">No rating</span>
                      )}
                    </td>
                    <td className={td}>
                      {ROW_STATUS_TEXT[r.cleanedFlag].plain}
                      {r.flagReasons.length > 0 && (
                        <span className="block text-small text-muted">
                          {r.flagReasons.join("; ")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.length > PREVIEW_ROWS && (
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <p className="text-small text-ink-2">
              Showing {shown.length} of {list.length} rows.
              {shown.length < list.length ? " The CSV file has all of them." : ""}
            </p>
            <span className="print:hidden">
              <Button kind="secondary" onClick={() => setShowAll(!showAll)}>
                {showAll ? `Show the first ${PREVIEW_ROWS} only` : `Show all ${list.length} rows`}
              </Button>
            </span>
          </div>
        )}
      </section>

      <Card title="How the scores work">
        <div className="grid grid-cols-1 gap-6 text-small text-ink-2 lg:grid-cols-2">
          <div>
            <p>
              Your marketing has four steps:{" "}
              {RACE_STAGE_ORDER.map((id) => RACE_STAGE_TEXT[id].plain.toLowerCase()).join(
                ", then ",
              )}
              . Each rate adds up all the rows that were used, so a big row counts more than a small
              one.
            </p>
            <p className="mt-3">
              The overall score adds up five measures. Each one scores 20 if Good, 10 if Watch and 0
              if Act, so 100 means all five are good. A row with a problem, such as a missing
              number, is left out and shown with its reason.
            </p>
            <p className="mt-3">Reach is a count and has no rating of its own.</p>
          </div>
          <dl className="m-0 [&_dd]:m-0">
            {RACE_STAGE_ORDER.map((s) => (
              <div key={s} className="border-b border-hairline py-2 first:pt-0">
                <dt className="font-head font-semibold text-ink">
                  {RACE_STAGE_TEXT[s].plain}{" "}
                  <span className="font-normal text-muted">{RACE_STAGE_TEXT[s].original}</span>
                </dt>
                <dd>{RACE_STAGE_TEXT[s].meaning}</dd>
                <dd className="text-muted">{RACE_STAGE_TEXT[s].good}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>
    </>
  );
}
