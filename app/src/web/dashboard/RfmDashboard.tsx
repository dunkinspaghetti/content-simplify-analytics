// The Customer Retention Engine dashboard (wave 6.1): Owner view and Analyst view on the engine
// result, built to design.md and the approved mockup. Charts are ECharts (dashboard/Chart.tsx).
// The Analyst view can type new cut points and score again; it runs the same engine in the browser.

import { type ReactNode, useMemo, useState } from "react";
import type { RfmKpiId, RfmSegment, RfmThresholds } from "../../engines/rfm/constants.ts";
import { DEFAULT_THRESHOLDS, SEGMENTS } from "../../engines/rfm/constants.ts";
import { rfmContract } from "../../engines/rfm/contract.ts";
import type { RfmCutSource, RfmRunResult } from "../../engines/rfm/types.ts";
import { rfmTable } from "../csv-export.ts";
import { CARD, INK, SEQ, SERIES } from "../echarts-theme.ts";
import { money, whole, withCurrency } from "../format.ts";
import { PRIORITY_TEXT, RFM_SEGMENT_TEXT, RFM_TILE_TEXT, ROW_STATUS_TEXT } from "../glossary.ts";
import { PREVIEW_ROWS, scrollRegion, visibleRows } from "../Plain.tsx";
import { type RunRequest, runTable } from "../run-table.ts";
import { BandTag, Button, Card, Kpi, Label, Notice } from "../shell/ui.tsx";
import { rfmSummary } from "../summary.ts";
import { Chart } from "./Chart.tsx";
import { DataNotice } from "./DataNotice.tsx";
import { NextStep } from "./NextStep.tsx";
import {
  actionCards,
  draftFrom,
  filterRows,
  type GroupFilter,
  groupsByCount,
  heatGrid,
  longDate,
  many,
  parseDraft,
  pct,
  shareParts,
  type ThresholdDraft,
  thresholdsError,
  toDraft,
  WORD,
} from "./rfm-view.ts";

const group = (s: RfmSegment) => RFM_SEGMENT_TEXT[s].plain;

const th = "sticky top-0 bg-sunken px-3 py-2 font-head text-label font-semibold text-muted";
const td = "border-b border-hairline px-3 py-2 align-top";
const num = "text-right font-num tabular-nums";

const SOURCE_TEXT: Record<RfmCutSource, string> = {
  data: "set from your own customers",
  "sheet-default": "the standard cut points",
  user: "typed by you",
};

function kpiValue(kpi: RfmKpiId, value: number | null, currency: string): string {
  if (value === null) return "n/a";
  if (kpi === "totalRevenue") return withCurrency(currency, value);
  if (kpi.endsWith("Share")) return pct(value);
  return Number.isInteger(value) ? whole(value) : value.toFixed(1);
}

