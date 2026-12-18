import { Button, Card, Label } from "./ui.tsx";

const TOOLS = [
  {
    name: "Customer Retention Engine",
    method: "RFM",
    question: "Who are your best customers, and who is slipping away?",
    needs: "A customer list with last order date, number of orders and total spent.",
    href: "#/rfm/1",
  },
  {
    name: "Loyalty and Growth Dashboard",
    method: "CLV and NPS",
    question: "What is each customer worth over time, and would they recommend you?",
    needs: "Orders per customer and a short survey score.",
  },
  {
    name: "Click-to-Cash Leak Detector",
    method: "RACE",
    question: "Which channel turns clicks into sales, and where does the money leak?",
    needs: "Spend, clicks, leads and sales per channel per month.",
  },
  {
    name: "Sales Funnel Leak Finder",
    method: "AIDA",
    question: "Where do people drop out between seeing you and buying?",
    needs: "Counts at each step: saw, interested, wanted, bought.",
  },
  {
    name: "Growth Engine",
    method: "AARRR and RARRA",
    question: "Which stage of growth is holding the business back?",
    needs: "Monthly counts for visitors, sign-ups, repeat users, referrals and revenue.",
  },
];

export function Home() {
  return (
    <div className="flex flex-col gap-10">
      <div className="max-w-[720px]">
        <h1 className="font-title text-page-title font-semibold">What do you want to find out?</h1>
        <p className="mt-3 text-ink-2">
          Pick the question closest to yours. Each tool takes a spreadsheet you already have, checks
          it, and gives you a dashboard and a short list of what to do next.
        </p>
      </div>

      <section aria-labelledby="tools" className="grid grid-cols-12 gap-6">
        <h2 id="tools" className="sr-only">
          Tools
        </h2>
        {TOOLS.map((t) => (
          <article
            key={t.name}
            className="col-span-6 flex flex-col gap-3 rounded-card border border-hairline bg-card shadow-card p-6 lg:col-span-4"
          >
            <div>
              <h3 className="font-head text-section font-semibold">{t.name}</h3>
              <Label>{t.method}</Label>
            </div>
            <p>{t.question}</p>
            <p className="text-small text-muted">You need: {t.needs}</p>
            <div className="mt-auto pt-2">
              {t.href ? (
                <Button href={t.href}>Start</Button>
              ) : (
                <p className="font-head text-small font-semibold text-muted">
                  In the mockup: RFM only
                </p>
              )}
            </div>
          </article>
        ))}
        <article className="col-span-6 flex flex-col gap-3 rounded-card border border-hairline bg-sunken p-6 lg:col-span-4">
          <h3 className="font-head text-section font-semibold">Business health</h3>
          <p className="text-ink-2">
            After you run two or more tools, this page puts every result from this visit side by
            side.
          </p>
          <p className="mt-auto pt-2 font-head text-small font-semibold text-muted">
            Opens after a tool run
          </p>
        </article>
      </section>

      <section className="grid grid-cols-12 gap-6">
        <Card title="How it works" className="col-span-8">
          <ol className="grid grid-cols-3 gap-6">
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
            ].map(([h, p], i) => (
              <li key={h}>
                <Label>Step {i + 1}</Label>
                <p className="mt-2 font-head text-small font-semibold">{h}</p>
                <p className="mt-1 text-small text-ink-2">{p}</p>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Your data" className="col-span-4">
          <p className="text-small text-ink-2">
            Your file is read inside this browser tab. Nothing is uploaded and nothing is kept.
            Close the tab and it is gone.
          </p>
        </Card>
      </section>
    </div>
  );
}
