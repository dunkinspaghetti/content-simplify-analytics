// The data check result above the dashboard. Starts with a word, so the state never rests on colour.
import type { RunWarning } from "../../engines/shared/run-result.ts";
import { Notice } from "../shell/ui.tsx";

export function DataNotice({ warnings }: { warnings: readonly RunWarning[] }) {
  if (warnings.length === 0) {
    return (
      <Notice kind="info" title="Clear">
        No problems found in your rows
      </Notice>
    );
  }
  return (
    <Notice kind="watch" title="Check">
      <p className="font-semibold">
        {warnings.length === 1
          ? "1 thing to check in your data"
          : `${warnings.length} things to check in your data`}
      </p>
      <ul className="mt-1 list-disc pl-5">
        {warnings.map((w) => (
          <li key={`${w.row ?? "run"}-${w.message}`}>
            {w.row === null ? "Whole file" : `Row ${w.row}`}: {w.message}
          </li>
        ))}
      </ul>
    </Notice>
  );
}
