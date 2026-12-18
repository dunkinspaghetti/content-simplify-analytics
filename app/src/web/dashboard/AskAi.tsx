// The "Ask an AI" content, drawn on the design.md components. It sits inside a Card on step 5. It writes a question to paste into a chat and
// sends nothing (D-55). The logic is shared with the older results page (ResultsExtras.usePrompt).
import type { PromptSummary } from "../../engines/shared/contract.ts";
import { PROMPT_GOALS, type PromptGoal } from "../prompt.ts";
import { promptIntro, usePrompt } from "../ResultsExtras.tsx";
import { Button } from "../shell/ui.tsx";

export function AskAi({
  summary,
  includesNames,
}: {
  summary: PromptSummary;
  includesNames: boolean;
}) {
  const p = usePrompt(summary);
  return (
    <div className="print:hidden">
      <p className="text-small text-ink-2">{promptIntro(includesNames)}</p>
      <label className="mt-4 flex flex-col gap-2 text-small">
        <span className="font-head text-label font-semibold text-muted">
          What do you want from the AI?
        </span>
        <select
          value={p.goal}
          onChange={(e) => p.setGoal(e.target.value as PromptGoal)}
          className="h-9 max-w-md rounded-sm border border-edge bg-card px-2 text-small"
        >
          {PROMPT_GOALS.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      </label>
      <textarea
        readOnly
        rows={12}
        value={p.prompt}
        aria-label="The question to paste into an AI chat"
        className="mt-4 w-full rounded-sm border border-edge bg-card p-3 font-num text-small"
      />
      <div className="mt-3 flex items-center gap-4">
        <Button onClick={p.copy}>Copy the question</Button>
        <span role="status" className="text-small text-ink-2">
          {p.copyNote}
        </span>
      </div>
    </div>
  );
}
