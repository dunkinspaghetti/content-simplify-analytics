// The Loyalty and Growth Dashboard (wave 6.2): Owner view and Analyst view on the CLV-NPS engine
// result, built to design.md and drawn like the RFM and RACE dashboards. Charts are ECharts.

import { type ReactNode, useMemo, useState } from "react";
import { SEGMENT_LABEL, SEGMENTS } from "../../engines/clv-nps/constants.ts";
import { clvNpsContract } from "../../engines/clv-nps/contract.ts";
import type { ClvGroupFigures, ClvNpsRunResult } from "../../engines/clv-nps/types.ts";
import { clvTable } from "../csv-export.ts";
import { INK, SERIES } from "../echarts-theme.ts";
import { ratio, whole, withCurrency } from "../format.ts";
import {
  CLV_HOW_TO_READ,
  CLV_SEGMENT_TEXT,
  CLV_TILE_TEXT,
  NPS_CATEGORY_TEXT,
} from "../glossary.ts";
import { PREVIEW_ROWS, scrollRegion, visibleRows } from "../Plain.tsx";
import { type RunRequest, runTable } from "../run-table.ts";
import { BandTag, Button, Card, Kpi, Label, Notice, TD, TH } from "../shell/ui.tsx";
import { clvSummary } from "../summary.ts";
import { Chart } from "./Chart.tsx";
import {
  ALL_GROUPS,
  actionCards,
  BAND_WORD,
  filterCustomers,
  filterResponses,
  type GroupFilter,
  longDate,
  matrixRows,
  npsBars,
  npsReading,
  parseRecovery,
  points,
  TREND_NOTE,
  trendPoints,
  trendReading,
  valueBars,
  valueReading,
} from "./clv-view.ts";
import { DataNotice } from "./DataNotice.tsx";
import { NextStep } from "./NextStep.tsx";

const th = "sticky top-0 bg-sunken px-3 py-2 font-head text-label font-semibold text-muted";
const td = "border-b border-hairline px-3 py-2 align-top";
const num = "text-right font-num tabular-nums";

const months = (v: number | null) => (v === null ? "n/a" : `${v.toFixed(1)} months`);

