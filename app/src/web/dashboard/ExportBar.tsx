// The four export buttons, stacked, drawn on the design.md components. They sit in the Keep your
// results card of step 5 (ResultsExtras.useExports holds the actions).
import type { ExportTable } from "../csv-export.ts";
import { useExports } from "../ResultsExtras.tsx";
import { Button } from "../shell/ui.tsx";

export function ExportBar({
  table,
  fileBase,
  sheetName,
}: {
  table: ExportTable;
  // For example "rfm-results-2026-11-17", without an extension.
  fileBase: string;
  sheetName: string;
}) {
  const x = useExports(table, fileBase, sheetName);
  return (
    <div className="flex flex-col items-start gap-3">
      <Button onClick={x.csv}>Download as a CSV file</Button>
      <Button kind="secondary" onClick={x.xlsx}>
        Download as an Excel file
      </Button>
      <Button kind="secondary" onClick={x.png}>
        Save the charts as a picture
      </Button>
      <Button kind="secondary" onClick={x.print}>
        Print or save as PDF
      </Button>
      <span role="status" className="text-small text-ink-2">
        {x.note}
      </span>
    </div>
  );
}
