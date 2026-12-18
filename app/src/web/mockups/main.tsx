// Wave 02.2 clickable mockups, served at /mockups/. Hash routes: #/ (Home), #/rfm/1 to #/rfm/5.
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./mockups.css";
import { Dashboard } from "./Dashboard.tsx";
import { Home } from "./Home.tsx";
import { STEPS, StepPage } from "./Steps.tsx";
import { Check, Label, Notice, Segmented } from "./ui.tsx";

export type View = "Owner" | "Analyst";
export const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "INR", "NPR"] as const;
export type Currency = (typeof CURRENCIES)[number];

const useHash = () => {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => {
      setHash(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash;
};

function Header({
  tool,
  view,
  setView,
  currency,
  setCurrency,
}: {
  tool: boolean;
  view: View | null;
  setView: (v: View) => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-rule bg-page">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-6 px-6">
        <a href="#/" className="flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}brand-mark.svg`}
            alt=""
            width={32}
            height={32}
            className="size-8"
          />
          <span className="font-head text-[19px] font-bold leading-none tracking-[-0.02em]">
            Content Simplify
          </span>
          <span aria-hidden="true" className="h-4 w-px bg-hairline" />
          <span className="font-head text-label font-semibold text-ink-2">Analytics</span>
        </a>
        {tool && (
          <div className="border-l border-hairline pl-6">
            <p className="font-head text-small font-semibold leading-none">
              Customer Retention Engine
            </p>
            <Label>RFM</Label>
          </div>
        )}
        <div className="ml-auto flex items-center gap-4">
          {view && (
            <Segmented
              label="View"
              options={["Owner", "Analyst"] as const}
              value={view}
              onChange={setView}
            />
          )}
          <label className="flex items-center gap-2">
            <Label as="span">Currency</Label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              className="h-8 rounded-sm border border-edge bg-card px-2 font-num text-small"
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </header>
  );
}

function Rail({ step }: { step: number }) {
  return (
    <nav aria-label="Steps" className="w-56 shrink-0 border-r border-hairline pr-6">
      <ol className="flex flex-col">
        {STEPS.map((name, i) => {
          const n = i + 1;
          const state = n < step ? "done" : n === step ? "now" : "next";
          return (
            <li key={name}>
              <a
                href={`#/rfm/${n}`}
                aria-current={state === "now" ? "step" : undefined}
                className={`flex items-center gap-3 border-l-2 py-3 pl-4 ${
                  state === "now"
                    ? "border-primary text-ink"
                    : "border-transparent text-ink-2 hover:text-ink"
                }`}
              >
                <span className="w-4 font-head text-label font-bold text-muted">
                  {state === "done" ? (
                    <span className="text-primary">
                      <Check />
                    </span>
                  ) : (
                    n
                  )}
                </span>
                <span className="font-head text-small font-semibold">{name}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function App() {
  const hash = useHash();
  const [view, setView] = useState<View>("Owner");
  const [currency, setCurrency] = useState<Currency>("USD");
  const step = Number(/^#\/rfm\/([1-5])$/.exec(hash)?.[1] ?? 0);

  return (
    <div className="min-h-screen bg-page font-body text-body text-ink">
      <Header
        tool={step > 0}
        view={step === 4 ? view : null}
        setView={setView}
        currency={currency}
        setCurrency={setCurrency}
      />
      <div className="mx-auto max-w-[1280px] px-6 pt-6">
        <div className="md:hidden mb-4">
          <Notice kind="watch" title="Best on a computer">
            The dashboards need a wide screen. Open this page on a laptop or desktop.
          </Notice>
        </div>
        <Notice title="Mockup for the design gate">
          Wave 02.2. The numbers come from the real RFM engine run on 36 made-up example customers.
          Buttons that would read or save a file do nothing yet.
        </Notice>
      </div>
      <main className="mx-auto max-w-[1280px] px-6 py-8">
        {step === 0 ? (
          <Home />
        ) : (
          <div className="flex gap-8">
            <Rail step={step} />
            <div className="min-w-0 flex-1">
              {step === 4 ? (
                <Dashboard view={view} currency={currency} />
              ) : (
                <StepPage step={step} currency={currency} />
              )}
            </div>
          </div>
        )}
      </main>
      <footer className="mx-auto max-w-[1280px] border-t border-rule px-6 py-6 text-small text-muted">
        Your file stays in this browser. Nothing is sent or stored. Content Simplify Analytics.
      </footer>
    </div>
  );
}

const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