export function RfmDashboard({
  result,
  request,
  typed,
  onTyped,
  view,
  part,
  banner,
}: {
  // The run as the page first made it.
  result: RfmRunResult;
  // The request that made it, so the Analyst view can score again with typed cut points.
  request: RunRequest | null;
  // Cut points typed in the Analyst view, kept by the page so a money label change keeps them.
  typed: RfmThresholds | null;
  onTyped: (t: RfmThresholds | null) => void;
  view: "Owner" | "Analyst";
  // Step 4 draws the dashboard, step 5 draws the plan, the exports and the AI prompt.
  part: "dashboard" | "next";
  banner?: ReactNode;
}) {
  // The typing boxes live here, so they survive a switch between Owner and Analyst.
  const [draft, setDraft] = useState<ThresholdDraft>(() =>
    typed ? toDraft(typed) : draftFrom(result),
  );
  const live = useMemo(() => {
    if (!typed || !request) return result;
    const rerun = runTable({
      ...request,
      asOfDate: result.asOfDate,
      currency: result.currency,
      thresholds: typed,
    });
    return rerun.engine === "rfm" ? rerun.result : result;
  }, [typed, request, result]);

  const { summary, dashboard, rows } = live.outputs;
  const m = (n: number) => withCurrency(live.currency, n);
  const conc = dashboard.revenueConcentration;
  const band = (id: RfmKpiId) => {
    const b = dashboard.kpis.find((k) => k.kpi === id)?.band;
    return b ? WORD[b] : undefined;
  };
  const byCount = useMemo(() => groupsByCount(live), [live]);
  const shares = useMemo(() => shareParts(live), [live]);
  const cards = useMemo(() => actionCards(live), [live]);
  const plain = rfmSummary(live);
  const bestLoyal = summary.segmentCounts.champion + summary.segmentCounts.loyal;

  const countOption = useMemo(
    () => ({
      grid: { left: 150, right: 56, top: 8, bottom: 24 },
      xAxis: { type: "value", minInterval: 1 },
      yAxis: { type: "category", inverse: true, data: byCount.map((s) => group(s.segment)) },
      tooltip: { trigger: "item", formatter: "{b}: {c} customers" },
      series: [
        {
          type: "bar",
          data: byCount.map((s, i) => ({
            value: s.customers,
            label: { show: i === 0 || s.segment === "at-risk", position: "right", color: INK },
          })),
          itemStyle: { color: SERIES[0] },
          barCategoryGap: 6,
        },
      ],
    }),
    [byCount],
  );

  const shareOption = useMemo(
    () => ({
      grid: { left: 0, right: 0, top: 40, bottom: 8 },
      legend: { top: 0, left: 0 },
      xAxis: { type: "value", max: 1, show: false },
      yAxis: { type: "category", data: ["Sales"], show: false },
      tooltip: { trigger: "item", valueFormatter: (v: number) => pct(v) },
      series: shares.map((part, i) => ({
        name: part.name,
        type: "bar",
        stack: "all",
        data: [part.share],
        barWidth: 28,
        itemStyle: { color: SERIES[i], borderColor: CARD, borderWidth: 2 },
        label: {
          show: i === 0,
          position: "insideLeft",
          color: CARD,
          formatter: () => pct(part.share),
        },
      })),
    }),
    [shares],
  );

  if (part === "next")
    return (
      <NextStep
        planTitle="Plan by group"
        plan={<Plan live={live} />}
        table={rfmTable(rows)}
        fileBase={`rfm-results-${live.asOfDate}`}
        sheetName="RFM results"
        summary={rfmContract.promptSummary(live)}
        includesNames={false}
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
          Your customers
        </h1>
        <p className="mt-2 text-ink-2">
          {summary.totalReady} of {live.inputRowCount} rows scored as of {longDate(live.asOfDate)}.
          Money in {live.currency}.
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
        <Notice kind="info" title="Using your cut points">
          The scores below use the cut points you typed in the Analyst view. Press Reset there to go
          back to the usual ones.
        </Notice>
      )}

      <DataNotice warnings={live.warnings} />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Kpi
          hero
          label="Sales from best customers"
          value={pct(conc.championRevenuePct)}
          meaning={`${m(conc.championRevenue)} from ${many(summary.segmentCounts.champion, "best customer")}.`}
          band={band("championRevenueShare")}
        />
        <Kpi
          label="Total sales"
          value={m(summary.totalRevenue)}
          meaning={`From ${many(summary.totalReady, "customer")}.`}
        />
        <Kpi
          label="Sales at risk"
          value={pct(conc.atRiskPlusLostPct)}
          meaning={`${m(conc.atRiskPlusLostRevenue)} from customers slipping away or lost.`}
          band={band("atRiskRevenueShare")}
        />
        <Kpi
          label="Likely to leave"
          value={String(summary.highChurnCount)}
          meaning="Customers who have not bought lately and score low."
          band={band("highChurnCustomers")}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Chart
          title="Customers by group"
          reading={`${bestLoyal} of ${summary.totalReady} customers are best or regular.`}
          option={countOption}
          table={{
            head: ["Group", "Customers", "Share"],
            rows: byCount.map((s) => [group(s.segment), s.customers, pct(s.pctOfTotal)]),
          }}
        />
        <Chart
          title="Share of sales by group"
          reading={`Best customers bring in ${pct(shares[0]?.share ?? 0)} of sales; ${pct(shares[3]?.share ?? 0)} sits with customers slipping away.`}
          option={shareOption}
          height={120}
          table={{
            head: ["Group", "Sales", "Share of sales"],
            rows: shares.map((p) => [p.name, m(p.revenue), pct(p.share)]),
          }}
        >
          <dl className="mt-2 grid grid-cols-[auto_1fr_auto] text-table [&_dd]:m-0">
            {shares.map((p, i) => (
              <div key={p.name} className="contents">
                <dt className="flex items-center gap-2 border-b border-hairline py-2">
                  <span aria-hidden="true" className="size-2.5" style={{ background: SERIES[i] }} />
                  {p.name}
                </dt>
                <dd className={`border-b border-hairline py-2 pl-4 text-ink-2 ${num}`}>
                  {m(p.revenue)}
                </dd>
                <dd className={`border-b border-hairline py-2 pl-4 ${num}`}>{pct(p.share)}</dd>
              </div>
            ))}
          </dl>
        </Chart>
      </div>

      {cards.length > 0 && (
        <section aria-labelledby="todo-heading">
          <h2 id="todo-heading" className="mb-4 font-head text-section font-semibold">
            What to do first
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {cards.map((c) => (
              <article
                key={c.segment}
                className="flex flex-col gap-3 rounded-card border border-hairline bg-card shadow-card p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <BandTag word={c.word} />
                  <Label as="span">{group(c.segment)}</Label>
                </div>
                <p>{c.what}</p>
                <p className="font-head text-small font-semibold">{c.todo}</p>
                <p className="mt-auto text-small text-muted">
                  Rests on {m(c.rests)} of past sales.
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {view === "Analyst" ? (
        <Analyst
          live={live}
          base={result}
          canRescore={request !== null}
          draft={draft}
          setDraft={setDraft}
          onRescore={onTyped}
        />
      ) : (
        <p className="text-small text-muted print:hidden">
          The score map, the cut points and the customer by customer table are in the Analyst view.
          Switch to it at the top of the page.
        </p>
      )}

      <p className="hidden text-small text-muted print:block">
        Prepared with Content Simplify Analytics.
      </p>
    </div>
  );
}

// The campaign plan, one row per customer group.
function Plan({ live }: { live: RfmRunResult }) {
  return (
    <div
      {...scrollRegion("Campaign plan table")}
      className="max-h-[420px] overflow-auto print:max-h-none print:overflow-visible"
    >
      <table className="w-full text-table">
        <thead>
          <tr>
            <th className={`${th} text-left`}>Group</th>
            <th className={`${th} text-right`}>Customers</th>
            <th className={`${th} text-left`}>Send it by</th>
            <th className={`${th} text-left`}>Kind of campaign</th>
            <th className={`${th} text-left`}>Offer or message</th>
            <th className={`${th} text-left`}>Order</th>
          </tr>
        </thead>
        <tbody>
          {live.outputs.planner.map((p) => (
            <tr key={p.segment}>
              <td className={td}>
                {group(p.segment)}
                <span className="block text-small text-muted">
                  {RFM_SEGMENT_TEXT[p.segment].meaning}
                </span>
              </td>
              <td className={`${td} ${num}`}>{whole(p.customers)}</td>
              <td className={td}>{p.channel}</td>
              <td className={td}>{p.campaignType}</td>
              <td className={td}>{p.offer}</td>
              <td className={td}>{PRIORITY_TEXT[p.priority]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Analyst({
  live,
  base,
  canRescore,
  draft,
  setDraft,
  onRescore,
}: {
  live: RfmRunResult;
  base: RfmRunResult;
  canRescore: boolean;
  draft: ThresholdDraft;
  setDraft: (d: ThresholdDraft) => void;
  onRescore: (t: RfmThresholds | null) => void;
}) {
  const { rows, dashboard, cutPoints } = live.outputs;
  const [filter, setFilter] = useState<GroupFilter>("all");
  const [showAll, setShowAll] = useState(false);
  const error = thresholdsError(parseDraft(draft));

  const heat = useMemo(() => heatGrid(rows), [rows]);
  const heatOption = useMemo(() => {
    const data = [];
    for (let r = 1; r <= 5; r++) {
      for (let f = 1; f <= 5; f++) {
        const c = heat.grid.get(`${r},${f}`) ?? 0;
        const step = c === 0 ? 0 : Math.min(5, 1 + Math.floor((c / heat.max) * 5));
        data.push({
          value: [r - 1, f - 1, c],
          itemStyle: { color: c === 0 ? CARD : SEQ[step], borderColor: CARD, borderWidth: 2 },
          label: { show: c > 0, color: step >= 3 ? CARD : INK },
        });
      }
    }
    return {
      grid: { left: 48, right: 8, top: 8, bottom: 40 },
      xAxis: {
        type: "category",
        data: ["1", "2", "3", "4", "5"],
        name: "Recency score (5 = bought lately)",
        nameLocation: "middle",
        nameGap: 28,
        splitArea: { show: false },
      },
      yAxis: {
        type: "category",
        data: ["1", "2", "3", "4", "5"],
        name: "Orders score",
        nameLocation: "middle",
        nameGap: 32,
      },
      tooltip: {
        trigger: "item",
        formatter: (p: { value: number[] }) =>
          `Recency ${(p.value[0] ?? 0) + 1}, orders ${(p.value[1] ?? 0) + 1}: ${p.value[2]} customers`,
      },
      series: [{ type: "heatmap", data, label: { show: true } }],
    };
  }, [heat]);

  const list = filterRows(rows, filter);
  const shown = visibleRows(list, showAll);

  const cut = (key: keyof RfmThresholds, label: string, unit: string) => (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-head text-label font-semibold text-muted">{label}</legend>
      <div className="flex gap-2">
        {draft[key].map((v, i) => (
          <input
            // biome-ignore lint/suspicious/noArrayIndexKey: four fixed cut points
            key={i}
            type="number"
            min={0}
            step="any"
            aria-label={`${label}, cut point ${i + 1} (${unit})`}
            aria-invalid={error !== null}
            aria-describedby={error === null ? undefined : "cut-error"}
            value={v}
            onChange={(e) => {
              const next = [...draft[key]];
              next[i] = e.target.value;
              setDraft({ ...draft, [key]: next });
            }}
            className="h-9 w-20 rounded-sm border border-edge bg-card px-2 text-right font-num tabular-nums"
          />
        ))}
      </div>
      <p className="text-small text-muted">
        {unit}. Now {SOURCE_TEXT[cutPoints[key].source]}.
      </p>
    </fieldset>
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 border-y border-hairline py-4 print:hidden">
        <Label as="span">Analyst view</Label>
        <label className="ml-auto flex items-center gap-2">
          <Label as="span">Group</Label>
          <select
            aria-label="Group"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value as GroupFilter);
              setShowAll(false);
            }}
            className="h-8 rounded-sm border border-edge bg-card px-2 text-small"
          >
            <option value="all">All customers</option>
            {SEGMENTS.map((s) => (
              <option key={s} value={s}>
                {group(s)}
              </option>
            ))}
            <option value="left-out">Left out of scoring</option>
          </select>
        </label>
      </div>

      <h2 className="sr-only">Score map and scorecard</h2>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Chart
          title="Where customers sit"
          reading="Each square counts customers by how recently and how often they buy. Top right is best."
          option={heatOption}
          height={300}
          table={{
            head: ["Recency score", "Orders score", "Customers"],
            rows: [...heat.grid].map(([k, c]) => [...k.split(","), c] as [string, string, number]),
          }}
        />
        <Card title="Scorecard">
          <table className="w-full text-table">
            <thead>
              <tr>
                <th className={`${th} text-left`}>Measure</th>
                <th className={`${th} text-right`}>Value</th>
                <th className={`${th} text-left`}>Rating</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.kpis.map((k) => (
                <tr key={k.kpi}>
                  <td className={td}>
                    {RFM_TILE_TEXT[k.kpi].plain}
                    <span className="block text-small text-muted">{RFM_TILE_TEXT[k.kpi].good}</span>
                  </td>
                  <td className={`${td} ${num}`}>{kpiValue(k.kpi, k.value, live.currency)}</td>
                  <td className={td}>
                    {k.band ? (
                      <BandTag word={WORD[k.band]} />
                    ) : (
                      <span className="text-muted">No rating</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <section
        aria-labelledby="cuts-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6 print:hidden"
      >
        <h2 id="cuts-heading" className="font-head text-section font-semibold">
          Score cut points
        </h2>
        <p className="mt-2 text-small text-ink-2">
          Each customer gets 1 to 5 on three counts. These numbers are where one score ends and the
          next begins, best score first. Change them and press Rescore to see your groups move.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-8">
          {cut("recency", "Days since last order", "days")}
          {cut("frequency", "Number of orders", "orders")}
          {cut("monetary", "Total spent", live.currency)}
          <div className="flex gap-4 pb-7">
            <Button
              disabled={!canRescore || error !== null}
              onClick={() => {
                onRescore(parseDraft(draft));
              }}
            >
              Rescore
            </Button>
            <Button
              kind="text"
              onClick={() => {
                setDraft(draftFrom(base));
                onRescore(null);
              }}
            >
              Reset
            </Button>
          </div>
        </div>
        <p id="cut-error" role="status" className="mt-2 text-small text-act-fg">
          {error}
        </p>
      </section>

      <section
        aria-labelledby="rows-heading"
        className="rounded-card border border-hairline bg-card shadow-card p-6"
      >
        <h2 id="rows-heading" className="font-head text-section font-semibold">
          Customer by customer ({list.length})
        </h2>
        {list.length === 0 ? (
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
                    "Customer",
                    "Group",
                    "Last order",
                    "Days",
                    "Orders",
                    "Spent",
                    "R",
                    "F",
                    "M",
                    "Score",
                    "Status",
                  ].map((h, i) => (
                    <th key={h} className={`${th} ${i > 3 && i < 11 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.sourceRow}>
                    <td className={`${td} font-num`}>{r.sourceRow}</td>
                    <td className={td}>
                      {r.customerName}{" "}
                      <span className="font-num text-small text-muted">{r.customerId}</span>
                    </td>
                    <td className={td}>{r.segment === null ? "Not scored" : group(r.segment)}</td>
                    <td className={`${td} font-num tabular-nums`}>{r.lastPurchaseDate ?? "n/a"}</td>
                    <td className={`${td} ${num}`}>{whole(r.daysSince)}</td>
                    <td className={`${td} ${num}`}>{whole(r.totalPurchases)}</td>
                    <td className={`${td} ${num}`}>{money(r.totalRevenue)}</td>
                    <td className={`${td} ${num}`}>{r.rScore ?? "n/a"}</td>
                    <td className={`${td} ${num}`}>{r.fScore ?? "n/a"}</td>
                    <td className={`${td} ${num}`}>{r.mScore ?? "n/a"}</td>
                    <td className={`${td} ${num}`}>{r.composite ?? "n/a"}</td>
                    <td className={td}>
                      {r.cleanedFlag === "flagged"
                        ? ROW_STATUS_TEXT.flagged.plain
                        : r.churnRisk === "high"
                          ? ROW_STATUS_TEXT.highChurn.plain
                          : ROW_STATUS_TEXT.ready.plain}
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
          <div className="mt-4 flex flex-wrap items-center gap-4 print:hidden">
            <p className="text-small text-ink-2">
              Showing {shown.length} of {list.length} rows.
              {shown.length < list.length ? " The CSV file has all of them." : ""}
            </p>
            <Button kind="secondary" onClick={() => setShowAll(!showAll)}>
              {showAll ? `Show the first ${PREVIEW_ROWS} only` : `Show all ${list.length} rows`}
            </Button>
          </div>
        )}
      </section>

      <Card title="How the scores work">
        <div className="grid grid-cols-1 gap-6 text-small text-ink-2 lg:grid-cols-2">
          <div>
            <p>
              Each customer gets three scores from 1 to 5: how recently they bought, how often, and
              how much they spent. Recency and orders place a customer in one of the squares on the
              map. Orders and spend together set how strong they are.
            </p>
            <p className="mt-3">
              Likely to leave means a recency score of 2 or less. A row with a problem, such as a
              missing date, is left out of the scores and shown with its reason.
            </p>
            <p className="mt-3">
              Cut points: {SOURCE_TEXT[cutPoints.recency.source]} for days,{" "}
              {SOURCE_TEXT[cutPoints.frequency.source]} for orders and{" "}
              {SOURCE_TEXT[cutPoints.monetary.source]} for spend. The standard values are{" "}
              {DEFAULT_THRESHOLDS.recency.join(", ")} days,{" "}
              {DEFAULT_THRESHOLDS.frequency.join(", ")} orders and{" "}
              {DEFAULT_THRESHOLDS.monetary.join(", ")} spent.
            </p>
          </div>
          <dl className="m-0 [&_dd]:m-0">
            {SEGMENTS.map((s) => (
              <div key={s} className="border-b border-hairline py-2 first:pt-0">
                <dt className="font-head font-semibold text-ink">
                  {group(s)}{" "}
                  <span className="font-normal text-muted">{RFM_SEGMENT_TEXT[s].original}</span>
                </dt>
                <dd>{RFM_SEGMENT_TEXT[s].meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>
    </>
  );
}
