// The Sales Funnel Leak Finder (wave 6.4): Owner view and Analyst view on the AIDA engine result,
// built to design.md and drawn like the other dashboards. Charts are ECharts.

import { type ReactNode, useMemo, useState } from "react";
import { STAGE_LABEL, STAGES } from "../../engines/aida/constants.ts";
import { aidaContract } from "../../engines/aida/contract.ts";
import type { AidaRunResult, SegmentRow } from "../../engines/aida/types.ts";
import { aidaTable } from "../csv-export.ts";
import { INK, SERIES } from "../echarts-theme.ts";
import { percent, whole } from "../format.ts";
import { AIDA_HOW_TO_READ, AIDA_STAGE_TEXT, AIDA_STAGE_TODO, AIDA_TILE_TEXT } from "../glossary.ts";
import { PREVIEW_ROWS, scrollRegion, visibleRows } from "../Plain.tsx";
import { BandTag, Button, Card, Kpi, Label, Notice, TD, TH } from "../shell/ui.tsx";
import { aidaSummary } from "../summary.ts";
import {
  actionCards,
  BAND_WORD,
  bottleneckMeaning,
  bottleneckValue,
  channelBars,
  channelReading,
  filterRows,
  flagCounts,
  longDate,
  OUTCOME_WORD,
  type OutcomeFilter,
  type StateFilter,
  score,
  stageBars,
  stageReading,
  weakBars,
  weakReading,
} from "./aida-view.ts";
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

