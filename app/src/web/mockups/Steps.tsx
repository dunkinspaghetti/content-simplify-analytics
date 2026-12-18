import { useMemo } from "react";
import { SEGMENTS } from "../../engines/rfm/constants.ts";
import type { Word } from "./data.ts";
import { AS_OF, GROUP, HEADER, longDate, many, money, run, TABLE } from "./data.ts";
import type { Currency } from "./main.tsx";
import { BandTag, Button, Card, Check, Label } from "./ui.tsx";

export const STEPS = [
  "Data in",
  "Match columns",
  "Data check",
  "Dashboard",
  "What to do next",
] as const;

const FIELDS = [
  ["Customer ID", "C0001", "Needed"],
  ["Customer name", "Maya Rai", "Optional"],
  ["Last purchase date", "2026-09-28", "Needed"],
  ["Number of orders", "14", "Needed"],
  ["Total spent", "4793", "Needed"],
] as const;

const th = "px-3 py-2 text-left font-head text-label font-semibold text-muted";
const td = "border-b border-hairline px-3 py-2";

function Title({ step, lead }: { step: number; lead: string }) {
  return (
    <div className="mb-6 max-w-[720px]">
      <Label>Step {step} of 5</Label>
      <h1 className="mt-2 font-title text-page-title font-semibold">{STEPS[step - 1]}</h1>
      <p className="mt-2 text-ink-2">{lead}</p>
    </div>
  );
}

function Nav({ step, next }: { step: number; next: string }) {
  return (
    <div className="mt-8 flex items-center gap-6 border-t border-hairline pt-6">
      <Button href={`#/rfm/${step + 1}`}>{next}</Button>
      <Button kind="text" href={step > 1 ? `#/rfm/${step - 1}` : "#/"}>
        Back
      </Button>
    </div>
  );
}

