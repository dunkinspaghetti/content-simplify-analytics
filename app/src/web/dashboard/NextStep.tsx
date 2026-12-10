// Step 5, What to do next, shared by every dashboard: the tool's plan, the exports and the AI prompt.
import type { ReactNode } from "react";
import type { PromptSummary } from "../../engines/shared/contract.ts";
import type { ExportTable } from "../csv-export.ts";
import { Title } from "../Shell.tsx";
import { Card } from "../shell/ui.tsx";
import { AskAi } from "./AskAi.tsx";
import { ExportBar } from "./ExportBar.tsx";

export function NextStep({
  planTitle,
  plan,
  table,
  fileBase,
  sheetName,
  summary,
  includesNames,
}: {
  planTitle: string;
  // The tool's action plan, drawn by the dashboard.
  plan: ReactNode;
  table: ExportTable;
  fileBase: string;
  sheetName: string;
  summary: PromptSummary;
  includesNames: boolean;
}) {
  return (
    <>
      <Title
        step={5}
        lead="What to do, your results to keep, and a question for an AI assistant."
      />
      <div className="grid grid-cols-12 gap-6">
        <Card title={planTitle} className="col-span-12">
          {plan}
        </Card>
        <Card title="Keep your results" className="col-span-5 print:hidden">
          <ExportBar table={table} fileBase={fileBase} sheetName={sheetName} />
        </Card>
        <Card title="Ask an AI assistant" className="col-span-7 print:hidden">
          <AskAi summary={summary} includesNames={includesNames} />
        </Card>
      </div>
    </>
  );
}
