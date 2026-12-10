// What every dashboard shares (wave 04.3): the export actions and the AI prompt. The pages pass
// their own table and prompt summary, so this file does not know which engine it serves.

import { useEffect, useState } from "react";
import type { PromptSummary } from "../engines/shared/contract.ts";
import { track } from "./analytics-client.ts";
import { type ExportTable, tableToCsv } from "./csv-export.ts";
import { saveBlob, saveTextFile } from "./file-input.ts";
import { saveChartsPng } from "./png-export.ts";
import { buildPrompt, type PromptGoal } from "./prompt.ts";
import { tableToXlsx } from "./xlsx-export.ts";

// The actions behind the export buttons.
export function useExports(table: ExportTable, fileBase: string, sheetName: string) {
  const [note, setNote] = useState("");
  useEffect(() => track("results_shown"), []);
  return {
    note,
    csv() {
      saveTextFile(`${fileBase}.csv`, tableToCsv(table));
      track("export_csv");
    },
    xlsx() {
      setNote("");
      void tableToXlsx(table, sheetName)
        .then((blob) => {
          saveBlob(`${fileBase}.xlsx`, blob);
          track("export_xlsx");
        })
        .catch(() => setNote("The Excel file could not be made."));
    },
    png() {
      setNote("");
      void saveChartsPng(document.querySelector("main") ?? document, `${fileBase}-charts.png`)
        .then((saved) => {
          if (saved) track("export_png");
          else setNote("There are no charts on this page to save.");
        })
        .catch(() => setNote("The charts could not be saved as a picture."));
    },
    print() {
      track("print");
      window.print();
    },
  };
}

// The goal choice, the question text and the copy button's state.
export function usePrompt(summary: PromptSummary) {
  const [goal, setGoalState] = useState<PromptGoal>("plan");
  const [copyNote, setCopyNote] = useState("");
  const prompt = buildPrompt(summary, goal);
  return {
    goal,
    prompt,
    copyNote,
    setGoal(next: PromptGoal) {
      setGoalState(next);
      setCopyNote("");
    },
    copy() {
      const failed = () => setCopyNote("Copy did not work. Select the text and copy it.");
      if (!navigator.clipboard) return failed();
      void navigator.clipboard
        .writeText(prompt)
        .then(() => {
          setCopyNote("Copied.");
          track("prompt_copy");
        })
        .catch(failed);
    },
  };
}

// The words above the prompt.
export function promptIntro(includesNames: boolean): string {
  return `This writes a question you can paste into an AI chat. It holds totals and shares only: no customer names or ids, and no rows from your file.${
    includesNames ? " It does include the channel names you used." : ""
  } Nothing is sent from this page.`;
}
