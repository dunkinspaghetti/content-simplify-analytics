// Display formatting for the results page. Engines return numbers and codes, labels live here.

import type { Band } from "../engines/shared/run-result.ts";

export const BAND_LABEL: Record<Band, string> = {
  healthy: "Healthy",
  monitor: "Monitor",
  critical: "Critical",
};

export function percent(value: number | null, digits = 2): string {
  return value === null ? "n/a" : `${(value * 100).toFixed(digits)}%`;
}

export function ratio(value: number | null): string {
  return value === null ? "n/a" : `${value.toFixed(2)}x`;
}

export function whole(value: number | null): string {
  return value === null ? "n/a" : Math.round(value).toLocaleString("en-US");
}

export function money(value: number | null): string {
  return value === null
    ? "n/a"
    : value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function score(value: number | null): string {
  return value === null ? "n/a" : value.toFixed(1);
}

// Local calendar date as YYYY-MM-DD, the report date sent with each run.
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Currencies offered in the setting. The code is only a label, nothing is converted.
export const CURRENCIES = ["NPR", "INR", "USD", "EUR", "GBP", "AUD", "AED", "MYR"] as const;

// A money amount with its label, for tiles: "NPR 185,890".
export function withCurrency(currency: string, value: number | null): string {
  return value === null ? "n/a" : `${currency} ${whole(value)}`;
}
