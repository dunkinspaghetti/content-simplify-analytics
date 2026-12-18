// Steps 2 and 3 for a chosen file. Step 2 picks the row that holds the column names and matches
// each column of the file to what the analysis needs. Step 3 shows the data check in plain words
// and runs the analysis. Choices apply to this file only. Nothing is stored.

import { type ReactNode, useMemo, useState } from "react";
import type { RunWarning } from "../engines/shared/run-result.ts";
import { columnsFor, type EngineChoice } from "./columns.ts";
import { todayIso } from "./format.ts";
import {
  autoMatch,
  buildMappedTable,
  type ColumnChoices,
  columnValues,
  countBikramSambat,
  dateFieldFor,
  describeDates,
  fractionFields,
  HEADER_PREVIEW_ROWS,
  missingMessage,
  planColumns,
  suggestHeaderRow,
} from "./import-mapping.ts";
import {
  type ClvOptions,
  type Derived,
  deriveCustomers,
  type OrdersTarget,
  orderLines,
  orderNotes,
} from "./orders-mode.ts";
import { SCROLL_REGION } from "./Plain.tsx";
import { checkTable, DATA_CHECK_LINES, type DataCheck } from "./run-table.ts";
import { Nav, Title } from "./Shell.tsx";
import { BandTag, Button, Card, Check, Label, TD, TH, type Word } from "./shell/ui.tsx";
import type { SheetTable } from "./xlsx.ts";

// What the run needs besides the table: the report date, and the notes from the orders shortcut.
export interface RunExtra {
  asOfDate?: string;
  notes?: RunWarning[];
  example?: boolean;
}

// Orders file only: what the orders are added up for.
type Target = OrdersTarget;

// The typed values of the Report date and business cards. They live above the matcher so a change
// of header row or sheet does not clear them.
interface Typed {
  asOf: string;
  margin: string;
  cac: string;
  lifespan: string;
}

interface Props {
  engine: EngineChoice;
  fileName: string;
  sheets: readonly SheetTable[];
  currency: string;
  busy: boolean;
  // 2 is the column match, 3 is the data check. The choices live here, so they survive the switch.
  step: 2 | 3;
  onStep: (step: 2 | 3) => void;
  onRun: (table: string[][], extra: RunExtra) => void;
  onCancel: () => void;
  // The label of the button that leaves step 3.
  runLabel: string;
  // The survey file only: the matched customer file, so answers can be checked against it.
  customers?: string[][] | undefined;
  // Orders file only: the tool the orders are added up for.
  target?: Target;
}

function fileColumnName(header: string, index: number): string {
  const name = header.trim();
  return name === "" ? `Column ${index + 1} (no name)` : name;
}

function shorten(text: string): string {
  return text.length > 24 ? `${text.slice(0, 23)}...` : text;
}