function DataIn() {
  return (
    <>
      <Title step={1} lead="Bring a customer list. One row per customer." />
      <div className="grid grid-cols-12 gap-6">
        <Card title="Your file" className="col-span-7">
          <div className="flex h-44 flex-col items-start justify-center gap-3 rounded-card border border-hairline bg-sunken px-6">
            <p>Drop a CSV or Excel file here.</p>
            <Button kind="secondary">Choose a file</Button>
            <p className="text-small text-muted">
              Up to 5,000 rows. The file is read in this tab only.
            </p>
          </div>
        </Card>
        <Card title="No file yet?" className="col-span-5">
          <div className="flex flex-col items-start gap-4">
            <p className="text-small text-ink-2">
              Fill in our template, or look around with made-up data first.
            </p>
            <Button kind="secondary">Download the template</Button>
            <Button href="#/rfm/2">Try the example data</Button>
            <p className="text-small text-ink-2">
              Only have a list of orders?{" "}
              <span className="text-secondary underline underline-offset-4">
                Use the orders shortcut
              </span>{" "}
              and we add them up per customer.
            </p>
          </div>
        </Card>
        <Card title="What the file needs" className="col-span-12">
          <table className="w-full text-table">
            <thead className="bg-sunken">
              <tr>
                <th className={th}>Column</th>
                <th className={th}>Example</th>
                <th className={th}>Needed</th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map(([c, e, n]) => (
                <tr key={c}>
                  <td className={td}>{c}</td>
                  <td className={`${td} font-num tabular-nums text-ink-2`}>{e}</td>
                  <td className={`${td} text-ink-2`}>{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}

function Match() {
  const sample = TABLE[1] ?? [];
  return (
    <>
      <Title
        step={2}
        lead="We matched your columns by their names. Check each one; change any that is wrong."
      />
      <Card title="Your columns">
        <table className="w-full text-table">
          <thead className="bg-sunken">
            <tr>
              <th className={th}>Your column</th>
              <th className={th}>First value</th>
              <th className={th}>What it means</th>
              <th className={th}>Match</th>
            </tr>
          </thead>
          <tbody>
            {HEADER.map((h, i) => (
              <tr key={h}>
                <td className={`${td} font-head font-semibold`}>{h}</td>
                <td className={`${td} font-num tabular-nums text-ink-2`}>{sample[i]}</td>
                <td className={td}>
                  <select
                    aria-label={`What ${h} means`}
                    defaultValue={FIELDS[i]?.[0]}
                    className="h-8 w-56 rounded-sm border border-edge bg-card px-2"
                  >
                    {FIELDS.map(([f]) => (
                      <option key={f}>{f}</option>
                    ))}
                    <option>Not used</option>
                  </select>
                </td>
                <td className={`${td} text-primary`}>
                  <span className="inline-flex items-center gap-1.5 font-head text-small font-semibold">
                    <Check /> Matched by name
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Nav step={2} next="Check the data" />
    </>
  );
}

function DataCheck() {
  const r = run();
  const rows = r.outputs.rows;
  const dates = rows
    .map((x) => x.lastPurchaseDate)
    .filter((d): d is string => d !== null)
    .sort();
  const newest = dates.at(-1) ?? AS_OF;
  const gap = Math.round((Date.parse(AS_OF) - Date.parse(newest)) / 864e5);
  const once = rows.filter((x) => x.totalPurchases === 1).length;
  const findings: [Word, string][] = [
    [
      "Good",
      `${r.inputRowCount} rows read. All ${r.outputs.summary.totalReady} customers have the three things the score needs.`,
    ],
    [
      "Good",
      `Dates were read as year, month, day. The newest order is ${longDate(newest)}, ${gap} days before the report date.`,
    ],
    r.warnings.length === 0
      ? ["Good", "No customer appears twice, and every date and amount could be read."]
      : [
          "Watch",
          `${many(r.warnings.length, "row")} need a look. Each is listed below with its row number.`,
        ],
    [
      "Watch",
      `${once} ${once === 1 ? "customer has" : "customers have"} bought only once. They score low on orders until they come back.`,
    ],
  ];
  return (
    <>
      <Title
        step={3}
        lead="What we found in your file, in plain words. Nothing was changed without telling you."
      />
      <div className="grid grid-cols-12 gap-6">
        <Card title="Findings" className="col-span-8">
          <ul>
            {findings.map(([w, t]) => (
              <li
                key={t}
                className="flex items-start gap-4 border-b border-hairline py-3 last:border-0"
              >
                <span className="w-20 shrink-0">
                  <BandTag word={w} />
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Report date" className="col-span-4">
          <label className="flex flex-col gap-2">
            <Label as="span">Score customers as of</Label>
            <input
              type="date"
              defaultValue={AS_OF}
              className="h-9 rounded-sm border border-edge bg-card px-2 font-num"
            />
          </label>
          <p className="mt-3 text-small text-ink-2">
            Days since the last order are counted to this date.
          </p>
        </Card>
      </div>
      <Nav step={3} next="See the dashboard" />
    </>
  );
}

const PRIORITY = { high: "High", medium: "Medium", low: "Low" } as const;

function Next({ currency }: { currency: Currency }) {
  const r = useMemo(() => run(), []);
  const { planner, summary } = r.outputs;
  const prompt = [
    "I run a small business. Here is a summary of my customers, scored by how recently, how often and how much they buy.",
    `Report date ${AS_OF}. ${summary.totalReady} customers, ${money(summary.totalRevenue, currency)} in sales.`,
    ...SEGMENTS.filter((s) => summary.segmentCounts[s] > 0).map(
      (s) =>
        `${GROUP[s]}: ${many(summary.segmentCounts[s], "customer")}, ${money(summary.segmentRevenue[s], currency)}.`,
    ),
    "Suggest three actions for the next 30 days, cheapest first.",
  ].join("\n");
  return (
    <>
      <Title
        step={5}
        lead="A plan per customer group, your results to keep, and a prompt for an AI assistant."
      />
      <div className="grid grid-cols-12 gap-6">
        <Card title="Plan by group" className="col-span-12">
          <table className="w-full text-table">
            <thead className="bg-sunken">
              <tr>
                {["Group", "Customers", "Channel", "Campaign", "Offer", "Priority"].map((h) => (
                  <th key={h} className={th}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {planner
                .filter((p) => p.customers > 0)
                .map((p) => (
                  <tr key={p.segment}>
                    <td className={`${td} font-head font-semibold`}>{GROUP[p.segment]}</td>
                    <td className={`${td} font-num tabular-nums`}>{p.customers}</td>
                    <td className={td}>{p.channel}</td>
                    <td className={td}>{p.campaignType}</td>
                    <td className={`${td} text-ink-2`}>{p.offer}</td>
                    <td className={td}>
                      <span className="font-head text-label font-semibold">
                        {PRIORITY[p.priority]}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </Card>
        <Card title="Keep your results" className="col-span-5">
          <div className="flex flex-col items-start gap-3">
            <Button kind="secondary">Save as PDF</Button>
            <Button kind="secondary">Download results (CSV)</Button>
            <Button kind="secondary">Download results (Excel)</Button>
            <Button kind="secondary">Save charts as images</Button>
          </div>
        </Card>
        <Card title="Ask an AI assistant" className="col-span-7">
          <p className="mb-3 text-small text-ink-2">
            Copy this into the assistant you use. It holds totals only, no names or customer IDs.
          </p>
          <textarea
            readOnly
            aria-label="Prompt for an AI assistant"
            value={prompt}
            rows={9}
            className="w-full rounded-sm border border-edge bg-card p-3 font-num text-small"
          />
          <div className="mt-3">
            <Button>Copy prompt</Button>
          </div>
        </Card>
      </div>
      <div className="mt-8 flex items-center gap-6 border-t border-hairline pt-6">
        <Button href="#/">Pick another tool</Button>
        <Button kind="text" href="#/rfm/4">
          Back to the dashboard
        </Button>
      </div>
    </>
  );
}

export function StepPage({ step, currency }: { step: number; currency: Currency }) {
  if (step === 1) return <DataIn />;
  if (step === 2) return <Match />;
  if (step === 3) return <DataCheck />;
  return <Next currency={currency} />;
}