export function AidaDashboard({
  result,
  view,
  part,
  banner,
}: {
  result: AidaRunResult;
  view: "Owner" | "Analyst";
  // Step 4 draws the dashboard, step 5 the plan, the exports and the AI prompt.
  part: "dashboard" | "next";
  banner?: ReactNode;
}) {
  const { rows, figures: f } = result.outputs;
  const plain = aidaSummary(result);
  const cards = useMemo(() => actionCards(result), [result]);
  const stages = useMemo(() => stageBars(f), [f]);
  const weak = useMemo(() => weakBars(f), [f]);
  const channels = useMemo(() => channelBars(f), [f]);
  const bands = useMemo(
    () => [
      { label: "Good, 4 or more", value: f.bandCounts.healthy },
      { label: "Watch, 2.5 to 3.99", value: f.bandCounts.monitor },
      { label: "Act, under 2.5", value: f.bandCounts.critical },
    ],
    [f],
  );
  const empty = f.responses === 0;

  const stageOption = useMemo(
    () =>
      barOption(
        stages.map((b) => b.label),
        stages.map((b) => b.value),
        score,
        { min: 1, max: 5 },
        stages.map((b) => (b.band ? BAND_WORD[b.band] : "")),
      ),
    [stages],
  );
  const weakOption = useMemo(
    () =>
      barOption(
        weak.map((b) => b.label),
        weak.map((b) => b.value),
        (v) => percent(v / 100, 0),
        { min: 0, max: 100 },
      ),
    [weak],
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
  const bandOption = useMemo(
    () =>
      barOption(
        bands.map((b) => b.label),
        bands.map((b) => b.value),
        (v) => whole(v),
        { min: 0 },
      ),
    [bands],
  );

  if (part === "next")
    return (
      <NextStep
        planTitle="Fix the weakest step first"
        plan={<Plan result={result} />}
        table={aidaTable(rows)}
        fileBase={`funnel-results-${result.asOfDate}`}
        sheetName="Survey results"
        summary={aidaContract.promptSummary(result)}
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
            Where your sales funnel leaks
          </h1>
          <p className="mt-2 text-ink-2">
            {whole(f.responses)} of {whole(result.inputRowCount)} survey answers used, as of{" "}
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
          No row is complete, so there are no figures. Every row needs the eight scores from 1 to 5
          and an Action Taken answer. Press Start again and check your file.
        </Notice>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            <Kpi
              hero
              label={AIDA_TILE_TEXT.overall.plain}
              value={`${score(f.overallMean)} out of 5`}
              meaning={AIDA_TILE_TEXT.overall.good}
              band={f.overallBand ? BAND_WORD[f.overallBand] : undefined}
            />
            <Kpi
              label={AIDA_TILE_TEXT.converted.plain}
              value={percent(f.converted.share, 1)}
              meaning={`${whole(f.converted.count)} of ${whole(f.responses)} people. ${AIDA_TILE_TEXT.converted.meaning}`}
            />
            <Kpi
              label={AIDA_TILE_TEXT.recommend.plain}
              value={percent(f.wouldRecommend.pct, 1)}
              meaning={
                f.wouldRecommend.yes + f.wouldRecommend.no === 0
                  ? "No one answered this question."
                  : `${whole(f.wouldRecommend.yes)} Yes and ${whole(f.wouldRecommend.no)} No.`
              }
            />
            <Kpi
              label={AIDA_TILE_TEXT.bottleneck.plain}
              value={bottleneckValue(f.bottleneck)}
              meaning={bottleneckMeaning(f.bottleneck)}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Chart
              title="How strong is each step"
              reading={stageReading(f)}
              option={stageOption}
              table={{
                head: ["Step", "Average score out of 5", "Rating"],
                rows: stages.map((b) => [b.label, score(b.value), b.band ? BAND_WORD[b.band] : ""]),
              }}
            />
            <Chart
              title="Share who scored each step low"
              reading={weakReading(f)}
              option={weakOption}
              table={{
                head: ["Step", "People scoring it below 3", "Share"],
                rows: weak.map((b) => [b.label, whole(b.count), percent(b.value / 100, 0)]),
              }}
            />
            {channels.length > 0 ? (
              <Chart
                title="Share who act, by where they found you"
                reading={channelReading(f)}
                option={channelOption}
                table={{
                  head: ["Channel", "Answers", "Share who bought or enquired"],
                  rows: channels.map((b) => [b.label, whole(b.count), percent(b.value / 100, 0)]),
                }}
              />
            ) : (
              <Card title="Share who act, by where they found you">
                <p className="text-ink-2">{channelReading(f)}</p>
              </Card>
            )}
            <Chart
              title="How many people score Good, Watch or Act"
              reading={`${whole(f.bandCounts.healthy)} of ${whole(f.responses)} people score Good. ${whole(f.bandCounts.critical)} score Act.`}
              option={bandOption}
              table={{
                head: ["Band", "People"],
                rows: bands.map((b) => [b.label, whole(b.value)]),
              }}
            />
          </div>

          <section aria-labelledby="find-heading">
            <h2 id="find-heading" className="mb-4 font-head text-section font-semibold">
              How people find you and choose you
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <Kpi
                label={AIDA_TILE_TEXT.topChannel.plain}
                value={f.topChannel ? f.topChannel.labels.join(", ") : "n/a"}
                meaning={
                  f.topChannel
                    ? `${whole(f.topChannel.count)} people. ${AIDA_TILE_TEXT.topChannel.good}`
                    : "No one named a channel."
                }
              />
              <Kpi
                label={AIDA_TILE_TEXT.bestChannel.plain}
                value={f.bestConvertingChannel?.label ?? "n/a"}
                meaning={
                  f.bestConvertingChannel
                    ? `${percent(f.bestConvertingChannel.conversion, 0)} of ${whole(f.bestConvertingChannel.count)} people bought or enquired.`
                    : "No channel has 5 answers yet."
                }
              />
              <Kpi
                label={AIDA_TILE_TEXT.priceLed.plain}
                value={percent(f.priceLed.share, 0)}
                meaning={`${whole(f.priceLed.count)} people. ${AIDA_TILE_TEXT.priceLed.good}`}
              />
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
          The step table, the group tables, the data check and the row by row table are in the
          Analyst view. Switch to it at the top of the page.
        </p>
      )}

      <p className="hidden text-small text-muted print:block">
        Prepared with Content Simplify Analytics.
      </p>
    </div>
  );
}

