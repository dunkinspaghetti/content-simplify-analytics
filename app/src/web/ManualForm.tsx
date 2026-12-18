import { useState } from "react";
import { RACE_COLUMNS } from "./columns.ts";
import { SCROLL_REGION } from "./Plain.tsx";
import { Nav, Title } from "./Shell.tsx";
import { Button, Card, TD, TH } from "./shell/ui.tsx";

const BLANK_ROWS = 3;

const blankRow = () => RACE_COLUMNS.map(() => "");

interface Props {
  disabled: boolean;
  // Called with the header, the non-blank rows, and the form row number of each of those rows.
  onRun: (table: string[][], rowMap: number[]) => void;
  onBack: () => void;
}

// Typed entry for small RACE datasets. It builds the same text table a CSV gives, so it uses the
// same header mapping, validation and run path.
export function ManualForm({ disabled, onRun, onBack }: Props) {
  const [rows, setRows] = useState<string[][]>(() => Array.from({ length: BLANK_ROWS }, blankRow));
  const [message, setMessage] = useState<string | null>(null);

  function setCell(r: number, c: number, value: string) {
    setRows((current) =>
      current.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? value : cell)) : row)),
    );
  }

  function run() {
    const filled: string[][] = [];
    const rowMap: number[] = [];
    rows.forEach((row, i) => {
      if (row.some((cell) => cell.trim() !== "")) {
        filled.push(row);
        rowMap.push(i + 1);
      }
    });
    if (filled.length === 0) {
      setMessage("Type at least one row, or use the example rows.");
      return;
    }
    setMessage(null);
    onRun([RACE_COLUMNS.map((c) => c.label), ...filled], rowMap);
  }

  return (
    <>
      <Title
        step={2}
        heading="Type your rows"
        lead="One row per period and channel. Columns marked * are required."
      />
      <Card>
        <div {...SCROLL_REGION} className="overflow-x-auto">
          <table className="w-full text-table">
            <thead className="bg-sunken">
              <tr>
                <th className={TH}>Row</th>
                {RACE_COLUMNS.map((c) => (
                  <th key={c.field} className={TH}>
                    {c.label}
                    {c.required ? " *" : ""}
                  </th>
                ))}
                <th className={TH}>
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                // Rows have no id of their own, and removing one renumbers the rest, so the position is the key.
                // biome-ignore lint/suspicious/noArrayIndexKey: see above
                <tr key={r}>
                  <td className={TD}>{r + 1}</td>
                  {RACE_COLUMNS.map((c, j) => (
                    <td key={c.field} className={TD}>
                      <input
                        type="text"
                        value={row[j] ?? ""}
                        disabled={disabled}
                        aria-label={`${c.label}, row ${r + 1}`}
                        onChange={(e) => setCell(r, j, e.target.value)}
                        className="h-8 w-28 rounded-sm border border-edge bg-card px-2"
                      />
                    </td>
                  ))}
                  <td className={TD}>
                    <button
                      type="button"
                      disabled={disabled || rows.length === 1}
                      onClick={() => setRows((current) => current.filter((_, i) => i !== r))}
                      aria-label={`Remove row ${r + 1}`}
                      className="font-head text-small font-semibold text-secondary hover:underline disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex gap-3">
          <Button
            kind="secondary"
            disabled={disabled}
            onClick={() => setRows((current) => [...current, blankRow()])}
          >
            Add row
          </Button>
          <Button
            kind="secondary"
            disabled={disabled}
            onClick={() =>
              setRows([0, 1, 2].map((i) => RACE_COLUMNS.map((c) => c.examples[i] ?? "")))
            }
          >
            Use example rows
          </Button>
        </div>
      </Card>
      {message && (
        <p role="alert" className="mt-4 text-small text-act-fg">
          {message}
        </p>
      )}
      <Nav>
        <Button disabled={disabled} onClick={run}>
          Run analysis
        </Button>
        <Button kind="text" onClick={onBack}>
          Back
        </Button>
      </Nav>
    </>
  );
}
