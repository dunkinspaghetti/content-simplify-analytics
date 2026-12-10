// The AARRR-RARRA engine contract: the input schema (columns.ts), the run function and the
// anonymised prompt summary. No channel name, no note and no raw cell reaches the summary: the
// groups are the engine's own stage and band names (D-69).

import type { EngineContract, PromptSummary } from "../shared/contract.ts";
import { AARRR_COLUMNS } from "./columns.ts";
import { AARRR_ENGINE_VERSION, RATED_STAGES, STAGE_LABEL } from "./constants.ts";
import { runAarrrRarra } from "./index.ts";
import type { AarrrInputRow, AarrrOptions, AarrrRunResult } from "./types.ts";

export function aarrrPromptSummary(result: AarrrRunResult): PromptSummary {
  const { figures } = result.outputs;
  const ready = figures.rowsReady;
  const share = (n: number) => (ready === 0 ? null : n / ready);
  return {
    engineId: "aarrr-rarra",
    engineVersion: result.engineVersion,
    asOfDate: result.asOfDate,
    currency: result.currency,
    inputRows: result.inputRowCount,
    usedRows: ready,
    flaggedRows: figures.rowsFlagged,
    warningCount: result.warnings.length,
    metrics: [
      ...RATED_STAGES.map((s) => ({
        id: `${s}Rate`,
        value: figures.stages[s].rate,
        band: figures.stages[s].band,
      })),
      { id: "referralCvr", value: figures.referralCvr, band: null },
      { id: "arpu", value: figures.arpu, band: null },
      { id: "healthScore", value: figures.health.score, band: figures.health.band },
      { id: "totalNewUsers", value: figures.totalNewUsers, band: null },
      { id: "totalRevenue", value: figures.totalRevenue, band: null },
      { id: "periods", value: figures.cohorts.length, band: null },
      { id: "revenueChangePct", value: figures.revenueByPeriod.changePct, band: null },
      { id: "retentionRun", value: figures.rarra.run, band: null },
      { id: "activationTrend", value: figures.trends.activation.delta, band: null },
      { id: "retentionTrend", value: figures.trends.retention.delta, band: null },
      { id: "monetizationTrend", value: figures.trends.monetization.delta, band: null },
    ],
    groups: [
      {
        kind: "weakStage",
        items: RATED_STAGES.map((s) => ({
          id: s,
          label: STAGE_LABEL[s],
          count: figures.stages[s].weakRows,
          value: share(figures.stages[s].weakRows),
        })),
      },
      {
        kind: "cohortHealth",
        items: [
          { id: "healthy", label: "Healthy", count: figures.health.counts.healthy, value: null },
          { id: "monitor", label: "Monitor", count: figures.health.counts.monitor, value: null },
          { id: "critical", label: "Critical", count: figures.health.counts.critical, value: null },
        ],
      },
      {
        kind: "view",
        items: [
          {
            id: figures.rarra.viewUsed,
            label: figures.rarra.viewUsed === "rarra" ? "RARRA order" : "AARRR order",
            count: figures.rarra.run,
            value: null,
          },
        ],
      },
    ],
  };
}

export const aarrrContract: EngineContract<AarrrInputRow, AarrrOptions, AarrrRunResult> = {
  id: "aarrr-rarra",
  version: AARRR_ENGINE_VERSION,
  columns: AARRR_COLUMNS,
  run: runAarrrRarra,
  promptSummary: aarrrPromptSummary,
};
