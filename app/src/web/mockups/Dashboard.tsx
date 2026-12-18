import { useMemo, useState } from "react";
import {
  DEFAULT_THRESHOLDS,
  KPI_BENCHMARK,
  type RfmKpiId,
  type RfmSegment,
  type RfmThresholds,
  SEGMENTS,
} from "../../engines/rfm/constants.ts";
import { Chart } from "../dashboard/Chart.tsx";
import { CARD, INK, SEQ, SERIES } from "../echarts-theme.ts";
import { AS_OF, GROUP, longDate, many, money, pct, run, WORD, type Word } from "./data.ts";
import type { Currency, View } from "./main.tsx";
import { BandTag, Button, Card, Kpi, Label } from "./ui.tsx";

const KPI_NAME: Record<RfmKpiId, string> = {
  totalCustomers: "Customers scored",
  avgComposite: "Average score (3 to 15)",
  totalRevenue: "Total sales",
  championRevenueShare: "Sales from best customers",
  atRiskRevenueShare: "Sales from customers slipping away",
  highChurnCustomers: "Customers likely to leave",
  avgRecencyScore: "Average recency score",
  avgFrequencyScore: "Average frequency score",
};

// Five parts for the share-of-sales bar (design.md: up to five parts, one stacked bar).
const SHARE_PARTS: [string, RfmSegment[]][] = [
  ["Best customers", ["champion"]],
  ["Loyal", ["loyal"]],
  ["Growing", ["potential", "recent"]],
  ["Slipping away", ["at-risk"]],
  ["Gone quiet or lost", ["hibernating", "lost"]],
];

const th = "sticky top-0 bg-sunken px-3 py-2 font-head text-label font-semibold text-muted";
const td = "border-b border-hairline px-3 h-9";

export function Dashboard({ view, currency }: { view: View; currency: Currency }) {
  const [thresholds, setThresholds] = useState<RfmThresholds>(DEFAULT_THRESHOLDS);
  const r = useMemo(() => run(thresholds), [thresholds]);
  const { summary, dashboard } = r.outputs;
  const m = (n: number) => money(n, currency);
  const band = (id: RfmKpiId): Word | undefined => {
    const b = dashboard.kpis.find((k) => k.kpi === id)?.band;
    return b ? WORD[b] : undefined;
  };
  const conc = dashboard.revenueConcentration;

  const byCount = useMemo(
    () =>
      [...dashboard.segments]
        .filter((s) => s.customers > 0)
        .sort((a, b) => b.customers - a.customers),
    [dashboard],
  );
  const shares = useMemo(
    () =>
      SHARE_PARTS.map(
        ([name, segs]) =>
          [
            name,
            segs.reduce((t, s) => t + summary.segmentRevenue[s], 0) / (summary.totalRevenue || 1),
          ] as const,
      ),
    [summary],
  );
  const bestLoyal = summary.segmentCounts.champion + summary.segmentCounts.loyal;

  const countOption = useMemo(
    () => ({
      grid: { left: 140, right: 40, top: 8, bottom: 24 },
      xAxis: { type: "value", minInterval: 1 },
      yAxis: { type: "category", inverse: true, data: byCount.map((s) => GROUP[s.segment]) },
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
      series: shares.map(([name, v], i) => ({
        name,
        type: "bar",
        stack: "all",
        data: [v],
        barWidth: 28,
        itemStyle: { color: SERIES[i], borderColor: CARD, borderWidth: 2 },
        label: { show: i === 0, position: "insideLeft", color: CARD, formatter: () => pct(v) },
      })),
    }),
    [shares],
  );

  const actions = (
    [
      [
        "at-risk",
        "Act",
        (n: number, v: number) => [
          `${many(n, "customer")} who used to buy often ${n === 1 ? "has" : "have"} gone quiet.`,
          "Send a win-back offer this week with a clear end date.",
          `${m(v)} of past sales`,
        ],
      ],
      [
        "potential",
        "Watch",
        (n: number, v: number) => [
          `${many(n, "customer")} bought more than once and could become regulars.`,
          "Thank them and give a reason for the next order within 30 days.",
          `${m(v)} of past sales`,
        ],
      ],
      [
        "champion",
        "Good",
        (n: number, v: number) => [
          `${many(n, "best customer")} bring in ${pct(conc.championRevenuePct)} of sales.`,
          "Keep them close: early access, a personal note, ask for a referral.",
          `${m(v)} of past sales`,
        ],
      ],
    ] as const
  ).filter(([s]) => summary.segmentCounts[s] > 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between">
        <div>
          <Label>Step 4 of 5 · {view} view</Label>
          <h1 className="mt-2 font-title text-page-title font-semibold">Your customers</h1>
          <p className="mt-2 text-ink-2">
            {summary.totalReady} customers scored as of {longDate(AS_OF)}.
          </p>
        </div>
        <Button kind="secondary">Save as PDF</Button>
      </div>

      <div className="grid grid-cols-4 gap-6">
        <Kpi
          hero
          label="Sales from best customers"
          value={pct(conc.championRevenuePct)}
          meaning={`${m(conc.championRevenue)} from ${summary.segmentCounts.champion} best customers.`}
          band={band("championRevenueShare")}
        />
        <Kpi
          label="Total sales"
          value={m(summary.totalRevenue)}
          meaning={`From ${summary.totalReady} customers.`}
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

      <div className="grid grid-cols-2 gap-6">
        <Chart
          title="Customers by group"
          reading={`${bestLoyal} of ${summary.totalReady} customers are best or loyal.`}
          option={countOption}
          table={{
            head: ["Group", "Customers", "Share"],
            rows: byCount.map((s) => [GROUP[s.segment], s.customers, pct(s.pctOfTotal)]),
          }}
        />
        <Chart
          title="Share of sales by group"
          reading={`Best customers bring in ${pct(shares[0]?.[1] ?? 0)} of sales; ${pct(shares[3]?.[1] ?? 0)} sits with customers slipping away.`}
          option={shareOption}
          height={120}
          table={{ head: ["Group", "Share of sales"], rows: shares.map(([n, v]) => [n, pct(v)]) }}
        >
          <dl className="mt-2 grid grid-cols-[auto_1fr_auto] text-table">
            {shares.map(([n, v], i) => (
              <div key={n} className="contents">
                <dt className="flex items-center gap-2 border-b border-hairline py-2">
                  <span aria-hidden="true" className="size-2.5" style={{ background: SERIES[i] }} />
                  {n}
                </dt>
                <dd className="border-b border-hairline py-2 pl-4 text-right font-num tabular-nums text-ink-2">
                  {m(SHARE_PARTS[i]?.[1].reduce((t, s) => t + summary.segmentRevenue[s], 0) ?? 0)}
                </dd>
                <dd className="border-b border-hairline py-2 pl-4 text-right font-num tabular-nums">
                  {pct(v)}
                </dd>
              </div>
            ))}
          </dl>
        </Chart>
      </div>

      <section aria-labelledby="todo">
        <h2 id="todo" className="mb-4 font-head text-section font-semibold">
          What to do first
        </h2>
        <div className="grid grid-cols-3 gap-6">
          {actions.map(([s, w, text]) => {
            const [what, todo, rests] = text(summary.segmentCounts[s], summary.segmentRevenue[s]);
            return (
              <article
                key={s}
                className="flex flex-col gap-3 rounded-card border border-hairline bg-card shadow-card p-6"
              >
                <div className="flex items-center justify-between">
                  <BandTag word={w} />
                  <Label as="span">{GROUP[s]}</Label>
                </div>
                <p>{what}</p>
                <p className="font-head text-small font-semibold">{todo}</p>
                <p className="mt-auto text-small text-muted">Rests on {rests}.</p>
              </article>
            );
          })}
        </div>
      </section>

      {view === "Analyst" && (
        <Analyst r={r} thresholds={thresholds} setThresholds={setThresholds} m={m} />
      )}
    </div>
  );
}

