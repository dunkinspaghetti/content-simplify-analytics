// The AIDA engine contract: the input schema (columns.ts), the run function and the anonymised
// prompt summary. No Response ID, no open answer, no respondent text.

import type { EngineContract, PromptSummary } from "../shared/contract.ts";
import { AIDA_COLUMNS } from "./columns.ts";
import { AIDA_ENGINE_VERSION, STAGE_LABEL, STAGES } from "./constants.ts";
import { runAida } from "./index.ts";
import type { AidaInputRow, AidaOptions, AidaRunResult } from "./types.ts";

export function aidaPromptSummary(result: AidaRunResult): PromptSummary {
  const { figures } = result.outputs;
  return {
    engineId: "aida",
    engineVersion: result.engineVersion,
    asOfDate: result.asOfDate,
    currency: result.currency,
    inputRows: result.inputRowCount,
    usedRows: figures.responses,
    flaggedRows: figures.flaggedRows,
    warningCount: result.warnings.length,
    metrics: [
      ...STAGES.map((s) => ({
        id: `${s}Mean`,
        value: figures.stageMeans[s],
        band: figures.stageBands[s],
      })),
      { id: "overallMean", value: figures.overallMean, band: figures.overallBand },
      { id: "conversionPct", value: figures.converted.share, band: null },
      { id: "wouldRecommendPct", value: figures.wouldRecommend.pct, band: null },
      { id: "priceLedPct", value: figures.priceLed.share, band: null },
      { id: "meanDecisionSpeed", value: figures.meanDecisionSpeed, band: null },
    ],
    groups: [
      {
        kind: "weakStage",
        items: STAGES.map((s) => ({
          id: s,
          label: STAGE_LABEL[s],
          count: figures.weak[s].count,
          value: figures.weak[s].share,
        })),
      },
      {
        kind: "outcome",
        items: [
          { id: "converted", label: "Converted", ...pick(figures.converted) },
          { id: "noAction", label: "No action yet", ...pick(figures.noAction) },
          { id: "otherAction", label: "Other action", ...pick(figures.otherAction) },
        ],
      },
      {
        kind: "overallBand",
        items: [
          { id: "healthy", label: "Good", count: figures.bandCounts.healthy, value: null },
          { id: "monitor", label: "Watch", count: figures.bandCounts.monitor, value: null },
          { id: "critical", label: "Act", count: figures.bandCounts.critical, value: null },
        ],
      },
    ],
  };
}

const pick = (s: { count: number; share: number | null }) => ({ count: s.count, value: s.share });

export const aidaContract: EngineContract<AidaInputRow, AidaOptions, AidaRunResult> = {
  id: "aida",
  version: AIDA_ENGINE_VERSION,
  columns: AIDA_COLUMNS,
  run: runAida,
  promptSummary: aidaPromptSummary,
};
