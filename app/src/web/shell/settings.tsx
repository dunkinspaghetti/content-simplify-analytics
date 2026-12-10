// Page settings the header controls: the Owner or Analyst view and the money label. Kept in memory
// only: the app stores nothing in the browser (privacy page), so a reload starts from the defaults.

import { createContext, type ReactNode, useContext, useMemo, useState } from "react";

export const VIEWS = ["Owner", "Analyst"] as const;
export type View = (typeof VIEWS)[number];

// The money label shown next to amounts (design.md, D-52). It is a label only, nothing converts.
export const DEFAULT_CURRENCY_LABEL = "USD";

interface Settings {
  view: View;
  setView: (view: View) => void;
  currency: string;
  setCurrency: (currency: string) => void;
  // True while a tool page is showing results. The view switch only appears then.
  resultsShown: boolean;
  setResultsShown: (shown: boolean) => void;
}

const SettingsContext = createContext<Settings | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<View>("Owner");
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY_LABEL);
  const [resultsShown, setResultsShown] = useState(false);
  const value = useMemo(
    () => ({ view, setView, currency, setCurrency, resultsShown, setResultsShown }),
    [view, currency, resultsShown],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const value = useContext(SettingsContext);
  if (value === null) throw new Error("useSettings needs a SettingsProvider above it.");
  return value;
}