// The action plan on step 5: one row per step of the funnel, weakest first, with its fix.
function Plan({ result }: { result: AidaRunResult }) {
  const f = result.outputs.figures;
  if (f.responses === 0) return <p className="text-ink-2">There are no figures to plan from.</p>;
  const order = [...STAGES].sort((a, b) => (f.stageMeans[a] ?? 6) - (f.stageMeans[b] ?? 6));
  return (
    <div
      {...scrollRegion("Funnel plan table")}
      className="max-h-[420px] overflow-auto print:max-h-none print:overflow-visible"
    >
      <table className="w-full text-table">
        <thead>
          <tr>
            <th className={TH}>Step</th>
            <th className={`${TH} text-right`}>Average score</th>
            <th className={TH}>Rating</th>
            <th className={`${TH} text-right`}>Scored below 3</th>
            <th className={TH}>What to do</th>
          </tr>
        </thead>
        <tbody>
          {order.map((s) => (
            <tr key={s}>
              <td className={TD}>{AIDA_STAGE_TEXT[s].plain}</td>
              <td className={`${TD} ${num}`}>{score(f.stageMeans[s])}</td>
              <td className={TD}>
                {f.stageBands[s] ? <BandTag word={BAND_WORD[f.stageBands[s]]} /> : "n/a"}
              </td>
              <td className={`${TD} ${num}`}>
                {whole(f.weak[s].count)} ({percent(f.weak[s].share, 0)})
              </td>
              <td className={TD}>{AIDA_STAGE_TODO[s]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Age ranges read youngest first (18-24, 25-34 ... 55+), not by group size.
const byAge = (rows: readonly SegmentRow[]) =>
  [...rows].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

function SegmentTable({ title, rows }: { title: string; rows: readonly SegmentRow[] }) {
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-ink-2">No answers in this column.</p>
      ) : (
        <div {...scrollRegion(`${title} table`)} className="overflow-auto">
          <table className="w-full text-table">
            <thead>
              <tr>
                <th className={`${th} text-left`}>Group</th>
                <th className={`${th} text-right`}>Answers</th>
                <th className={`${th} text-right`}>Bought or enquired</th>
                <th className={`${th} text-right`}>Average score</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <td className={td}>{r.label}</td>
                  <td className={`${td} ${num}`}>{whole(r.count)}</td>
                  <td className={`${td} ${num}`}>
                    {r.tooFew ? "too few" : percent(r.conversion, 0)}
                  </td>
                  <td className={`${td} ${num}`}>{r.tooFew ? "too few" : score(r.meanOverall)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function Analyst({ result }: { result: AidaRunResult }) {
  const { rows, figures: f } = result.outputs;
  const [state, setState] = useState<StateFilter>("");
  const [outcome, setOutcome] = useState<OutcomeFilter>("");
  const [showAll, setShowAll] = useState(false);
  const list = filterRows(rows, state, outcome);
  const shown = visibleRows(list, showAll);
  const flags = flagCounts(f);

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 border-y border-hairline py-4 print:hidden">
        <Label as="span">Analyst view</Label>
        <label className="ml-auto flex items-center gap-2">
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
            <option value="flagged">Left out</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <Label as="span">What they did</Label>
          <select
            aria-label="What they did"
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value as OutcomeFilter);
              setShowAll(false);
            }}
            className="h-8 rounded-sm border border-edge bg-card px-2 text-small"
          >
            <option value="">Everyone</option>
            <option value="converted">{OUTCOME_WORD.converted}</option>
            <option value="noAction">{OUTCOME_WORD.noAction}</option>
            <option value="other">{OUTCOME_WORD.other}</option>
          </select>
        </label>
      </div>

      <h2 className="sr-only">Step and group tables</h2>
      <section
        aria-labelledby="steps-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="steps-heading" className="font-head text-section font-semibold">
          Step by step
        </h2>
        <div {...scrollRegion("Step table")} className="mt-4 overflow-auto">
          <table className="w-full text-table">
            <thead>
              <tr>
                {["Step", "Average score", "Rating", "Scored below 3", "Share"].map((h, i) => (
                  <th key={h} className={`${th} ${i ? "text-right" : "text-left"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STAGES.map((s) => (
                <tr key={s}>
                  <td className={td}>{AIDA_STAGE_TEXT[s].plain}</td>
                  <td className={`${td} ${num}`}>{score(f.stageMeans[s])}</td>
                  <td className={`${td} text-right`}>
                    {f.stageBands[s] ? <BandTag word={BAND_WORD[f.stageBands[s]]} /> : "n/a"}
                  </td>
                  <td className={`${td} ${num}`}>{whole(f.weak[s].count)}</td>
                  <td className={`${td} ${num}`}>{percent(f.weak[s].share, 1)}</td>
                </tr>
              ))}
              <tr>
                <td className={`${td} font-semibold`}>Overall</td>
                <td className={`${td} ${num}`}>{score(f.overallMean)}</td>
                <td className={`${td} text-right`}>
                  {f.overallBand ? <BandTag word={BAND_WORD[f.overallBand]} /> : "n/a"}
                </td>
                <td className={td} />
                <td className={td} />
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-small text-ink-2">
          What they did: {whole(f.converted.count)} bought or enquired (
          {percent(f.converted.share, 1)}
          ), {whole(f.noAction.count)} no action yet ({percent(f.noAction.share, 1)}),{" "}
          {whole(f.otherAction.count)} other action ({percent(f.otherAction.share, 1)}).
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SegmentTable title="By age range" rows={byAge(f.ageRange)} />
        <SegmentTable title="By customer type" rows={f.customerType} />
        <SegmentTable title="By where they found you" rows={f.discoveryChannel} />
      </div>
      <p className="text-small text-ink-2">
        A group with fewer than 5 answers shows "too few" instead of a share and a score, because an
        average of two or three people is not a result.
      </p>

      <Card title="Rows left out">
        {f.flaggedRows === 0 ? (
          <p className="text-ink-2">Every row was complete and counted.</p>
        ) : (
          <>
            <p className="mb-3 text-small text-ink-2">
              {whole(f.flaggedRows)} of {whole(result.inputRowCount)} rows are not in any figure.
              The row table below shows which ones and why.
            </p>
            <ul className="list-disc pl-5">
              {flags.map(([reason, n]) => (
                <li key={reason}>
                  {reason}: {whole(n)}
                </li>
              ))}
            </ul>
          </>
        )}
        {f.knowledgeUnknownRows > 0 && (
          <p className="mt-3 text-small text-ink-2">
            {whole(f.knowledgeUnknownRows)} used rows have no usable Pre-Engagement Awareness
            answer, so their Awareness is how easy you were to find, alone.
          </p>
        )}
      </Card>

      <section
        aria-labelledby="rows-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="rows-heading" className="font-head text-section font-semibold">
          Answer by answer ({list.length})
        </h2>
        {list.length === 0 ? (
          <p className="mt-4 text-ink-2">No answers match this filter.</p>
        ) : (
          <div
            {...scrollRegion("Survey answer table")}
            className="mt-4 max-h-[560px] overflow-auto print:max-h-none print:overflow-visible"
          >
            <table className="w-full text-table">
              <thead>
                <tr>
                  {[
                    "Row",
                    "ID",
                    "Channel",
                    "Type",
                    ...STAGES.map((s) => STAGE_LABEL[s]),
                    "Overall",
                    "Rating",
                    "What they did",
                    "Data",
                  ].map((h, i) => (
                    <th key={h} className={`${th} ${i > 3 && i < 9 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.sourceRow}>
                    <td className={`${td} font-num`}>{r.sourceRow}</td>
                    <td className={`${td} whitespace-nowrap`}>{r.responseId || "none"}</td>
                    <td className={td}>{r.discoveryChannel || "n/a"}</td>
                    <td className={td}>{r.customerType || "n/a"}</td>
                    {STAGES.map((s) => (
                      <td key={s} className={`${td} ${num}`}>
                        {score(r.scores?.[s] ?? null)}
                      </td>
                    ))}
                    <td className={`${td} ${num}`}>{score(r.overall)}</td>
                    <td className={td}>
                      {r.band ? (
                        <BandTag word={BAND_WORD[r.band]} />
                      ) : (
                        <span className="text-muted">No rating</span>
                      )}
                    </td>
                    <td className={td}>{r.outcome ? OUTCOME_WORD[r.outcome] : "n/a"}</td>
                    <td className={td}>
                      {r.cleanedFlag === "ready" ? "Used" : "Left out"}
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
              Showing {shown.length} of {list.length} answers.
              {shown.length < list.length ? " The CSV file has all of them." : ""}
            </p>
            <span className="print:hidden">
              <Button kind="secondary" onClick={() => setShowAll(!showAll)}>
                {showAll
                  ? `Show the first ${PREVIEW_ROWS} only`
                  : `Show all ${list.length} answers`}
              </Button>
            </span>
          </div>
        )}
      </section>

      <Card title="How the figures work">
        <div className="grid grid-cols-1 gap-6 text-small text-ink-2 lg:grid-cols-2">
          <div>
            <p>{AIDA_HOW_TO_READ}</p>
            <p className="mt-3">
              The overall score weights the steps 20 for Awareness, 25 for Interest, 30 for Desire
              and 25 for Action. Price Influence is not part of Desire: it is shown on its own as
              the share who were led by price.
            </p>
            <p className="mt-3">
              A row is left out when an answer is blank or not a whole number from 1 to 5, or when
              its Response ID appeared on an earlier row. Rates are shares of the rows that count.
            </p>
          </div>
          <dl className="m-0 [&_dd]:m-0">
            {STAGES.map((s) => (
              <div key={s} className="border-b border-hairline py-2 first:pt-0">
                <dt className="font-head font-semibold text-ink">
                  {AIDA_STAGE_TEXT[s].plain}{" "}
                  <span className="font-normal text-muted">{AIDA_STAGE_TEXT[s].original}</span>
                </dt>
                <dd>{AIDA_STAGE_TEXT[s].meaning}</dd>
                <dd className="text-muted">{AIDA_STAGE_TEXT[s].good}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>
    </>
  );
}
