// The AI prompt builder (D-55). Turns an engine's PromptSummary into text the person can paste into
// an AI chat. The summary is aggregates only: counts, shares, bands and the engine's own group
// names. This file never sees a row, so it cannot leak one.

import type { PromptSummary } from "../engines/shared/contract.ts";

export const PROMPT_GOALS = [
  { id: "plan", label: "Make a plan for the next 30 days" },
  { id: "explain", label: "Explain the results in plain words" },
  { id: "risks", label: "Find the biggest risks and what to check first" },
] as const;
export type PromptGoal = (typeof PROMPT_GOALS)[number]["id"];

const GOAL_TEXT: Record<PromptGoal, string> = {
  plan: "Suggest a practical plan for the next 30 days: the three most valuable actions, in order, with a reason for each and one number to watch.",
  explain:
    "Explain what these results mean in plain words for a small business owner with no analytics background. Say what looks good, what looks worrying and what is unclear.",
  risks:
    "List the biggest risks these results point to, and what I should check first to see whether each one is real.",
};

const TOOL_TEXT: Record<string, string> = {
  rfm: "a customer retention check (RFM scoring: how recently, how often and how much each customer buys)",
  aida: "a sales funnel survey check (AIDA: how strongly people score your Awareness, Interest, Desire and Action, and how many of them bought)",
  "aarrr-rarra":
    "a growth check (AARRR and RARRA: how many new users activate, stay, refer others and pay, and which stage holds growth back)",
  race: "a marketing funnel check (Reach, Act, Convert, Engage)",
  "clv-nps":
    "a customer value and loyalty check (lifetime profit per customer, how fast the cost of winning a customer is paid back, and Net Promoter Score from a survey)",
};

function text(value: number | null): string {
  if (value === null) return "n/a";
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 1000) / 1000);
}

export function buildPrompt(summary: PromptSummary, goal: PromptGoal): string {
  const lines: string[] = [
    `I ran ${TOOL_TEXT[summary.engineId] ?? "an analytics check"} on my own business data. Below is a summary of the results. It has no customer names, ids or campaign details, only totals.`,
    "",
    `As of ${summary.asOfDate}. Money is labelled ${summary.currency}.`,
    `Rows in the file: ${summary.inputRows}. Rows used: ${summary.usedRows}. Rows left out or flagged: ${summary.flaggedRows}. Warnings: ${summary.warningCount}.`,
    "",
    "Measures:",
    ...summary.metrics.map((m) => `- ${m.id}: ${text(m.value)}${m.band ? ` (${m.band})` : ""}`),
  ];
  for (const group of summary.groups) {
    lines.push("", `By ${group.kind} (count, share or rate):`);
    for (const item of group.items)
      lines.push(`- ${item.label}: ${text(item.count)}, ${text(item.value)}`);
  }
  lines.push(
    "",
    GOAL_TEXT[goal],
    "",
    "If a number looks wrong or the data is too thin to say, tell me what extra data you need.",
  );
  return lines.join("\n");
}