export function ImportStep({ sheets, engine, ...rest }: Props) {
  const [typed, setTyped] = useState<Typed>({
    asOf: todayIso(),
    margin: "",
    cac: "",
    lifespan: "",
  });
  const [sheetIndex, setSheetIndex] = useState(0);
  const sheet = sheets[sheetIndex] ?? sheets[0];
  const table = sheet?.table ?? [];
  const [headerRow, setHeaderRow] = useState(() => suggestHeaderRow(engine, table));

  const suggested = useMemo(() => suggestHeaderRow(engine, table), [engine, table]);
  const firstRowMissing = useMemo(
    () => missingMessage(engine, autoMatch(engine, table[0] ?? [])) !== null,
    [engine, table],
  );

  function pickSheet(next: number) {
    setSheetIndex(next);
    setHeaderRow(suggestHeaderRow(engine, sheets[next]?.table ?? []));
  }

  const previewCount = Math.min(table.length, Math.max(HEADER_PREVIEW_ROWS, headerRow + 1));
  const previewRows = table.slice(0, previewCount);
  const width = Math.max(1, ...previewRows.map((r) => r.length));

  const picker = (
    <>
      {sheets.length > 1 && (
        <label className="mb-6 flex items-center gap-3 text-small">
          Sheet
          <select
            value={sheetIndex}
            onChange={(e) => pickSheet(Number(e.target.value))}
            className="h-8 rounded-sm border border-edge bg-card px-2"
          >
            {sheets.map((s, i) => (
              <option key={s.name} value={i}>
                {s.name} ({s.table.length} rows)
              </option>
            ))}
          </select>
        </label>
      )}
      <details
        className="mb-6 rounded-card border border-hairline bg-card shadow-card p-6"
        open={firstRowMissing || suggested !== 0}
      >
        <summary className="cursor-pointer font-head text-small font-semibold">
          Which row has your column names? Now: row {headerRow + 1}
          {suggested !== 0 ? ` (row ${suggested + 1} looks best)` : ""}
        </summary>
        <p className="my-3 text-small text-ink-2">
          The column names are the short titles above the data, such as "Date" or "Amount". Pick the
          row that holds them. Rows above it are ignored.
        </p>
        <div {...SCROLL_REGION} className="overflow-x-auto">
          <table className="w-full text-table">
            <tbody>
              {previewRows.map((row, r) => (
                // The row position is the only identity a preview row has.
                // biome-ignore lint/suspicious/noArrayIndexKey: see above
                <tr key={r} className={r === headerRow ? "bg-sunken" : undefined}>
                  <td className={TD}>
                    <label className="flex items-center gap-2 whitespace-nowrap">
                      <input
                        type="radio"
                        name="header-row"
                        checked={r === headerRow}
                        onChange={() => setHeaderRow(r)}
                      />
                      Row {r + 1}
                    </label>
                  </td>
                  {Array.from({ length: width }, (_, c) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: columns have no id
                    <td key={c} className={TD}>
                      {shorten(row[c] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );

  return (
    <ColumnMatcher
      key={`${sheetIndex}-${headerRow}`}
      engine={engine}
      table={table}
      headerRow={headerRow}
      picker={picker}
      typed={typed}
      onTyped={(next) => setTyped((t) => ({ ...t, ...next }))}
      {...rest}
    />
  );
}

type MatcherProps = Omit<Props, "sheets"> & {
  table: readonly (readonly string[])[];
  headerRow: number;
  picker: ReactNode;
  typed: Typed;
  onTyped: (next: Partial<Typed>) => void;
};

function ColumnMatcher({
  engine,
  fileName,
  table,
  headerRow,
  picker,
  currency,
  busy,
  step,
  onStep,
  onRun,
  onCancel,
  runLabel,
  customers,
  target,
  typed,
  onTyped,
}: MatcherProps) {
  const headers = table[headerRow] ?? [];
  const auto = useMemo(() => autoMatch(engine, headers), [engine, headers]);
  // Only the fields the user changed are kept here. The rest follow the automatic match.
  const [overrides, setOverrides] = useState<Record<number, number | null>>({});
  const [convert, setConvert] = useState(false);

  const choices: ColumnChoices = auto.map((a, d) => (d in overrides ? (overrides[d] ?? null) : a));
  const plans = planColumns(engine, table, headerRow, choices);
  const missing = missingMessage(engine, choices);

  // Give a field to a file column (d is -1 for not used). The column's old field and the field's
  // old column are both freed.
  function setField(column: number, d: number) {
    setOverrides((current) => {
      const next = { ...current };
      choices.forEach((c, k) => {
        if (c === column) next[k] = null;
      });
      if (d >= 0) next[d] = column;
      return next;
    });
  }

  const dateIndex = plans.find((p) => p.def.field === dateFieldFor(engine))?.index ?? null;
  const dateValues = columnValues(table, headerRow, dateIndex);
  const dates =
    engine === "rfm" || engine === "clv-survey" || engine === "orders"
      ? describeDates(dateValues)
      : null;
  const bsCount = countBikramSambat(dateValues);
  const fractions = fractionFields(engine, table, headerRow, choices);
  const dataRows = Math.max(0, table.length - headerRow - 1);
  const mapped =
    missing === null && dataRows > 0
      ? buildMappedTable(engine, table, headerRow, choices, {
          convertFields: convert ? fractions : [],
        })
      : null;
  // The Report date card: RFM in both modes, and CLV-NPS when it starts from orders (a customer file
  // has no dates to count to).
  const fromOrders = engine === "orders";
  const showDate = engine === "rfm" || fromOrders;
  const clvOrders = fromOrders && target === "clv-nps";
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(typed.asOf);
  const num = (text: string) => (text.trim() === "" ? undefined : Number(text));
  const margin = num(typed.margin);
  const cac = num(typed.cac);
  const lifespan = num(typed.lifespan);
  let optionsError: string | null = null;
  if (showDate && !dateOk) optionsError = "Pick a report date.";
  else if (clvOrders && (margin === undefined || !(margin >= 0 && margin <= 100)))
    optionsError = "Type your margin as a number from 0 to 100.";
  else if (clvOrders && cac !== undefined && !(cac >= 0))
    optionsError = "Acquisition cost must be 0 or more, or left blank.";
  else if (clvOrders && lifespan !== undefined && !(lifespan > 0))
    optionsError = "Customer lifespan must be more than 0 years, or left blank.";

  // ponytail: the engine runs on every render of step 3 (a few ms for 5000 rows). Memoise if the
  // checkbox ever feels slow.
  let check: DataCheck | string | null = null;
  let derived: Derived | null = null;
  if (step === 3 && mapped && optionsError === null) {
    try {
      if (fromOrders) {
        derived = deriveCustomers(
          mapped,
          target ?? "rfm",
          typed.asOf,
          clvOrders ? ({ margin, cac, lifespan } as ClvOptions) : undefined,
        );
        check = checkTable(target ?? "rfm", derived.table, currency, undefined, typed.asOf);
        check.warnings = [...orderLines(derived.warnings), ...check.warnings];
      } else
        check = checkTable(engine, mapped, currency, customers, showDate ? typed.asOf : undefined);
    } catch (e) {
      check = e instanceof Error ? e.message : "The data could not be checked.";
    }
  }

  if (step === 2) {
    const columnDefs = columnsFor(engine);
    return (
      <>
        <Title
          step={2}
          lead={`${fileName}. We matched your columns by their names. Check each one; change any that is wrong. Nothing you choose here is saved.`}
        />
        {picker}
        <Card title="Your columns">
          <div {...SCROLL_REGION} className="overflow-x-auto">
            <table className="w-full text-table">
              <thead className="bg-sunken">
                <tr>
                  <th className={TH}>Your column</th>
                  <th className={TH}>First value</th>
                  <th className={TH}>What it means</th>
                  <th className={TH}>Match</th>
                </tr>
              </thead>
              <tbody>
                {headers.map((h, i) => {
                  const d = choices.indexOf(i);
                  const sample = table[headerRow + 1]?.[i] ?? "";
                  return (
                    // biome-ignore lint/suspicious/noArrayIndexKey: file columns are identified by position
                    <tr key={i}>
                      <td className={`${TD} font-head font-semibold`}>{fileColumnName(h, i)}</td>
                      <td className={`${TD} font-num tabular-nums text-ink-2`}>
                        {sample === "" ? "-" : shorten(sample)}
                      </td>
                      <td className={TD}>
                        <select
                          aria-label={`What ${fileColumnName(h, i)} means`}
                          value={d}
                          disabled={busy}
                          onChange={(e) => setField(i, Number(e.target.value))}
                          className="h-8 w-56 rounded-sm border border-edge bg-card px-2"
                        >
                          <option value={-1}>Not used</option>
                          {columnDefs.map((c, k) => (
                            <option key={c.field} value={k}>
                              {c.label}
                              {c.required ? " *" : ""}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={`${TD} text-primary`}>
                        {d >= 0 && (
                          <span className="inline-flex items-center gap-1.5 font-head text-small font-semibold">
                            <Check />{" "}
                            {auto[d] === i && !(d in overrides)
                              ? "Matched by name"
                              : "Chosen by you"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-small text-muted">
            Columns marked * are needed. Columns set to Not used are ignored.
          </p>
        </Card>
        {missing && (
          <p role="alert" className="mt-4 text-small text-act-fg">
            {missing}
          </p>
        )}
        {dataRows === 0 && (
          <p className="mt-4 text-small text-muted">There are no data rows below that row.</p>
        )}
        <Nav>
          <Button disabled={busy || mapped === null} onClick={() => onStep(3)}>
            Check the data
          </Button>
          <Button kind="text" disabled={busy} onClick={onCancel}>
            Back
          </Button>
        </Nav>
      </>
    );
  }

  const findings: { key: string; word: Word; node: ReactNode; alert?: boolean }[] = [];
  if (check && typeof check === "object") {
    findings.push({
      key: "rows",
      word: "Good",
      node: derived
        ? `${mapped ? mapped.length - 1 : 0} orders read and added up into ${check.rows} customers, ${check.used} will be used.`
        : `${check.rows} row${check.rows === 1 ? "" : "s"} read, ${check.used} will be used.`,
    });
    if (derived && derived.ordersLeftOut > 0)
      findings.push({
        key: "left-out",
        word: "Watch",
        node: `${derived.ordersLeftOut} order${derived.ordersLeftOut === 1 ? " was" : "s were"} left out. The reasons are listed with your results.`,
      });
    if (derived?.lifespan) {
      const { years, source } = derived.lifespan;
      const shown = Number(years.toFixed(1));
      findings.push({
        key: "lifespan",
        word: source === "default" ? "Watch" : "Good",
        node:
          source === "data"
            ? `Customer lifespan: ${shown} years, worked out from how long your customers keep buying.`
            : source === "user"
              ? `Customer lifespan: ${shown} years, the number you typed.`
              : `Customer lifespan: ${shown} years, assumed because there is not enough order history to work it out. Type your own to change it.`,
      });
    }
    if (check.flagged > 0 && !derived)
      findings.push({
        key: "flagged",
        word: "Watch",
        node: `${check.flagged} will be left out or flagged.`,
      });
    for (const w of check.warnings.slice(0, DATA_CHECK_LINES))
      findings.push({ key: w, word: "Watch", node: w });
    if (check.warnings.length > DATA_CHECK_LINES)
      findings.push({
        key: "more",
        word: "Watch",
        node: `And ${check.warnings.length - DATA_CHECK_LINES} more. All of them are listed with your results.`,
      });
  }
  if (typeof check === "string")
    findings.push({ key: "error", word: "Act", node: check, alert: true });
  if (dates && dates.examples.length > 0) {
    findings.push({
      key: "dates",
      word: "Good",
      node: `How your dates were read: ${dates.examples.join("; ")}.`,
    });
    if (dates.dayFirstGuesses > 0)
      findings.push({
        key: "dayfirst",
        word: "Watch",
        node: "Dates written like 03/07/2025 are read with the day first (3 July). If your file puts the month first, change the date format in your file before you upload it.",
      });
    if (dates.unreadable > 0)
      findings.push({
        key: "unreadable",
        word: "Watch",
        node: `${dates.unreadable} date value${dates.unreadable === 1 ? "" : "s"} could not be read. Those rows are left out of the results and listed with them.`,
      });
  }
  if (bsCount > 0)
    findings.push({
      key: "bs",
      word: "Act",
      alert: true,
      node: `${bsCount} of your dates ${bsCount === 1 ? "has" : "have"} a year between 2070 and 2090. These look like Nepali (Bikram Sambat) dates. This version needs English (AD) dates, such as 2026-09-03. Change the dates in your file before you upload it, or the results will be wrong.`,
    });
  if (fractions.length > 0)
    findings.push({
      key: "fractions",
      word: "Watch",
      node: (
        <>
          These look like fractions, the analysis expects 25 for 25 percent. Every value in "
          {columnsFor(engine).find((c) => c.field === fractions[0])?.label}" is between 0 and 1.
          <label className="mt-2 flex items-center gap-2">
            <input
              type="checkbox"
              checked={convert}
              disabled={busy}
              onChange={(e) => setConvert(e.target.checked)}
            />
            Multiply these values by 100 (0.25 becomes 25)
          </label>
        </>
      ),
    });

  return (
    <>
      <Title
        step={3}
        lead="What we found in your file, in plain words. Nothing was changed without telling you."
      />
      <div className="grid grid-cols-12 gap-6">
        <Card title="Findings" className="col-span-8 self-start">
          <ul>
            {findings.map((f) => (
              <li
                key={f.key}
                className="flex items-start gap-4 border-b border-hairline py-3 last:border-0"
              >
                <span className="w-20 shrink-0">
                  <BandTag word={f.word} />
                </span>
                <span role={f.alert ? "alert" : undefined}>{f.node}</span>
              </li>
            ))}
          </ul>
        </Card>
        <div className="col-span-4 flex flex-col gap-6">
          {showDate && (
            <Card title="Report date">
              <label className="flex flex-col gap-2">
                <Label as="span">Score customers as of</Label>
                <input
                  type="date"
                  value={typed.asOf}
                  disabled={busy}
                  onChange={(e) => onTyped({ asOf: e.target.value })}
                  className="h-9 rounded-sm border border-edge bg-card px-2 font-num"
                />
              </label>
              <p className="mt-3 text-small text-ink-2">
                {clvOrders
                  ? "Order history is counted up to this date."
                  : "Days since the last order are counted to this date."}
              </p>
            </Card>
          )}
          {clvOrders && (
            <Card title="About your business">
              <div className="flex flex-col gap-4">
                {(
                  [
                    [
                      "margin",
                      "Gross margin (percent)",
                      "Out of 100 of sales, how much is left after your cost of goods. Write 40 for 40 percent.",
                    ],
                    [
                      "cac",
                      "Cost to win a customer (optional)",
                      "What it cost you to win one customer. Leave it blank if you do not know.",
                    ],
                    [
                      "lifespan",
                      "Years a customer stays (optional)",
                      "Leave it blank and we work it out from your orders.",
                    ],
                  ] as const
                ).map(([key, label, help]) => (
                  <label key={key} className="flex flex-col gap-1">
                    <Label as="span">{label}</Label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={typed[key]}
                      disabled={busy}
                      aria-describedby={`help-${key}`}
                      onChange={(e) => onTyped({ [key]: e.target.value })}
                      className="h-9 rounded-sm border border-edge bg-card px-2 font-num"
                    />
                    <span id={`help-${key}`} className="text-small text-ink-2">
                      {help}
                    </span>
                  </label>
                ))}
              </div>
            </Card>
          )}
          {optionsError && (
            <p
              className={`text-small ${clvOrders && typed.margin.trim() === "" ? "text-muted" : "text-act-fg"}`}
            >
              {optionsError}
            </p>
          )}
        </div>
      </div>
      <Nav>
        <Button
          disabled={
            busy ||
            mapped === null ||
            typeof check === "string" ||
            optionsError !== null ||
            (fromOrders && derived === null)
          }
          onClick={() => {
            if (!mapped) return;
            if (derived)
              onRun(derived.table, { asOfDate: typed.asOf, notes: orderNotes(derived.warnings) });
            else onRun(mapped, showDate ? { asOfDate: typed.asOf } : {});
          }}
        >
          {runLabel}
        </Button>
        <Button kind="text" disabled={busy} onClick={() => onStep(2)}>
          Back
        </Button>
      </Nav>
    </>
  );
}
