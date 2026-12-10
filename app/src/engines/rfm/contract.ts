// The RFM engine contract: the input schema (columns.ts), the run function and the anonymised
// prompt summary.

import type { EngineContract, PromptSummary } from "../shared/contract.ts";
import { RFM_INPUT_COLUMNS } from "./columns.ts";
import { RFM_ENGINE_VERSION, SEGMENT_LABEL, SEGMENTS } from "./constants.ts";
import { runRfm } from "./index.ts";
import type { RfmInputRow, RfmOptions, RfmRunResult } from "./types.ts";

export function rfmPromptSummary(result: RfmRunResult): PromptSummary {
  const { dashboard } = result.outputs;
  const quality = dashboard.dataQuality;
  return {
    engineId: "rfm",
    engineVersion: result.engineVersion,
    asOfDate: result.asOfDate,
    currency: result.currency,
    inputRows: quality.rawRows,
    usedRows: quality.customersScored,
    flaggedRows: quality.flaggedRows,
    warningCount: result.warnings.length,
    metrics: dashboard.kpis.map((k) => ({ id: k.kpi, value: k.value, band: k.band })),
    groups: [
      {
        kind: "segment",
        items: SEGMENTS.map((segment) => {
          const line = dashboard.segments.find((s) => s.segment === segment);
          return {
            id: segment,
            label: SEGMENT_LABEL[segment],
            count: line?.customers ?? 0,
            value: line?.revenuePct ?? 0,
          };
        }),
      },
    ],
  };
}

export const rfmContract: EngineContract<RfmInputRow, RfmOptions, RfmRunResult> = {
  id: "rfm",
  version: RFM_ENGINE_VERSION,
  columns: RFM_INPUT_COLUMNS,
  run: runRfm,
  promptSummary: rfmPromptSummary,
};