export function ClvNpsDashboard({
  result: base,
  request,
  typed,
  onTyped,
  view,
  part,
  banner,
}: {
  // The run as the page first made it.
  result: ClvNpsRunResult;
  // The request that made it, so the Analyst view can work the results out again with a new guess.
  request: RunRequest | null;
  // The share you could win back, typed in the Analyst view. Kept by the page so a money label
  // change keeps it.
  typed: number | null;
  onTyped: (rate: number | null) => void;
  view: "Owner" | "Analyst";
  // Step 4 draws the dashboard, step 5 the plan, the exports and the AI prompt.
  part: "dashboard" | "next";
  banner?: ReactNode;
}) {
  // The box lives here, so it survives a switch between Owner and Analyst.
  const [draft, setDraft] = useState(typed === null ? "" : String(typed));
  const result = useMemo(() => {
    if (typed === null || !request) return base;
    const rerun = runTable({
      ...request,
      asOfDate: base.asOfDate,
      currency: base.currency,
      recoveryRate: typed,
    });
    return rerun.engine === "clv-nps" ? rerun.result : base;
  }, [typed, request, base]);
  const { overall, customers, segmentsDerived, segmentCuts } = result.outputs;
  const currency = result.currency;
  const m = (n: number | null) => withCurrency(currency, n);
  const plain = clvSummary(result);
  const cards = useMemo(() => actionCards(result), [result]);
  const values = useMemo(() => valueBars(result), [result]);
  const loyalty = useMemo(() => npsBars(result), [result]);
  const hasSurvey = overall.responses > 0;

  const valueOption = useMemo(
    () => ({
      grid: { left: 170, right: 72, top: 8, bottom: 24 },
      xAxis: { type: "value", axisLabel: { formatter: (v: number) => whole(v) } },
      yAxis: { type: "category", inverse: true, data: values.map((b) => b.label) },
      tooltip: { trigger: "item", valueFormatter: (v: number) => withCurrency(currency, v) },
      series: [
        {
          type: "bar",
          data: values.map((b) => ({
            value: b.value,
            label: { show: true, position: "right", color: INK, formatter: () => whole(b.value) },
          })),
          itemStyle: { color: SERIES[0] },
          barCategoryGap: 10,
        },
      ],
    }),
    [values, currency],
  );

  const loyaltyOption = useMemo(
    () => ({
      grid: { left: 170, right: 56, top: 8, bottom: 24 },
      xAxis: { type: "value", min: -100, max: 100 },
      yAxis: { type: "category", inverse: true, data: loyalty.map((b) => b.label) },
      tooltip: { trigger: "item", valueFormatter: (v: number) => points(v) },
      series: [
        {
          type: "bar",
          data: loyalty.map((b) => ({
            value: b.value,
            label: { show: true, position: "right", color: INK, formatter: () => points(b.value) },
          })),
          itemStyle: { color: SERIES[0] },
          barCategoryGap: 10,
        },
      ],
    }),
    [loyalty],
  );

  if (part === "next")
    return (
      <NextStep
        planTitle="Who to look after, and when"
        plan={<Plan result={result} />}
        table={clvTable(customers)}
        fileBase={`loyalty-results-${result.asOfDate}`}
        sheetName="Customer results"
        summary={clvNpsContract.promptSummary(result)}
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
            Your customers' value and loyalty
          </h1>
          <p className="mt-2 text-ink-2">
            {overall.customers} of {result.inputRowCount} customers used and{" "}
            {whole(overall.responses)} survey answers as of {longDate(result.asOfDate)}. Money in{" "}
            {result.currency}.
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

      {typed !== null && (
        <Notice kind="info" title="Using your guess">
          The money you could win back uses {typed} in 100, which you typed in the Analyst view.
          Press Reset there to go back to the default of 60.
        </Notice>
      )}
      {segmentsDerived && segmentCuts && (
        <Notice kind="info" title="Groups set by value">
          Your file has no customer group column, so customers were split into thirds by lifetime
          profit. High value starts at {m(segmentCuts.high)} and low value is under{" "}
          {m(segmentCuts.low)}.
        </Notice>
      )}
      {!hasSurvey && (
        <Notice kind="info" title="No survey">
          No usable survey answers, so the loyalty score and its chart are not shown. Press Start
          again to add a survey file.
        </Notice>
      )}

      <DataNotice warnings={result.warnings} />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Kpi
          hero
          label={CLV_TILE_TEXT.value.plain}
          value={m(overall.meanMarginClv)}
          meaning={CLV_TILE_TEXT.value.meaning}
        />
        <Kpi
          label={CLV_TILE_TEXT.ratio.plain}
          value={ratio(overall.clvCac)}
          meaning={
            overall.clvCac === null
              ? "Add what it cost to win each customer to see this."
              : CLV_TILE_TEXT.ratio.good
          }
          band={overall.clvCacBand ? BAND_WORD[overall.clvCacBand] : undefined}
        />
        <Kpi
          label={CLV_TILE_TEXT.payback.plain}
          value={months(overall.payback)}
          meaning={
            overall.payback === null
              ? "Add what it cost to win each customer to see this."
              : CLV_TILE_TEXT.payback.good
          }
          band={overall.paybackBand ? BAND_WORD[overall.paybackBand] : undefined}
        />
        <Kpi
          label={CLV_TILE_TEXT.nps.plain}
          value={points(overall.nps)}
          meaning={hasSurvey ? CLV_TILE_TEXT.nps.good : "Add a survey file to see this."}
          band={overall.npsBand ? BAND_WORD[overall.npsBand] : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Chart
          title="Average customer value for each group"
          reading={valueReading(result, values)}
          option={valueOption}
          table={{
            head: ["Group", `Lifetime profit (${result.currency})`],
            rows: values.map((b) => [b.label, whole(b.value)]),
          }}
        />
        {hasSurvey ? (
          <Chart
            title="Loyalty score for each group"
            reading={npsReading(loyalty)}
            option={loyaltyOption}
            table={{
              head: ["Group", "Score from -100 to 100"],
              rows: loyalty.map((b) => [b.label, points(b.value)]),
            }}
          />
        ) : (
          <Card title="Loyalty score for each group">
            <p className="text-ink-2">
              This chart needs survey answers. Press Start again and add a survey file.
            </p>
          </Card>
        )}
      </div>

      <section aria-labelledby="return-heading">
        <h2 id="return-heading" className="mb-4 font-head text-section font-semibold">
          Customers who cost more than they bring back
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <Kpi
            label={CLV_TILE_TEXT.poorReturn.plain}
            value={overall.cacRows > 0 ? whole(overall.poorReturnCount) : "n/a"}
            meaning={
              overall.cacRows > 0
                ? `Of ${whole(overall.cacRows)} customers with a cost of winning.`
                : "Add what it cost to win each customer to see this."
            }
          />
          <Kpi
            label={CLV_TILE_TEXT.atRisk.plain}
            value={overall.cacRows > 0 ? m(overall.revenueAtRisk) : "n/a"}
            meaning={CLV_TILE_TEXT.atRisk.meaning}
          />
          <Kpi
            label="Could be won back"
            value={overall.cacRows > 0 ? m(overall.recoverable) : "n/a"}
            meaning={`If ${result.outputs.recoveryRate} in 100 of it is won back. This is a guess, not a result.`}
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
          The group table, the risk table, your guess for money won back and the row by row tables
          are in the Analyst view. Switch to it at the top of the page.
        </p>
      )}

      <p className="hidden text-small text-muted print:block">
        Prepared with Content Simplify Analytics.
      </p>
    </div>
  );
}

