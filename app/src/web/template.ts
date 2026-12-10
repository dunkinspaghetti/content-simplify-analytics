// Template files, generated from the column definitions so the headers cannot drift from the
// header mapping or the form. Headers plus three synthetic example rows.

import {
  AIDA_SURVEY,
  AIDA_TEMPLATE_HEADERS,
  googleFormQuestionList,
} from "../engines/aida/survey.ts";
import { columnsFor, type EngineChoice } from "./columns.ts";
import { csvCell } from "./csv-export.ts";

// The AIDA template keeps the questionnaire's 34 columns, so a filled survey sheet loads as is
// (D-66). Columns the engine does not read stay blank in the example rows.
function aidaTemplateTable(): string[][] {
  const examples = new Map(columnsFor("aida").map((c) => [c.field, c.examples]));
  const byColumn = AIDA_SURVEY.filter((q) => q.col !== null).sort(
    (a, b) => (a.col ?? 0) - (b.col ?? 0),
  );
  return [
    [...AIDA_TEMPLATE_HEADERS],
    ...[0, 1, 2].map((i) =>
      byColumn.map((q) => (q.field ? (examples.get(q.field)?.[i] ?? "") : "")),
    ),
  ];
}

// The question list to paste into a Google Form (D-66).
export const aidaFormQuestions = googleFormQuestionList;

export function templateTable(engine: EngineChoice): string[][] {
  if (engine === "aida") return aidaTemplateTable();
  const columns = columnsFor(engine);
  // The sheet's Raw Cohort Data tab has a Notes column after the counts. It is never read, but
  // the template keeps it so a filled tab loads as is (spec section 4).
  const notes = engine === "aarrr-rarra";
  return [
    [...columns.map((c) => c.label), ...(notes ? ["Notes"] : [])],
    ...[0, 1, 2].map((i) => [...columns.map((c) => c.examples[i] ?? ""), ...(notes ? [""] : [])]),
  ];
}

export function templateCsv(engine: EngineChoice): string {
  const lines = templateTable(engine).map((row) => row.map((cell) => csvCell(cell)).join(","));
  return `${lines.join("\r\n")}\r\n`;
}

export function templateFileName(engine: EngineChoice): string {
  return `afs-${engine}-template.csv`;
}
