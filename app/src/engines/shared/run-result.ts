// Shared result shape for every engine. Bump RESULT_SCHEMA_VERSION in src/version.ts
// whenever this shape changes.

export type EngineId = "race" | "rfm" | "aida" | "clv-nps" | "aarrr-rarra";

// Traffic light as a code. Emoji and display labels belong to the UI.
export type Band = "healthy" | "monitor" | "critical";

// Currency label shown next to money values. It is a label only: engines never convert amounts.
export const DEFAULT_CURRENCY = "NPR";

export interface RunWarning {
  // 1-based position of the data row in the input (header excluded), or null for a run level note.
  row: number | null;
  message: string;
}

export interface RunResult<TOutputs> {
  engineId: EngineId;
  engineVersion: string;
  schemaVersion: number;
  asOfDate: string;
  // The label from options.currency, or DEFAULT_CURRENCY.
  currency: string;
  inputRowCount: number;
  warnings: RunWarning[];
  outputs: TOutputs;
}