function Analyst({
  r,
  thresholds,
  setThresholds,
  m,
}: {
  r: ReturnType<typeof run>;
  thresholds: RfmThresholds;
  setThresholds: (t: RfmThresholds) => void;
  m: (n: number) => string;
}) {
  const { rows, dashboard } = r.outputs;
  const [segment, setSegment] = useState<RfmSegment | "all">("all");
  const [showAll, setShowAll] = useState(false);
  const [draft, setDraft] = useState(thresholds);

  const heat = useMemo(() => {
    const grid = new Map<string, number>();
    for (const x of rows)
      if (x.rScore && x.fScore)
        grid.set(`${x.rScore},${x.fScore}`, (grid.get(`${x.rScore},${x.fScore}`) ?? 0) + 1);
    const max = Math.max(1, ...grid.values());
    return { grid, max };
  }, [rows]);

  const heatOption = useMemo(() => {
    const data = [];
    for (let rr = 1; rr <= 5; rr++)
      for (let f = 1; f <= 5; f++) {
        const c = heat.grid.get(`${rr},${f}`) ?? 0;
        const step = c === 0 ? 0 : Math.min(5, 1 + Math.floor((c / heat.max) * 5));
        data.push({
          value: [rr - 1, f - 1, c],
          itemStyle: { color: c === 0 ? CARD : SEQ[step], borderColor: CARD, borderWidth: 2 },
          label: { show: c > 0, color: step >= 3 ? CARD : INK },
        });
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
          `R ${(p.value[0] ?? 0) + 1}, F ${(p.value[1] ?? 0) + 1}: ${p.value[2]} customers`,
      },
      series: [{ type: "heatmap", data, label: { show: true } }],
    };
  }, [heat]);

  const list = rows.filter((x) => segment === "all" || x.segment === segment);
  const shown = showAll ? list : list.slice(0, 25);
  const cut = (k: keyof RfmThresholds, label: string, unit: string) => (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-head text-label font-semibold text-muted">{label}</legend>
      <div className="flex gap-2">
        {draft[k].map((v, i) => (
          <input
            // biome-ignore lint/suspicious/noArrayIndexKey: four fixed cut points
            key={i}
            type="number"
            aria-label={`${label}, cut point ${i + 1} (${unit})`}
            value={v}
            onChange={(e) => {
              const next = [...draft[k]] as [number, number, number, number];
              next[i] = Number(e.target.value);
              setDraft({ ...draft, [k]: next });
            }}
            className="h-9 w-20 rounded-sm border border-edge bg-card px-2 text-right font-num tabular-nums"
          />
        ))}
      </div>
      <p className="text-small text-muted">{unit}</p>
    </fieldset>
  );

  return (
    <>
      <div className="flex items-center gap-4 border-y border-hairline py-4">
        <Label as="span">Analyst view</Label>
        <label className="ml-auto flex items-center gap-2">
          <Label as="span">Group</Label>
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value as RfmSegment | "all")}
            className="h-8 rounded-sm border border-edge bg-card px-2 text-small"
          >
            <option value="all">All groups</option>
            {SEGMENTS.map((s) => (
              <option key={s} value={s}>
                {GROUP[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Chart
          title="Where customers sit"
          reading="Each square counts customers by how recently and how often they buy. Top right is best."
          option={heatOption}
          height={300}
          table={{
            head: ["Recency score", "Orders score", "Customers"],
            rows: [...heat.grid].map(
              ([k, c]) => [...k.split(",").map((n) => `${n}`), c] as [string, string, number],
            ),
          }}
        />
        <Card title="Scorecard">
          <table className="w-full text-table">
            <thead>
              <tr>
                <th className={`${th} text-left`}>Measure</th>
                <th className={`${th} text-right`}>Value</th>
                <th className={`${th} text-left`}>Band</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.kpis.map((k) => (
                <tr key={k.kpi} title={KPI_BENCHMARK[k.kpi]}>
                  <td className={td}>{KPI_NAME[k.kpi]}</td>
                  <td className={`${td} text-right font-num tabular-nums`}>
                    {k.value === null
                      ? "n/a"
                      : k.kpi === "totalRevenue"
                        ? m(k.value)
                        : k.kpi.endsWith("Share")
                          ? pct(k.value)
                          : Number.isInteger(k.value)
                            ? k.value
                            : k.value.toFixed(1)}
                  </td>
                  <td className={td}>
                    {k.band ? (
                      <BandTag word={WORD[k.band]} />
                    ) : (
                      <span className="text-muted">No band</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card title="Score thresholds">
        <div className="flex flex-wrap items-end gap-8">
          {cut("recency", "Days since last order", "days, best to worst")}
          {cut("frequency", "Number of orders", "orders, best to worst")}
          {cut("monetary", "Total spent", "amount, best to worst")}
          <div className="flex gap-4 pb-7">
            <Button onClick={() => setThresholds(draft)}>Rescore</Button>
            <Button
              kind="text"
              onClick={() => {
                setDraft(DEFAULT_THRESHOLDS);
                setThresholds(DEFAULT_THRESHOLDS);
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      </Card>

      <Card title={`Customers (${list.length})`}>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling table must take keyboard focus (axe) */}
        <section tabIndex={0} aria-label="Customer table" className="max-h-[560px] overflow-auto">
          <table className="w-full text-table">
            <thead>
              <tr>
                {[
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
                ].map((h, i) => (
                  <th key={h} className={`${th} ${i > 2 ? "text-right" : "text-left"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.sourceRow}>
                  <td className={td}>
                    {x.customerName}{" "}
                    <span className="font-num text-small text-muted">{x.customerId}</span>
                  </td>
                  <td className={td}>{GROUP[x.segment as RfmSegment] ?? "Not scored"}</td>
                  <td className={`${td} font-num tabular-nums`}>{x.lastPurchaseDate}</td>
                  {[
                    x.daysSince,
                    x.totalPurchases,
                    x.totalRevenue === null ? null : m(x.totalRevenue),
                    x.rScore,
                    x.fScore,
                    x.mScore,
                    x.composite,
                  ].map((v, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed column order
                    <td key={i} className={`${td} text-right font-num tabular-nums`}>
                      {v ?? "n/a"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        {list.length > 25 && (
          <div className="mt-4">
            <Button kind="text" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show the first 25" : `Show all ${list.length}`}
            </Button>
          </div>
        )}
      </Card>

      <Card title="How the scores work">
        <div className="grid grid-cols-3 gap-6 text-small text-ink-2">
          <p>
            Each customer gets three scores from 1 to 5: how recently they bought (R), how often (F)
            and how much they spent (M). The cut points are in Score thresholds above.
          </p>
          <p>
            The three add up to a score from 3 to 15. 13 or more is a best customer, 10 to 12 loyal,
            8 to 9 could become loyal, 6 to 7 new, 4 to 5 slipping away, 3 gone quiet.
          </p>
          <p>
            Likely to leave means a recency score of 2 or less and a total of 5 or less. Bands
            follow the benchmarks in the scorecard; hover a row to see one.
          </p>
        </div>
      </Card>
    </>
  );
}
