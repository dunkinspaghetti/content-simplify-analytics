// Reads a number the way a sheet cell displays it, with the precision it was shown at, so a
// result can be compared at displayed precision (tests/golden/README.md).

export interface Displayed {
  // In the engine's unit: a percent shown as "4.04%" is 0.0404.
  value: number;
  // Largest absolute difference that still rounds to the displayed text.
  tolerance: number;
}

const LEADING_NUMBER = /^\s*(-?[\d,]*\.?\d+)\s*(%|x)?/;

// Returns null for empty text and for the sheet's dash placeholder.
export function parseDisplayed(text: string): Displayed | null {
  const m = LEADING_NUMBER.exec(text);
  if (!m?.[1]) return null;
  const digits = m[1].replaceAll(",", "");
  const decimals = digits.includes(".") ? (digits.split(".")[1]?.length ?? 0) : 0;
  const isPercent = m[2] === "%";
  const scale = isPercent ? 100 : 1;
  return {
    value: Number(digits) / scale,
    tolerance: (0.5 * 10 ** -decimals) / scale + 1e-9,
  };
}

export function closeTo(actual: number | null, expected: Displayed | null): boolean {
  if (expected === null) return actual === null;
  if (actual === null) return false;
  return Math.abs(actual - expected.value) <= expected.tolerance;
}

export function describeMismatch(what: string, actual: number | null, text: string): string {
  return `${what}: engine gave ${actual === null ? "empty" : actual}, sheet showed "${text}"`;
}
