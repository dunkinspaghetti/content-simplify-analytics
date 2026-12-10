// Small number helpers shared by the engines. Pure, no locale or clock.

// A raw cell as it came from the upload: text, a number, or nothing.
export type RawCell = string | number | null | undefined;

export type ParsedCell =
  | { kind: "blank" }
  | { kind: "number"; value: number }
  | { kind: "invalid" };

const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;
const GROUPED_NUMBER = /^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/;

// Reads one raw cell the way the sheet's VALUE() does for en_US text: plain numbers and numbers
// with thousands commas. Percent signs, currency symbols and words are invalid.
export function parseNumberCell(cell: unknown): ParsedCell {
  if (cell === null || cell === undefined) return { kind: "blank" };
  if (typeof cell === "number") {
    return Number.isFinite(cell) ? { kind: "number", value: cell } : { kind: "invalid" };
  }
  if (typeof cell !== "string") return { kind: "invalid" };
  const text = cell.trim();
  if (text === "") return { kind: "blank" };
  if (PLAIN_NUMBER.test(text)) return { kind: "number", value: Number(text) };
  if (GROUPED_NUMBER.test(text)) return { kind: "number", value: Number(text.replaceAll(",", "")) };
  return { kind: "invalid" };
}

export function trimCell(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  return String(cell).trim();
}

// Sheet pattern: IF((ISNUMBER(d))*(d>0), n/d, ""). Null stands for the empty string.
export function ratio(numerator: number | null, denominator: number | null): number | null {
  if (numerator === null || denominator === null || denominator <= 0) return null;
  return numerator / denominator;
}

export function sum(values: readonly (number | null)[]): number {
  let total = 0;
  for (const v of values) if (v !== null) total += v;
  return total;
}

// Sheet AVERAGEIF: numeric cells only, null when there are none (the sheet wraps this in IFERROR).
export function mean(values: readonly (number | null)[]): number | null {
  let total = 0;
  let count = 0;
  for (const v of values) {
    if (v === null) continue;
    total += v;
    count += 1;
  }
  return count === 0 ? null : total / count;
}
