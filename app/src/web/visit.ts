// The latest result of each tool in this visit, kept in memory only. Nothing is written to
// localStorage, sessionStorage, cookies or IndexedDB, so a reload empties it (privacy page). The
// Business health page reads it, and ToolFlow restores from it when a tool page opens again.

import { useSyncExternalStore } from "react";
import { type RunOutcome, type RunRequest, runTable } from "./run-table.ts";

export interface VisitEntry {
  outcome: RunOutcome;
  // Needed to run the same rows again (a new money label, typed targets). Null never happens for
  // a run from ToolFlow, but the type follows ToolFlow's own state.
  request: RunRequest | null;
  // What the person typed on the dashboard (RFM cut points, RACE targets, CLV win-back rate), so
  // the health page and a reopened dashboard show the same numbers they saw.
  typed?: Typed;
}

export type Typed = Pick<RunRequest, "thresholds" | "targets" | "recoveryRate">;

// Replaced, never changed in place, so useSyncExternalStore sees a new snapshot on every change.
let entries: ReadonlyMap<string, VisitEntry> = new Map();
const listeners = new Set<() => void>();

export function setVisit(tool: string, entry: VisitEntry | null) {
  const next = new Map(entries);
  if (entry) next.set(tool, entry);
  else next.delete(tool);
  entries = next;
  for (const l of listeners) l();
}

export function clearVisit() {
  entries = new Map();
  for (const l of listeners) l();
}

export const getVisit = (tool: string) => entries.get(tool);

export function useVisit(): ReadonlyMap<string, VisitEntry> {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => entries,
    () => entries,
  );
}

// The same entry worked out again in the header's current money label, so a label changed while
// away from the tool shows on its page and on the health page. The old entry stays on a failure.
export function atCurrency(entry: VisitEntry, currency: string): VisitEntry {
  const { request } = entry;
  if (!request || request.currency === currency) return entry;
  try {
    const next = { ...request, currency };
    return { ...entry, outcome: runTable(next), request: next };
  } catch {
    return entry;
  }
}

// The result as the dashboard shows it: run again with the typed values, as the dashboards do.
export function shownOutcome(entry: VisitEntry): RunOutcome {
  const { outcome, request, typed } = entry;
  if (!request || !typed || Object.keys(typed).length === 0) return outcome;
  try {
    const { asOfDate, currency } = outcome.result;
    return runTable({ ...request, ...typed, asOfDate, currency });
  } catch {
    return outcome;
  }
}
