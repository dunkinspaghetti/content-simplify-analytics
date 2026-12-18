// The Growth Engine (wave 6.5): Owner view and Analyst view on the AARRR-RARRA engine result, built
// to design.md and drawn like the other dashboards. Charts are ECharts.

import { type ReactNode, useMemo, useState } from "react";
import { RATED_STAGES } from "../../engines/aarrr-rarra/constants.ts";
import { aarrrContract } from "../../engines/aarrr-rarra/contract.ts";
import type { AarrrRunResult } from "../../engines/aarrr-rarra/types.ts";
import { aarrrTable } from "../csv-export.ts";
import { INK, MUTED, SERIES } from "../echarts-theme.ts";
import { percent, whole, withCurrency } from "../format.ts";
import {
  AARRR_HOW_TO_READ,
  AARRR_STAGE_TEXT,
  AARRR_STAGE_TODO,
  AARRR_TILE_TEXT,
} from "../glossary.ts";
import { PREVIEW_ROWS, scrollRegion, visibleRows } from "../Plain.tsx";
import { BandTag, Button, Card, Kpi, Label, Notice, TD, TH } from "../shell/ui.tsx";
import { aarrrSummary } from "../summary.ts";
import {
  actionCards,
  BAND_WORD,
  channelBars,
  channelReading,
  FUNNEL_LABEL,
  filterRows,
  flagCounts,
  focusMeaning,
  focusValue,
  lineText,
  longDate,
  orderFor,
  periodLabel,
  retentionReading,
  retentionSeries,
  revenueMeaning,
  revenueReading,
  revenueSeries,
  type StateFilter,
  stageBars,
  stageReading,
  stageRows,
  trendLines,
  type ViewChoice,
  type WeakFilter,
  weakestMeaning,
  weakestValue,
} from "./aarrr-view.ts";
import { Chart } from "./Chart.tsx";
import { DataNotice } from "./DataNotice.tsx";
import { NextStep } from "./NextStep.tsx";

const th = "sticky top-0 bg-sunken px-3 py-2 font-head text-label font-semibold text-muted";
const td = "border-b border-hairline px-3 py-2 align-top";
const num = "text-right font-num tabular-nums";

// A horizontal bar chart: one category per bar, value labels at the end.
function barOption(
  labels: string[],
  values: number[],
  format: (v: number) => string,
  axis: { min?: number; max?: number },
  // A band word per bar, written after its value (design.md: bands always carry their word).
  words?: string[],
) {
  return {
    grid: { left: 190, right: 96, top: 8, bottom: 24 },
    xAxis: { type: "value", ...axis },
    yAxis: { type: "category", inverse: true, data: labels },
    tooltip: { trigger: "item", valueFormatter: format },
    series: [
      {
        type: "bar",
        data: values.map((value, i) => ({
          value,
          label: {
            show: true,
            position: "right",
            color: INK,
            formatter: () => (words?.[i] ? `${format(value)}  ${words[i]}` : format(value)),
          },
        })),
        itemStyle: { color: SERIES[0] },
        barCategoryGap: 10,
      },
    ],
  };
}

// A line over the months. A second flat dashed line can mark a level to read it against.
function lineOption(
  labels: string[],
  values: (number | null)[],
  format: (v: number) => string,
  mark?: { name: string; value: number },
) {
  return {
    grid: { left: 56, right: 16, top: mark ? 36 : 16, bottom: 32 },
    legend: mark ? { top: 0 } : undefined,
    xAxis: { type: "category", data: labels },
    yAxis: { type: "value", min: 0 },
    tooltip: { trigger: "axis", valueFormatter: (v: number) => format(v) },
    series: [
      {
        name: "Your figure",
        type: "line",
        data: values,
        itemStyle: { color: SERIES[0] },
        lineStyle: { color: SERIES[0] },
      },
      ...(mark
        ? [
            {
              name: mark.name,
              type: "line",
              data: labels.map(() => mark.value),
              symbol: "none",
              itemStyle: { color: MUTED },
              lineStyle: { color: MUTED, type: "dashed", width: 1 },
            },
          ]
        : []),
    ],
  };
}

