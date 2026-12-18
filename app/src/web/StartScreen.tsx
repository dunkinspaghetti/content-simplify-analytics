// Step 1, Data in: the file card, the no file card and the table of what the file needs.

import type { ReactNode } from "react";
import type { EngineChoice } from "./columns.ts";
import { DataNeeds } from "./DataNeeds.tsx";
import { Title } from "./Shell.tsx";
import { Button, Card } from "./shell/ui.tsx";

const TOOL: Record<EngineChoice, { lead: string; get: string }> = {
  rfm: {
    lead: "Bring a customer list. One line for each customer, with the date they last bought, how many times they bought and how much they spent.",
    get: "Your best customers and the ones you are about to lose, and what to send each group.",
  },
  "clv-nps": {
    lead: "Bring a customer list. One line for each customer: their usual order, how many orders a year, how many years they stay, and your margin.",
    get: "What a typical customer is worth, whether winning customers pays back, and which customers to look after first. Survey answers come next, and you can skip them.",
  },
  aida: {
    lead: "Bring survey answers. One line for each person, scoring how easy you were to find, how interesting, how much they wanted it and how easy it was to buy.",
    get: "Where people drop out between seeing you and buying, which step to fix first, and which way of finding you brings the best buyers.",
  },
  race: {
    lead: "Bring your marketing results for each month or week and each channel, such as Facebook, email or posters.",
    get: "Where people drop out between seeing your marketing and buying, and which channel works best.",
  },
  "aarrr-rarra": {
    lead: "Bring counts for each group of new users. One line for each month and channel: how many new users, how many got started, stayed, referred others and paid.",
    get: "Which stage of growth is holding you back, whether to win new users or keep the ones you have, and which channel brings users who stay.",
  },
  orders: {
    lead: "Bring a list of orders. One line for each order, with the customer, the day and the amount. We add the orders up for each customer.",
    get: "",
  },
  // The survey file is added later in the CLV-NPS flow and never starts one.
  "clv-survey": { lead: "", get: "" },
};

const ACCEPT =
  ".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// The Choose a file button. The real input is hidden and named by its label.
export function ChooseFile({
  busy,
  onFile,
  children = "Choose a file",
}: {
  busy: boolean;
  onFile: (file: File | undefined) => void;
  children?: ReactNode;
}) {
  return (
    <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-ink px-5 transition-colors font-head text-small font-semibold text-ink hover:bg-ink hover:text-card has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus">
      {children}
      <input
        type="file"
        accept={ACCEPT}
        disabled={busy}
        className="sr-only"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export interface StartScreenProps {
  busy: boolean;
  engine: EngineChoice;
  onFile: (file: File | undefined) => void;
  onExample: () => void;
  onTemplate: (engine: EngineChoice) => void;
  // The AIDA question list for a Google Form.
  onFormList: () => void;
  onTypeRows: () => void;
  // The orders shortcut, for RFM and CLV-NPS: a list of orders instead of a customer list.
  orders: boolean;
  onOrders: (on: boolean) => void;
  onOrdersExample: () => void;
}

const LINK = "text-secondary underline underline-offset-4 disabled:opacity-50";

export function StartScreen({
  busy,
  engine,
  onFile,
  onExample,
  onTemplate,
  onFormList,
  onTypeRows,
  orders,
  onOrders,
  onOrdersExample,
}: StartScreenProps) {
  const shortcut = engine === "rfm" || engine === "clv-nps";
  // In orders mode the file, the template and the table of needs are those of an orders file.
  const shown = orders ? "orders" : engine;
  return (
    <>
      <Title step={1} lead={TOOL[shown].lead} />
      <div className="grid grid-cols-12 gap-6 print:hidden">
        <Card title="Your file" className="col-span-7">
          {/* biome-ignore lint/a11y/noStaticElementInteractions: dropping a file is a mouse extra, Choose a file is the keyboard way */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!busy) onFile(e.dataTransfer.files[0]);
            }}
            className="flex min-h-44 flex-col items-start justify-center gap-3 rounded-card border border-hairline bg-sunken px-6 py-4"
          >
            <p>Drop a CSV or Excel file here.</p>
            <ChooseFile busy={busy} onFile={onFile} />
            <p className="text-small text-muted">
              Up to 5,000 rows. The file is read in this tab only.
            </p>
          </div>
          <p className="mt-4 text-small text-ink-2">What you get: {TOOL[engine].get}</p>
        </Card>
        <Card title="No file yet?" className="col-span-5">
          <div className="flex flex-col items-start gap-4">
            <p className="text-small text-ink-2">
              Fill in our template, or look around with made-up data first.
            </p>
            <Button kind="secondary" onClick={() => onTemplate(shown)}>
              Download the template
            </Button>
            <Button disabled={busy} onClick={orders ? onOrdersExample : onExample}>
              {orders ? "Try example orders" : "Try the example data"}
            </Button>
            {shortcut && !orders && (
              <p className="text-small text-ink-2">
                Only have a list of orders?{" "}
                <button type="button" className={LINK} onClick={() => onOrders(true)}>
                  Use the orders shortcut
                </button>{" "}
                and we add them up per customer.
              </p>
            )}
            {orders && (
              <button type="button" className={LINK} onClick={() => onOrders(false)}>
                Use a customer file instead
              </button>
            )}
            {engine === "race" && (
              <button type="button" className={LINK} disabled={busy} onClick={onTypeRows}>
                Type the rows here instead
              </button>
            )}
            {engine === "aida" && (
              <button type="button" className={LINK} onClick={onFormList}>
                Get the question list for a Google Form
              </button>
            )}
            {engine === "clv-nps" && !orders && (
              <button type="button" className={LINK} onClick={() => onTemplate("clv-survey")}>
                Get the survey template file
              </button>
            )}
          </div>
        </Card>
        <Card title="What the file needs" className="col-span-12">
          <DataNeeds engine={shown} />
        </Card>
      </div>
    </>
  );
}
