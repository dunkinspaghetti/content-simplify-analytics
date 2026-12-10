// The CLV-NPS engine contract: the two input schemas (columns.ts), the run function and the
// anonymised prompt summary. No customer id, no verbatim feedback.

import type { PromptSummary, TwoTableEngineContract } from "../shared/contract.ts";
import { CLV_CUSTOMER_COLUMNS, CLV_RESPONSE_COLUMNS } from "./columns.ts";
import { CLV_NPS_ENGINE_VERSION, SEGMENT_LABEL, SEGMENTS } from "./constants.ts";
import { runClvNps } from "./index.ts";
import type {
  ClvCustomerInputRow,
  ClvNpsOptions,
  ClvNpsRunResult,
  ClvResponseInputRow,
} from "./types.ts";

export function clvNpsPromptSummary(result: ClvNpsRunResult): PromptSummary {
  const { customers, responses, overall, segments } = result.outputs;
  return {
    engineId: "clv-nps",
    engineVersion: result.engineVersion,
    asOfDate: result.asOfDate,
    currency: result.currency,
    inputRows: result.inputRowCount,
    usedRows: overall.customers,
    flaggedRows: customers.length - overall.customers,
    warningCount: result.warnings.length,
    metrics: [
      { id: "meanMarginClv", value: overall.meanMarginClv, band: null },
      { id: "clvCac", value: overall.clvCac, band: overall.clvCacBand },
      { id: "payback", value: overall.payback, band: overall.paybackBand },
      { id: "nps", value: overall.nps, band: overall.npsBand },
      { id: "responses", value: overall.responses, band: null },
      { id: "flaggedResponses", value: responses.length - overall.responses, band: null },
      { id: "poorReturnCount", value: overall.poorReturnCount, band: null },
      { id: "revenueAtRisk", value: overall.revenueAtRisk, band: null },
    ],
    groups: [
      {
        kind: "segment",
        items: SEGMENTS.map((s) => ({
          id: s,
          label: SEGMENT_LABEL[s],
          count: segments[s].customers,
          value: segments[s].nps,
        })),
      },
    ],
  };
}

export const clvNpsContract: TwoTableEngineContract<
  ClvCustomerInputRow,
  ClvResponseInputRow,
  ClvNpsOptions,
  ClvNpsRunResult
> = {
  id: "clv-nps",
  version: CLV_NPS_ENGINE_VERSION,
  customerColumns: CLV_CUSTOMER_COLUMNS,
  responseColumns: CLV_RESPONSE_COLUMNS,
  run: runClvNps,
  promptSummary: clvNpsPromptSummary,
};
