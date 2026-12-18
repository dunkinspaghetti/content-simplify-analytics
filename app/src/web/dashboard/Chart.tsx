// One chart card per design.md (Charts): title, reading line, the chart, and a "Show as table" view.
import { type ReactNode, useEffect, useRef, useState } from "react";

type Option = Record<string, unknown>;
export interface ChartTable {
  head: readonly string[];
  rows: readonly (readonly (string | number)[])[];
}

// ponytail: ECharts loads on first chart. The lazy chunk is not part of the first-load budget.
const load = () => import("./echarts-setup.ts");

export function Chart({
  title,
  reading,
  option,
  table,
  height = 280,
  children,
}: {
  title: string;
  reading: string;
  option: Option;
  table: ChartTable;
  height?: number;
  children?: ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [asTable, setAsTable] = useState(false);
  // The chart script could not load (for example the connection dropped): the table still works.
  const [failed, setFailed] = useState(false);
  // No rows to draw: say so in words, never a blank frame.
  const empty = table.rows.length === 0;

  useEffect(() => {
    if (asTable || empty || !el.current) return;
    // The chart script loads on first use. If this effect is cleaned up first (the person switches
    // to the table, the page changes), nothing is drawn.
    let cancelled = false;
    let dispose = () => {};
    const node = el.current;
    load()
      .then(({ echarts }) => {
        if (cancelled) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const chart = echarts.init(node, "cs", { renderer: "svg" });
        chart.setOption({ animation: !reduce, ...option });
        // A new width from the window, a printed page or the layout all resize the drawing.
        const watch = new ResizeObserver(() => chart.resize());
        watch.observe(node);
        dispose = () => {
          watch.disconnect();
          chart.dispose();
        };
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      dispose();
    };
  }, [option, asTable, empty]);

  return (
    <figure
      data-chart
      className="m-0 flex flex-col rounded-card border border-hairline bg-card shadow-card p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 data-chart-title className="font-head text-chart-title font-semibold">
            {title}
          </h3>
          <figcaption className="mt-1 text-small text-ink-2">{reading}</figcaption>
        </div>
        {!empty && (
          <button
            type="button"
            className="shrink-0 cursor-pointer print:hidden border-0 bg-transparent p-0 font-head text-small font-semibold text-secondary underline-offset-4 hover:underline"
            onClick={() => setAsTable(!asTable)}
          >
            {asTable ? "Show as chart" : "Show as table"}
          </button>
        )}
      </div>
      {empty ? (
        <p className="mt-4 text-ink-2">There is nothing to chart yet for this view.</p>
      ) : asTable ? (
        <table className="mt-4 w-full text-table">
          <thead className="bg-sunken">
            <tr>
              {table.head.map((h, i) => (
                <th
                  key={h}
                  className={`px-3 py-2 font-head text-label font-semibold text-muted ${i ? "text-right" : "text-left"}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.join("|")} className="border-b border-hairline">
                {r.map((c, i) => (
                  <td
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed column order
                    key={i}
                    className={`px-3 py-2 ${i ? "text-right font-num tabular-nums" : ""}`}
                  >
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : failed ? (
        <p role="alert" className="mt-4 text-ink-2">
          The chart could not be drawn. Press Show as table to read the same numbers.
        </p>
      ) : (
        <div
          ref={el}
          role="img"
          aria-label={`${title}. ${reading}`}
          className="mt-4"
          style={{ height }}
        />
      )}
      {!asTable && !empty && children}
    </figure>
  );
}