export function AarrrDashboard({
  result,
  view,
  part,
  banner,
}: {
  result: AarrrRunResult;
  view: "Owner" | "Analyst";
  // Step 4 draws the dashboard, step 5 the plan, the exports and the AI prompt.
  part: "dashboard" | "next";
  banner?: ReactNode;
}) {
  const { rows, figures: f } = result.outputs;
  const cur = result.currency;
  const plain = aarrrSummary(result);
  const cards = useMemo(() => actionCards(result), [result]);
  const stages = useMemo(() => stageBars(f), [f]);
  const revenue = useMemo(() => revenueSeries(f), [f]);
  const retention = useMemo(() => retentionSeries(f), [f]);
  const channels = useMemo(() => channelBars(f), [f]);
  const trends = useMemo(() => trendLines(f, cur), [f, cur]);
  const empty = f.rowsReady === 0;

  const stageOption = useMemo(
    () =>
      barOption(
        stages.map((b) => b.label),
        stages.map((b) => b.value),
        (v) => percent(v / 100, 1),
        { min: 0, max: 100 },
        stages.map((b) => (b.band ? BAND_WORD[b.band] : "")),
      ),
    [stages],
  );
  const revenueOption = useMemo(
    () => lineOption(revenue.labels, revenue.values, (v) => withCurrency(cur, v)),
    [revenue, cur],
  );
  const retentionOption = useMemo(
    () =>
      lineOption(retention.labels, retention.values, (v) => percent(v / 100, 1), {
        name: `${percent(f.rarra.retentionFrom, 0)} line`,
        value: f.rarra.retentionFrom * 100,
      }),
    [retention, f.rarra.retentionFrom],
  );
  const channelOption = useMemo(
    () =>
      barOption(
        channels.map((b) => b.label),
        channels.map((b) => b.value),
        (v) => percent(v / 100, 0),
        { min: 0, max: 100 },
      ),
    [channels],
  );

  if (part === "next")
    return (
      <NextStep
        planTitle="Plan by stage"
        plan={<Plan result={result} />}
        table={aarrrTable(rows)}
        fileBase={`growth-results-${result.asOfDate}`}
        sheetName="Growth results"
        summary={aarrrContract.promptSummary(result)}
        includesNames={false}
      />
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Label>Step 4 of 5 · {view} view</Label>
          <h1
            data-step-heading
            tabIndex={-1}
            className="mt-2 font-title text-page-title font-semibold outline-none"
          >
            Which stage of growth holds you back
          </h1>
          <p className="mt-2 text-ink-2">
            {whole(f.rowsReady)} of {whole(result.inputRowCount)} rows used, as of{" "}
            {longDate(result.asOfDate)}.
          </p>
        </div>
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

      <DataNotice warnings={result.warnings} />

      {empty ? (
        <Notice kind="info" title="Nothing to show">
          No row is complete, so there are no figures. Every row needs a date, New Users, Activated,
          Retained, Paying and Revenue. Press Start again and check your file.
        </Notice>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            <Kpi
              hero
              label={AARRR_TILE_TEXT.health.plain}
              value={f.health.score === null ? "n/a" : `${f.health.score} out of 100`}
              meaning={AARRR_TILE_TEXT.health.good}
              band={f.health.band ? BAND_WORD[f.health.band] : undefined}
            />
            <Kpi
              label={AARRR_TILE_TEXT.weakest.plain}
              value={weakestValue(f)}
              meaning={weakestMeaning(f)}
            />
            <Kpi
              label={AARRR_TILE_TEXT.revenue.plain}
              value={withCurrency(cur, f.revenueByPeriod.latestRevenue)}
              meaning={revenueMeaning(f, cur)}
            />
            <Kpi
              label={AARRR_TILE_TEXT.focus.plain}
              value={focusValue(f.rarra)}
              meaning={focusMeaning(f.rarra)}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Chart
              title="How each stage scores"
              reading={stageReading(f)}
              option={stageOption}
              table={{
                head: ["Stage", "Rate", "Rating", "What is Good"],
                rows: stages.map((b) => [
                  b.label,
                  percent(b.value / 100, 1),
                  b.band ? BAND_WORD[b.band] : "n/a",
                  lineText(b.stage),
                ]),
              }}
            />
            <Chart
              title="Money by month"
              reading={revenueReading(f, cur)}
              option={revenueOption}
              table={{
                head: ["Month", `Revenue (${cur})`],
                rows: revenue.labels.map((l, i) => [l, whole(revenue.values[i] ?? null)]),
              }}
            />
            <Chart
              title="Share of started users who stay, by month"
              reading={retentionReading(f)}
              option={retentionOption}
              table={{
                head: ["Month", "Retention"],
                rows: retention.labels.map((l, i) => [
                  l,
                  percent(
                    retention.values[i] == null ? null : (retention.values[i] as number) / 100,
                    1,
                  ),
                ]),
              }}
            />
            {channels.length > 0 ? (
              <Chart
                title="Share of started users who stay, by channel"
                reading={channelReading(f)}
                option={channelOption}
                table={{
                  head: ["Channel", "New users", "Retention"],
                  rows: channels.map((b) => [
                    b.label,
                    whole(b.newUsers),
                    percent(b.value / 100, 1),
                  ]),
                }}
              />
            ) : (
              <Card title="Share of started users who stay, by channel">
                <p className="text-ink-2">{channelReading(f)}</p>
              </Card>
            )}
          </div>

          <section aria-labelledby="trend-heading">
            <h2 id="trend-heading" className="mb-4 font-head text-section font-semibold">
              Which way things are moving
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {trends.map((t) => (
                <Kpi key={t.metric} label={t.label} value={t.value} meaning={t.meaning} />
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
                    <div>
                      <BandTag word={c.word} />
                    </div>
                    <h3 className="font-head text-chart-title font-semibold">{c.title}</h3>
                    <p>{c.what}</p>
                    <p className="font-head text-small font-semibold">{c.todo}</p>
                    <p className="mt-auto text-small text-muted">{c.rests}</p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {view === "Analyst" ? (
        <Analyst result={result} />
      ) : (
        <p className="text-small text-muted print:hidden">
          The stage table, the month table, the channel table, the data check and the row by row
          table are in the Analyst view. Switch to it at the top of the page.
        </p>
      )}

      <p className="hidden text-small text-muted print:block">
        Prepared with Content Simplify Analytics.
      </p>
    </div>
  );
}

// The action plan, one row per rated stage, the weakest first.
function Plan({ result }: { result: AarrrRunResult }) {
  const f = result.outputs.figures;
  if (f.rowsReady === 0)
    return <p className="text-ink-2">No row is complete, so there is no plan.</p>;
  const stages = RATED_STAGES.filter((s) => f.stages[s].rate !== null).sort(
    (a, b) => Number(b === f.weakestStage) - Number(a === f.weakestStage),
  );
  return (
    <div
      {...scrollRegion("Action plan table")}
      className="max-h-[420px] overflow-auto print:max-h-none print:overflow-visible"
    >
      <table className="w-full text-table">
        <thead>
          <tr>
            <th className={TH}>Stage</th>
            <th className={`${TH} text-right`}>Rate</th>
            <th className={TH}>Rating</th>
            <th className={TH}>What to do</th>
            <th className={TH}>Order</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((s) => {
            const st = f.stages[s];
            return (
              <tr key={s}>
                <td className={TD}>
                  {AARRR_STAGE_TEXT[s].plain}
                  <span className="block text-small text-muted">{lineText(s)}</span>
                </td>
                <td className={`${TD} ${num}`}>{percent(st.rate, 1)}</td>
                <td className={TD}>{st.band ? <BandTag word={BAND_WORD[st.band]} /> : "n/a"}</td>
                <td className={TD}>{AARRR_STAGE_TODO[s]}</td>
                <td className={TD}>{s === f.weakestStage ? "First" : "Then"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Analyst({ result }: { result: AarrrRunResult }) {
  const { rows, figures: f } = result.outputs;
  const cur = result.currency;
  const [choice, setChoice] = useState<ViewChoice>("auto");
  const [state, setState] = useState<StateFilter>("");
  const [weakest, setWeakest] = useState<WeakFilter>("");
  const [showAll, setShowAll] = useState(false);
  const list = filterRows(rows, state, weakest);
  const shown = visibleRows(list, showAll);
  const flags = flagCounts(rows);
  const order = orderFor(f.rarra, choice);
  const table = stageRows(f, order, cur);
  const rev = f.revenueByPeriod;

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 border-y border-hairline py-4 print:hidden">
        <Label as="span">Analyst view</Label>
        <label className="ml-auto flex items-center gap-2">
          <Label as="span">Stage order</Label>
          <select
            aria-label="Stage order"
            value={choice}
            onChange={(e) => setChoice(e.target.value as ViewChoice)}
            className="h-8 rounded-sm border border-edge bg-card px-2 text-small"
          >
            <option value="auto">
              Automatic ({f.rarra.viewUsed === "rarra" ? "RARRA" : "AARRR"})
            </option>
            <option value="aarrr">AARRR: win users first</option>
            <option value="rarra">RARRA: keep users first</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <Label as="span">Data</Label>
          <select
            aria-label="Data"
            value={state}
            onChange={(e) => {
              setState(e.target.value as StateFilter);
              setShowAll(false);
            }}
            className="h-8 rounded-sm border border-edge bg-card px-2 text-small"
          >
            <option value="">All rows</option>
            <option value="ready">Used</option>
            <option value="partial">Too recent</option>
            <option value="flagged">Left out</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <Label as="span">Weakest stage</Label>
          <select
            aria-label="Weakest stage"
            value={weakest}
            onChange={(e) => {
              setWeakest(e.target.value as WeakFilter);
              setShowAll(false);
            }}
            className="h-8 rounded-sm border border-edge bg-card px-2 text-small"
          >
            <option value="">Any stage</option>
            {RATED_STAGES.map((s) => (
              <option key={s} value={s}>
                {AARRR_STAGE_TEXT[s].plain}
              </option>
            ))}
          </select>
        </label>
      </div>

      <h2 className="sr-only">Stage, month and channel tables</h2>
      <section
        aria-labelledby="stages-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="stages-heading" className="font-head text-section font-semibold">
          Stage by stage
        </h2>
        <div {...scrollRegion("Stage table")} className="mt-4 overflow-auto">
          <table className="w-full text-table">
            <thead>
              <tr>
                {["Stage", "Measure", "Figure", "Rating", "Weakest in", "What is Good"].map(
                  (h, i) => (
                    <th
                      key={h}
                      className={`${th} ${i === 2 || i === 4 ? "text-right" : "text-left"}`}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {table.map((r) => (
                <tr key={`${r.stage}-${r.measure}`}>
                  <td className={td}>{FUNNEL_LABEL[r.stage]}</td>
                  <td className={td}>{r.measure}</td>
                  <td className={`${td} ${num}`}>{r.value}</td>
                  <td className={td}>{r.band ? <BandTag word={BAND_WORD[r.band]} /> : ""}</td>
                  <td className={`${td} ${num}`}>{r.weak}</td>
                  <td className={`${td} text-ink-2`}>{r.line}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-small text-ink-2">
          Health: {f.health.score ?? "n/a"} out of 100. {whole(f.health.counts.healthy)} cohort rows
          score Good (70 or more), {whole(f.health.counts.monitor)} Watch (40 to 69) and{" "}
          {whole(f.health.counts.critical)} Act (under 40). The stage order changes this table only,
          not any figure.
        </p>
      </section>

      <section
        aria-labelledby="months-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="months-heading" className="font-head text-section font-semibold">
          Month by month
        </h2>
        <div {...scrollRegion("Month table")} className="mt-4 overflow-auto">
          <table className="w-full text-table">
            <thead>
              <tr>
                {[
                  "Month",
                  "New users",
                  "Getting started",
                  "Staying",
                  "Spreading the word",
                  "Paying",
                  "Money per paying user",
                ].map((h, i) => (
                  <th key={h} className={`${th} ${i ? "text-right" : "text-left"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {f.cohorts.map((c) => (
                <tr key={c.period}>
                  <td className={td}>{periodLabel(c.period)}</td>
                  <td className={`${td} ${num}`}>{whole(c.size)}</td>
                  <td className={`${td} ${num}`}>{percent(c.activation, 1)}</td>
                  <td className={`${td} ${num}`}>
                    {c.retentionState === "notMeasured"
                      ? "not yet measured"
                      : percent(c.retention, 1)}
                  </td>
                  <td className={`${td} ${num}`}>{percent(c.referral, 1)}</td>
                  <td className={`${td} ${num}`}>{percent(c.monetization, 1)}</td>
                  <td className={`${td} ${num}`}>{withCurrency(cur, c.arpu)}</td>
                </tr>
              ))}
              {f.cohortTotal && (
                <tr>
                  <td className={`${td} font-semibold`}>All months</td>
                  <td className={`${td} ${num}`}>{whole(f.cohortTotal.size)}</td>
                  <td className={`${td} ${num}`}>{percent(f.cohortTotal.activation, 1)}</td>
                  <td className={`${td} ${num}`}>{percent(f.cohortTotal.retention, 1)}</td>
                  <td className={`${td} ${num}`}>{percent(f.cohortTotal.referral, 1)}</td>
                  <td className={`${td} ${num}`}>{percent(f.cohortTotal.monetization, 1)}</td>
                  <td className={`${td} ${num}`}>{withCurrency(cur, f.cohortTotal.arpu)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-small text-ink-2">
          {rev.latestPeriod && rev.priorPeriod
            ? `Revenue went from ${withCurrency(cur, rev.priorRevenue)} in ${periodLabel(rev.priorPeriod)} to ${withCurrency(cur, rev.latestRevenue)} in ${periodLabel(rev.latestPeriod)}. `
            : ""}
          Each month's figure is the total over the total of its rows. Only the retention count the
          file holds is shown, so there is no curve for later months.
        </p>
      </section>

      <Card title="By channel">
        {f.channels.length === 0 ? (
          <p className="text-ink-2">No channel in the used rows.</p>
        ) : (
          <div {...scrollRegion("Channel table")} className="overflow-auto">
            <table className="w-full text-table">
              <thead>
                <tr>
                  {[
                    "Channel",
                    "Rows",
                    "New users",
                    "Getting started",
                    "Staying",
                    "Paying",
                    `Revenue (${cur})`,
                    "Money per paying user",
                  ].map((h, i) => (
                    <th key={h} className={`${th} ${i ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {f.channels.map((c) => (
                  <tr key={c.channel}>
                    <td className={td}>{c.channel}</td>
                    <td className={`${td} ${num}`}>{whole(c.rows)}</td>
                    <td className={`${td} ${num}`}>{whole(c.newUsers)}</td>
                    <td className={`${td} ${num}`}>{percent(c.activation, 1)}</td>
                    <td className={`${td} ${num}`}>{percent(c.retention, 1)}</td>
                    <td className={`${td} ${num}`}>{percent(c.monetization, 1)}</td>
                    <td className={`${td} ${num}`}>{whole(c.revenue)}</td>
                    <td className={`${td} ${num}`}>{withCurrency(cur, c.arpu)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-small text-ink-2">
          Channels are read as you typed them, ignoring capitals and spaces at the ends. A channel
          with only a few rows is a thin base, so read its figures with care.
        </p>
      </Card>

      <Card title="Rows left out">
        {f.rowsFlagged === 0 && f.rowsPartial === 0 ? (
          <p className="text-ink-2">Every row was complete and counted.</p>
        ) : (
          <>
            <p className="mb-3 text-small text-ink-2">
              {whole(f.rowsFlagged)} flagged and {whole(f.rowsPartial)} too recent of{" "}
              {whole(result.inputRowCount)} rows are not in any figure. The row table below shows
              which ones and why.
            </p>
            {flags.length > 0 && (
              <ul className="list-disc pl-5">
                {flags.map(([reason, n]) => (
                  <li key={reason}>
                    {reason}: {whole(n)}
                  </li>
                ))}
              </ul>
            )}
            {f.rowsPartial > 0 && (
              <p className="mt-3 text-small text-ink-2">
                A group is too recent when it started less than {f.windowDays} days before the
                report date, so its retention count is not complete yet.
              </p>
            )}
          </>
        )}
        {f.slashDateRows > 0 && (
          <p className="mt-3 text-small text-ink-2">
            {whole(f.slashDateRows)} dates written with slashes were read day first (03/07/2025 is 3
            July).
          </p>
        )}
      </Card>

      <section
        aria-labelledby="rows-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="rows-heading" className="font-head text-section font-semibold">
          Row by row ({list.length})
        </h2>
        {list.length === 0 ? (
          <p className="mt-4 text-ink-2">No rows match this filter.</p>
        ) : (
          <div
            {...scrollRegion("Cohort row table")}
            className="mt-4 max-h-[560px] overflow-auto print:max-h-none print:overflow-visible"
          >
            <table className="w-full text-table">
              <thead>
                <tr>
                  {[
                    "Row",
                    "Month",
                    "Channel",
                    "New users",
                    "Getting started",
                    "Staying",
                    "Paying",
                    "Weakest",
                    "Health",
                    "Data",
                  ].map((h, i) => (
                    <th key={h} className={`${th} ${i > 2 && i < 7 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.sourceRow}>
                    <td className={`${td} font-num`}>{r.sourceRow}</td>
                    <td className={td}>{r.cohortPeriod ? periodLabel(r.cohortPeriod) : "n/a"}</td>
                    <td className={td}>{r.channel}</td>
                    <td className={`${td} ${num}`}>{whole(r.newUsers)}</td>
                    <td className={`${td} ${num}`}>{percent(r.activation, 1)}</td>
                    <td className={`${td} ${num}`}>{percent(r.retention, 1)}</td>
                    <td className={`${td} ${num}`}>{percent(r.monetization, 1)}</td>
                    <td className={td}>
                      {r.weakestStage ? AARRR_STAGE_TEXT[r.weakestStage].plain : "n/a"}
                    </td>
                    <td className={`${td} ${num}`}>{r.healthScore ?? "n/a"}</td>
                    <td className={td}>
                      {r.flag === "ready"
                        ? "Used"
                        : r.flag === "partial"
                          ? "Too recent"
                          : "Left out"}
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

      <Card title="How the figures work">
        <div className="grid grid-cols-1 gap-6 text-small text-ink-2 lg:grid-cols-2">
          <div>
            <p>{AARRR_HOW_TO_READ}</p>
            <p className="mt-3">
              The health score gives each stage points for being Good or Watch (Activation 25 or 12,
              Retention 30 or 15, Referral 15 or 7, Paying 20 or 10, Leaving 10 or 5), out of the
              stages that have data, scaled to 100. The weakest stage is the one in the worst
              rating, then the one furthest from its Good level.
            </p>
            <p className="mt-3">
              A row is left out when a date is not a date, a count is blank or not a whole number,
              or the counts are out of order (more activated than new, more retained than
              activated). A group younger than {f.windowDays} days is too recent. Referrals sent,
              referral conversions and churned users can be left blank: that stage is then not
              rated.
            </p>
          </div>
          <dl className="m-0 [&_dd]:m-0">
            {RATED_STAGES.map((s) => (
              <div key={s} className="border-b border-hairline py-2 first:pt-0">
                <dt className="font-head font-semibold text-ink">
                  {AARRR_STAGE_TEXT[s].plain}{" "}
                  <span className="font-normal text-muted">{AARRR_STAGE_TEXT[s].original}</span>
                </dt>
                <dd>{AARRR_STAGE_TEXT[s].meaning}</dd>
                <dd className="text-muted">{lineText(s)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>
    </>
  );
}