function Plan({ result }: { result: ClvNpsRunResult }) {
  const money = (n: number) => whole(n);
  const { planner, recoveryRate } = result.outputs;
  return (
    <>
      <p className="mb-3 text-small text-ink-2">
        Start at the top. Could be won back counts {recoveryRate} in 100 of the profit at risk. That
        is a guess, and you can change it in the Analyst view.
      </p>
      <div
        {...scrollRegion("Action plan table")}
        className="max-h-[420px] overflow-auto print:max-h-none print:overflow-visible"
      >
        <table className="w-full text-table">
          <thead>
            <tr>
              <th className={TH}>Group</th>
              <th className={TH}>Priority</th>
              <th className={TH}>When</th>
              <th className={`${TH} text-right`}>Do not pay back</th>
              <th className={`${TH} text-right`}>Profit at risk ({result.currency})</th>
              <th className={`${TH} text-right`}>Could be won back ({result.currency})</th>
            </tr>
          </thead>
          <tbody>
            {planner.map((p) => (
              <tr key={p.segment}>
                <td className={TD}>{CLV_SEGMENT_TEXT[p.segment].plain}</td>
                <td className={TD}>{p.priority}</td>
                <td className={TD}>{p.when}</td>
                <td className={`${TD} ${num}`}>{whole(p.poorReturnCount)}</td>
                <td className={`${TD} ${num}`}>{money(p.revenueAtRisk)}</td>
                <td className={`${TD} ${num}`}>{money(p.recoverable)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function groupRow(label: string, g: ClvGroupFigures, money: (n: number | null) => string) {
  return (
    <tr key={label}>
      <td className={td}>{label}</td>
      <td className={`${td} ${num}`}>{whole(g.customers)}</td>
      <td className={`${td} ${num}`}>{money(g.meanMarginClv)}</td>
      <td className={`${td} ${num}`}>{ratio(g.clvCac)}</td>
      <td className={`${td} ${num}`}>{g.payback === null ? "n/a" : g.payback.toFixed(1)}</td>
      <td className={`${td} ${num}`}>{points(g.nps)}</td>
      <td className={`${td} ${num}`}>{whole(g.poorReturnCount)}</td>
      <td className={`${td} ${num}`}>{money(g.revenueAtRisk)}</td>
    </tr>
  );
}

function Analyst({
  result,
  canApply,
  draft,
  setDraft,
  onApply,
}: {
  result: ClvNpsRunResult;
  canApply: boolean;
  draft: string;
  setDraft: (text: string) => void;
  onApply: (rate: number | null) => void;
}) {
  const { customers, responses, overall, segments, matrix } = result.outputs;
  const m = (n: number | null) => withCurrency(result.currency, n);
  const [group, setGroup] = useState<GroupFilter>(ALL_GROUPS);
  const [showAllCustomers, setShowAllCustomers] = useState(false);
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const customerList = filterCustomers(customers, group);
  const answerList = filterResponses(responses, group);
  const shownCustomers = visibleRows(customerList, showAllCustomers);
  const shownAnswers = visibleRows(answerList, showAllAnswers);
  const trend = useMemo(() => trendPoints(result), [result]);
  const risk = matrixRows(result);
  const parsed = parseRecovery(draft);
  const error = typeof parsed === "string" ? parsed : null;

  const trendOption = useMemo(
    () => ({
      grid: { left: 56, right: 16, top: 16, bottom: 32 },
      xAxis: { type: "category", data: trend.map((p) => p.month) },
      yAxis: { type: "value", min: -100, max: 100 },
      tooltip: {
        trigger: "axis",
        formatter: (ps: { dataIndex: number }[]) => {
          const p = trend[ps[0]?.dataIndex ?? 0];
          return p ? `${p.month}<br/>${points(p.nps)} from ${p.responses} answers` : "";
        },
      },
      series: [
        {
          type: "line",
          data: trend.map((p) => p.nps),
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
          <Label as="span">Group</Label>
          <select
            aria-label="Group"
            value={group}
            onChange={(e) => {
              setGroup(e.target.value as GroupFilter);
              setShowAllCustomers(false);
              setShowAllAnswers(false);
            }}
            className="h-8 rounded-sm border border-edge bg-card px-2 text-small"
          >
            <option value={ALL_GROUPS}>All groups</option>
            {SEGMENTS.map((s) => (
              <option key={s} value={s}>
                {CLV_SEGMENT_TEXT[s].plain}
              </option>
            ))}
          </select>
        </label>
      </div>

      <h2 className="sr-only">Trend and group tables</h2>
      {trend.length === 0 ? (
        <p className="text-ink-2">{TREND_NOTE}</p>
      ) : (
        <Chart
          title="Loyalty score over time"
          reading={trendReading(trend)}
          option={trendOption}
          height={240}
          table={{
            head: ["Month", "Score from -100 to 100", "Answers"],
            rows: trend.map((p) => [p.month, points(p.nps), p.responses]),
          }}
        />
      )}

      <section
        aria-labelledby="groups-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="groups-heading" className="font-head text-section font-semibold">
          Group by group
        </h2>
        <div {...scrollRegion("Group table")} className="mt-4 overflow-auto">
          <table className="w-full text-table">
            <thead>
              <tr>
                {[
                  "Group",
                  "Customers",
                  `Average value (${result.currency})`,
                  "Return on winning",
                  "Months to pay back",
                  "Loyalty score",
                  "Do not pay back",
                  `Profit at risk (${result.currency})`,
                ].map((h, i) => (
                  <th key={h} className={`${th} ${i ? "text-right" : "text-left"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groupRow("All customers", overall, m)}
              {SEGMENTS.map((s) => groupRow(CLV_SEGMENT_TEXT[s].plain, segments[s], m))}
            </tbody>
          </table>
        </div>
      </section>

      <Card title="Customers by group and answer">
        {matrix === null ? (
          <p className="text-ink-2">
            {responses.length === 0
              ? "No survey answers were added."
              : "No survey answer could be matched to a customer, so this table is not shown. Put the same Customer ID in both files to see it."}
          </p>
        ) : (
          <>
            <p className="mb-3 text-small text-ink-2">
              {whole(matrix.linkedCustomers)} customers have a survey answer. Each is counted once,
              by their latest answer.
            </p>
            <table className="w-full text-table">
              <thead>
                <tr>
                  <th className={`${th} text-left`}>Group</th>
                  <th className={`${th} text-right`}>{NPS_CATEGORY_TEXT.promoter}</th>
                  <th className={`${th} text-right`}>{NPS_CATEGORY_TEXT.passive}</th>
                  <th className={`${th} text-right`}>{NPS_CATEGORY_TEXT.detractor}</th>
                </tr>
              </thead>
              <tbody>
                {risk.map((r) => (
                  <tr key={r.segment}>
                    <td className={td}>{r.label}</td>
                    {r.cells.map((c, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: the three answer types are fixed
                      <td key={i} className={`${td} ${num}`}>
                        {whole(c.count)}
                        <span className="block text-small text-muted">
                          {c.avgMarginClv === null ? "no value" : `${m(c.avgMarginClv)} each`}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Card>

      <Card title="Your guess for money won back">
        <p className="text-small text-ink-2">
          This is optional. Of the lifetime profit tied up in customers who do not pay back, how
          many in 100 could you win back? The default is 60. It changes only the "could be won back"
          figures.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-4 print:hidden">
          <label className="flex flex-col gap-1">
            <span className="text-small text-ink-2">Share you could win back (in 100)</span>
            <input
              type="number"
              step="any"
              min={0}
              max={100}
              aria-label="Share you could win back, in 100"
              aria-invalid={error !== null}
              aria-describedby={error === null ? undefined : "recovery-error"}
              value={draft}
              placeholder="60"
              onChange={(e) => setDraft(e.target.value)}
              className="h-9 w-32 rounded-sm border border-edge bg-card px-2 text-right font-num tabular-nums"
            />
          </label>
          <div className="flex gap-4 pb-1">
            <Button
              disabled={!canApply || error !== null}
              onClick={() => typeof parsed === "number" && onApply(parsed)}
            >
              Apply my guess
            </Button>
            <Button
              kind="text"
              onClick={() => {
                setDraft("");
                onApply(null);
              }}
            >
              Reset
            </Button>
          </div>
        </div>
        <p id="recovery-error" role="status" className="mt-2 text-small text-act-fg">
          {error}
        </p>
      </Card>

      <section
        aria-labelledby="customers-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="customers-heading" className="font-head text-section font-semibold">
          Customer by customer ({customerList.length})
        </h2>
        {group !== ALL_GROUPS && (
          <p className="mt-2 hidden text-ink-2 print:block">Group: {SEGMENT_LABEL[group]}</p>
        )}
        {customerList.length === 0 ? (
          <p className="mt-4 text-ink-2">No customers in this group.</p>
        ) : (
          <div
            {...scrollRegion("Customer table")}
            className="mt-4 max-h-[560px] overflow-auto print:max-h-none print:overflow-visible"
          >
            <table className="w-full text-table">
              <thead>
                <tr>
                  {[
                    "Row",
                    "Customer ID",
                    "Group",
                    "Average order",
                    "Orders a year",
                    "Years",
                    "Margin %",
                    "Cost to win",
                    "Lifetime profit",
                    "Months to pay back",
                    "Return",
                    "Result",
                    "Health",
                    "Data",
                  ].map((h, i) => (
                    <th key={h} className={`${th} ${i > 2 && i < 11 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shownCustomers.map((r) => (
                  <tr key={r.sourceRow}>
                    <td className={`${td} font-num`}>{r.sourceRow}</td>
                    <td className={td}>{r.customerId || "none"}</td>
                    <td className={td}>{r.segment ? SEGMENT_LABEL[r.segment] : "n/a"}</td>
                    <td className={`${td} ${num}`}>{whole(r.aov)}</td>
                    <td className={`${td} ${num}`}>{r.frequency ?? "n/a"}</td>
                    <td className={`${td} ${num}`}>{r.lifespan ?? "n/a"}</td>
                    <td className={`${td} ${num}`}>{r.margin ?? "n/a"}</td>
                    <td className={`${td} ${num}`}>{whole(r.cac)}</td>
                    <td className={`${td} ${num}`}>{whole(r.marginClv)}</td>
                    <td className={`${td} ${num}`}>
                      {r.payback === null ? "n/a" : r.payback.toFixed(1)}
                    </td>
                    <td className={`${td} ${num}`}>{ratio(r.ratio)}</td>
                    <td className={td}>
                      {r.poorReturn === null ? (
                        <span className="text-muted">n/a</span>
                      ) : r.poorReturn ? (
                        "Poor return"
                      ) : (
                        "Pays back"
                      )}
                    </td>
                    <td className={td}>
                      {r.rowHealth ? (
                        <BandTag word={BAND_WORD[r.rowHealth]} />
                      ) : (
                        <span className="text-muted">No rating</span>
                      )}
                    </td>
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
        {customerList.length > PREVIEW_ROWS && (
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <p className="text-small text-ink-2">
              Showing {shownCustomers.length} of {customerList.length} customers.
              {shownCustomers.length < customerList.length ? " The CSV file has all of them." : ""}
            </p>
            <span className="print:hidden">
              <Button kind="secondary" onClick={() => setShowAllCustomers(!showAllCustomers)}>
                {showAllCustomers
                  ? `Show the first ${PREVIEW_ROWS} only`
                  : `Show all ${customerList.length} customers`}
              </Button>
            </span>
          </div>
        )}
      </section>

      <section
        aria-labelledby="answers-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="answers-heading" className="font-head text-section font-semibold">
          Survey answers ({answerList.length})
        </h2>
        <p className="mt-2 text-small text-ink-2">
          Comments are shown here on this page only. They are not in the downloads or the question
          for an AI.
        </p>
        {answerList.length === 0 ? (
          <p className="mt-4 text-ink-2">No survey answers for this group.</p>
        ) : (
          <div
            {...scrollRegion("Survey answer table")}
            className="mt-4 max-h-[420px] overflow-auto print:max-h-none print:overflow-visible"
          >
            <table className="w-full text-table">
              <thead>
                <tr>
                  {[
                    "Row",
                    "Date",
                    "Group",
                    "Score",
                    "Answer",
                    "Customer ID",
                    "Comment",
                    "Data",
                  ].map((h, i) => (
                    <th key={h} className={`${th} ${i === 3 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shownAnswers.map((r) => (
                  <tr key={r.sourceRow}>
                    <td className={`${td} font-num`}>{r.sourceRow}</td>
                    <td className={td}>{r.date ?? "n/a"}</td>
                    <td className={td}>{r.segment ? SEGMENT_LABEL[r.segment] : "n/a"}</td>
                    <td className={`${td} ${num}`}>{r.score ?? "n/a"}</td>
                    <td className={td}>{r.category ? NPS_CATEGORY_TEXT[r.category] : "n/a"}</td>
                    <td className={td}>{r.customerId || "none"}</td>
                    <td className={td}>{r.verbatim}</td>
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
        {answerList.length > PREVIEW_ROWS && (
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <p className="text-small text-ink-2">
              Showing {shownAnswers.length} of {answerList.length} answers.
            </p>
            <span className="print:hidden">
              <Button kind="secondary" onClick={() => setShowAllAnswers(!showAllAnswers)}>
                {showAllAnswers
                  ? `Show the first ${PREVIEW_ROWS} only`
                  : `Show all ${answerList.length} answers`}
              </Button>
            </span>
          </div>
        )}
      </section>

      <Card title="How the figures work">
        <div className="grid grid-cols-1 gap-6 text-small text-ink-2 lg:grid-cols-2">
          <div>
            <p>{CLV_HOW_TO_READ}</p>
            <p className="mt-3">
              Return on winning customers is the total lifetime profit divided by the total cost of
              winning them, so one large customer cannot lift it. Months to pay back is the cost of
              winning them divided by their monthly profit.
            </p>
            <p className="mt-3">
              The loyalty score is the share who would recommend you (9 or 10) less the share who
              would not (0 to 6). Answers that are not a whole number from 0 to 10 are left out and
              shown with the reason.
            </p>
          </div>
          <dl className="m-0 [&_dd]:m-0">
            {(["ratio", "payback", "nps", "poorReturn"] as const).map((id) => (
              <div key={id} className="border-b border-hairline py-2 first:pt-0">
                <dt className="font-head font-semibold text-ink">
                  {CLV_TILE_TEXT[id].plain}{" "}
                  <span className="font-normal text-muted">{CLV_TILE_TEXT[id].original}</span>
                </dt>
                <dd>{CLV_TILE_TEXT[id].meaning}</dd>
                <dd className="text-muted">{CLV_TILE_TEXT[id].good}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>
    </>
  );
}
