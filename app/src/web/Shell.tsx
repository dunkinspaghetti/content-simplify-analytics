// The tool page frame: the step rail, the step title and nav row, and the loading and error panels.
// Same look as the mockups (src/web/mockups).

import type { ReactNode } from "react";
import { Button, Check, Label, Notice } from "./shell/ui.tsx";

export type Step = 1 | 2 | 3 | 4 | 5;

export const STEPS = [
  "Data in",
  "Match columns",
  "Data check",
  "Dashboard",
  "What to do next",
] as const;

// The five steps down the left. Only the dashboard and the next steps can be opened by a click,
// and only once results exist.
export function Rail({
  step,
  results,
  onGo,
}: {
  step: Step;
  results: boolean;
  onGo: (step: Step) => void;
}) {
  return (
    <nav aria-label="Steps" className="w-56 shrink-0 border-r border-hairline pr-6 print:hidden">
      <ol className="flex flex-col">
        {STEPS.map((name, i) => {
          const n = (i + 1) as Step;
          const now = n === step;
          const cls = `flex w-full items-center gap-3 border-l-2 py-3 pl-4 text-left ${
            now ? "border-primary text-ink" : "border-transparent text-ink-2"
          }`;
          const inside = (
            <>
              <span className="w-4 font-head text-label font-bold text-muted">
                {n < step ? (
                  <span className="text-primary">
                    <Check />
                  </span>
                ) : (
                  n
                )}
              </span>
              <span className="font-head text-small font-semibold">{name}</span>
            </>
          );
          return (
            <li key={name}>
              {results && n >= 4 ? (
                <button
                  type="button"
                  aria-current={now ? "step" : undefined}
                  onClick={() => onGo(n)}
                  className={`${cls} cursor-pointer hover:text-ink`}
                >
                  {inside}
                </button>
              ) : (
                <div aria-current={now ? "step" : undefined} className={cls}>
                  {inside}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// The top of every step page. The heading takes the keyboard focus when the step changes.
export function Title({
  step,
  lead,
  heading,
}: {
  step: Step;
  lead: string;
  // Replaces the step name, for a page with its own title.
  heading?: string;
}) {
  return (
    <div className="mb-6 max-w-[720px]">
      <Label>Step {step} of 5</Label>
      <h1
        data-step-heading
        tabIndex={-1}
        className="mt-2 font-title text-page-title font-semibold outline-none"
      >
        {heading ?? STEPS[step - 1]}
      </h1>
      <p className="mt-2 text-ink-2">{lead}</p>
    </div>
  );
}

// The row of buttons at the foot of a step page.
export function Nav({ children }: { children: ReactNode }) {
  return (
    <div className="mt-8 flex items-center gap-6 border-t border-hairline pt-6 print:hidden">
      {children}
    </div>
  );
}

export function LoadingPanel({ children }: { children: string }) {
  return (
    <div role="status" className="print:hidden">
      <Notice title={children}>This takes a moment.</Notice>
    </div>
  );
}

export function ErrorPanel({ message, onBack }: { message: string; onBack: () => void }) {
  return (
    <div role="alert" className="print:hidden">
      <Notice kind="act" title="We could not finish that">
        <p>{message}</p>
        <div className="mt-3">
          <Button kind="secondary" onClick={onBack}>
            Go back and try again
          </Button>
        </div>
      </Notice>
    </div>
  );
}
