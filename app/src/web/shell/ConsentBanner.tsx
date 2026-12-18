// The consent banner (D-57). It shows only when GA4 is set up for this build. The choice is kept in
// memory only, so the page still stores nothing in the browser.

import { useState } from "react";
import { analytics, consentNeeded } from "../analytics-client.ts";
import { PRIVACY_HREF } from "./route.ts";

export function ConsentBanner() {
  const [answered, setAnswered] = useState(false);
  if (!consentNeeded() || answered) return null;
  return (
    <aside
      aria-label="Visitor counts"
      className="shell fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-card print:hidden"
    >
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-4 px-6 py-4">
        <p className="max-w-[720px] text-small text-ink-2">
          May we count visits with Google Analytics? It never sees your file, column names or
          numbers, only which pages were opened.{" "}
          <a className="text-secondary underline underline-offset-4" href={PRIVACY_HREF}>
            Details
          </a>
        </p>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            className="h-10 rounded-full border border-ink px-5 font-head transition-colors text-small font-semibold text-ink hover:bg-ink hover:text-card"
            onClick={() => setAnswered(true)}
          >
            No thanks
          </button>
          <button
            type="button"
            className="h-10 rounded-full bg-primary px-5 font-head transition-colors text-small font-semibold text-card hover:bg-primary-strong"
            onClick={() => {
              analytics().acceptGa4();
              setAnswered(true);
            }}
          >
            Accept
          </button>
        </div>
      </div>
    </aside>
  );
}
