// Home: the problem picker. Each tool is named by the question it answers. The tools without an
// engine yet are listed as coming soon, so the owner sees the whole set.

import { useVisit } from "../visit.ts";
import { HEALTH_HREF, toolHref } from "./route.ts";
import { TOOLS } from "./tools.ts";
import { Card, Label, LinkButton } from "./ui.tsx";

export function Home() {
  const ran = useVisit().size;
  return (
    <div className="shell flex flex-col gap-10">
      <div className="max-w-[720px]">
        <h1
          data-page-heading
          tabIndex={-1}
          className="font-title text-page-title font-semibold outline-none"
        >
          What do you want to find out?
        </h1>
        <p className="mt-3 text-ink-2">
          Pick the question closest to yours. Each tool takes a spreadsheet you already have, checks
          it, and gives you a dashboard and a short list of what to do next. Once you have run more
          than one, see them side by side on{" "}
          <a className="text-secondary underline underline-offset-4" href={HEALTH_HREF}>
            Business health
          </a>
          .
        </p>
      </div>

      <section aria-labelledby="tools-heading" className="grid grid-cols-12 gap-6">
        <h2 id="tools-heading" className="sr-only">
          Tools
        </h2>
        {TOOLS.map((tool) => (
          <article
            key={tool.id}
            className={`col-span-12 flex flex-col gap-3 rounded-card border border-hairline bg-card shadow-card p-6 md:col-span-6 lg:col-span-4 ${tool.engine ? "lift" : ""}`}
          >
            <div>
              <h3 className="font-head text-section font-semibold">{tool.name}</h3>
              <Label>{tool.method}</Label>
            </div>
            <p>{tool.question}</p>
            <p className="text-small text-muted">You need: {tool.needs}</p>
            <div className="mt-auto pt-2">
              {tool.engine ? (
                <LinkButton href={toolHref(tool.id)}>Start</LinkButton>
              ) : (
                <p className="font-head text-small font-semibold text-muted">Coming soon</p>
              )}
            </div>
          </article>
        ))}
        <article className="col-span-12 flex flex-col gap-3 rounded-card border border-hairline bg-sunken p-6 md:col-span-6 lg:col-span-4">
          <h3 className="font-head text-section font-semibold">Business health</h3>
          <p className="text-ink-2">
            After you run two or more tools, this page puts every result from this visit side by
            side.
          </p>
          <div className="mt-auto pt-2">
            {ran > 0 ? (
              <LinkButton href={HEALTH_HREF}>
                Open Business health ({ran} {ran === 1 ? "tool" : "tools"} run)
              </LinkButton>
            ) : (
              <p className="font-head text-small font-semibold text-muted">
                Opens after a tool run
              </p>
            )}
          </div>
        </article>
      </section>

      <section className="grid grid-cols-12 gap-6">
        <Card title="How it works" className="col-span-12 lg:col-span-8">
          <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              [
                "Bring your data",
                "A CSV or Excel file, or start from our template or the example data.",
              ],
              [
                "Check it",
                "We match your columns and tell you in plain words what we fixed or left out.",
              ],
              [
                "Read and act",
                "An owner view with the few numbers that matter, and an analyst view with the detail.",
              ],
            ].map(([heading, text], i) => (
              <li key={heading}>
                <Label>Step {i + 1}</Label>
                <p className="mt-2 font-head text-small font-semibold">{heading}</p>
                <p className="mt-1 text-small text-ink-2">{text}</p>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Your data" className="col-span-12 lg:col-span-4">
          <p className="text-small text-ink-2">
            Nothing you add is saved. Close the tab and it is gone.{" "}
            <a className="text-secondary underline underline-offset-4" href="#/privacy">
              Read how your data is handled
            </a>
            .
          </p>
        </Card>
      </section>
    </div>
  );
}
