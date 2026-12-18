// Business health: the tools run in this visit, one row each. Reads the in-memory visit store, so
// it is empty after a reload (see visit.ts and the privacy page).

import { useMemo } from "react";
import { useVisit } from "../visit.ts";
import { healthRows, healthTotals } from "./health.ts";
import { HOME_HREF, toolHref } from "./route.ts";
import { useSettings } from "./settings.tsx";
import { TOOLS } from "./tools.ts";
import { BandTag, Card, Label, LinkButton } from "./ui.tsx";

export function Health() {
  const { currency } = useSettings();
  const visit = useVisit();
  const rows = useMemo(() => healthRows(visit, currency), [visit, currency]);
  const { ran, act } = healthTotals(rows);
  return (
    <div className="shell flex flex-col gap-8">
      <div className="max-w-[720px]">
        <h1
          data-page-heading
          tabIndex={-1}
          className="font-title text-page-title font-semibold outline-none"
        >
          Business health
        </h1>
        <p className="mt-3 text-ink-2">
          The tools you have run in this visit, with the one thing to look at first in each. It is
          kept in this tab only, so closing or reloading the page clears it.
        </p>
      </div>

      {ran === 0 ? (
        <Card title="Nothing run yet">
          <p className="max-w-[720px] text-ink-2">
            You have not run a tool in this visit. Pick a tool on the home page, run it with your
            file or the example data, and its result will show here.
          </p>
          <div className="mt-4">
            <LinkButton href={HOME_HREF}>Pick a tool</LinkButton>
          </div>
        </Card>
      ) : (
        <>
          <p className="font-head text-section font-semibold">
            <span className="font-num tabular-nums">{ran}</span> of{" "}
            <span className="font-num tabular-nums">{TOOLS.length}</span> tools run in this visit.{" "}
            <span className="font-num tabular-nums">{act}</span> {act === 1 ? "has" : "have"} an Act
            band.
          </p>
          <ul className="grid grid-cols-12 gap-6">
            {rows.map(({ tool, run }) => (
              <li
                key={tool.id}
                className="col-span-12 flex flex-col gap-3 rounded-card border border-hairline bg-card shadow-card p-6 md:col-span-6 lg:col-span-4"
              >
                <div>
                  <h2 className="font-head text-section font-semibold">{tool.name}</h2>
                  <Label>{tool.method}</Label>
                </div>
                {run ? (
                  <>
                    {run.word && (
                      <div>
                        <BandTag word={run.word} />
                      </div>
                    )}
                    <p>{run.headline}</p>
                    {run.title && (
                      <p className="font-head text-small font-semibold">Look first: {run.title}</p>
                    )}
                    {run.rests && <p className="text-small text-muted">{run.rests}</p>}
                    {run.example && (
                      <p className="text-small text-muted">
                        This is example data, not your business.
                      </p>
                    )}
                    <div className="mt-auto pt-2">
                      <LinkButton kind="secondary" href={toolHref(tool.id)}>
                        Open the dashboard
                      </LinkButton>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-ink-2">Not run in this visit</p>
                    <div className="mt-auto pt-2">
                      <LinkButton href={toolHref(tool.id)}>Start</LinkButton>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
