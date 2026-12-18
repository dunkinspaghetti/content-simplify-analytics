// The page frame: header (wordmark, tool name, Owner and Analyst switch, money label), the best on
// a computer notice, the page and the footer. Leaf mark, rounded cards, soft shadow (design.md).

import { type ReactNode, useEffect, useState } from "react";
import { CURRENCIES } from "../format.ts";
import { FEEDBACK_HREF, HEALTH_HREF, HOME_HREF, PRIVACY_HREF, type Route } from "./route.ts";
import { useSettings, VIEWS } from "./settings.tsx";
import { toolById } from "./tools.ts";
import { Label, Notice, Segmented } from "./ui.tsx";

const PAGE_TITLE = "Content Simplify Analytics";

function titleFor(route: Route): string {
  if (route.name === "feedback") return `Tell us what you think | ${PAGE_TITLE}`;
  if (route.name === "health") return `Business health | ${PAGE_TITLE}`;
  if (route.name === "privacy") return `How your data is handled | ${PAGE_TITLE}`;
  if (route.name === "tool") {
    const tool = toolById(route.id);
    if (tool) return `${tool.name} | ${PAGE_TITLE}`;
  }
  return PAGE_TITLE;
}

function Header({ route }: { route: Route }) {
  const { view, setView, currency, setCurrency, resultsShown } = useSettings();
  const tool = route.name === "tool" ? toolById(route.id) : undefined;
  return (
    <header className="shell sticky top-0 z-10 border-b border-rule bg-page/95 print:hidden">
      <div className="mx-auto flex min-h-16 max-w-[1280px] flex-wrap items-center gap-x-6 gap-y-2 px-6 py-2">
        <a href={HOME_HREF} className="brand flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}brand-mark.svg`}
            alt=""
            width={32}
            height={32}
            className="brand-mark size-8"
          />
          <span className="font-head text-[19px] font-bold leading-none tracking-[-0.02em]">
            <span className="text-ink">Content</span> <span className="text-primary">Simplify</span>
          </span>
          <span aria-hidden="true" className="h-4 w-px bg-edge" />
          <span className="font-head text-small font-semibold text-ink-2">Analytics</span>
        </a>
        {tool && (
          <div className="border-l border-hairline pl-6">
            <p className="font-head text-small font-semibold leading-none">{tool.name}</p>
            <Label>{tool.method}</Label>
          </div>
        )}
        <nav aria-label="Pages">
          <a
            href={HEALTH_HREF}
            aria-current={route.name === "health" ? "page" : undefined}
            className="font-head text-small font-semibold text-secondary underline-offset-4 hover:underline aria-[current=page]:underline"
          >
            Business health
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-4">
          {resultsShown && (
            <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
          )}
          <label className="flex items-center gap-2">
            <Label as="span">Currency</Label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-8 rounded-sm border border-edge bg-card px-2 font-num text-small"
            >
              {CURRENCIES.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </header>
  );
}

export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  useEffect(() => {
    document.title = titleFor(route);
  }, [route]);
  // Cards rise in once when a page opens (design.md Motion), not on every remount.
  const [entering, setEntering] = useState(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: replays only when the route changes
  useEffect(() => {
    setEntering(true);
    const done = window.setTimeout(() => setEntering(false), 1000);
    return () => window.clearTimeout(done);
  }, [route]);
  return (
    <div className="min-h-screen bg-page text-ink">
      <button
        type="button"
        className="shell sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-20 focus:bg-card focus:px-3 focus:py-2"
        onClick={() => document.getElementById("main")?.focus()}
      >
        Skip to the main content
      </button>
      <Header route={route} />
      <div className="shell mx-auto max-w-[1280px] px-6 pt-6 md:hidden print:hidden">
        <Notice kind="watch" title="Best on a computer">
          The dashboards need a wide screen. Open this page on a laptop or desktop for the full
          view.
        </Notice>
      </div>
      <main
        id="main"
        tabIndex={-1}
        data-enter={entering ? "" : undefined}
        className="mx-auto box-border max-w-[1280px] px-6 py-8 outline-none"
      >
        {children}
      </main>
      <footer className="shell mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 border-t border-rule px-6 py-6 text-small text-muted print:hidden">
        <span>Content Simplify Analytics. Nothing you add is saved.</span>
        <span className="flex gap-6">
          <a className="text-secondary underline underline-offset-4" href={FEEDBACK_HREF}>
            Tell us what you think
          </a>
          <a className="text-secondary underline underline-offset-4" href={PRIVACY_HREF}>
            How your data is handled
          </a>
        </span>
      </footer>
    </div>
  );
}
