// The RACE engine contract: the input schema (columns.ts), the run function and the anonymised
// prompt summary.

import type { EngineContract, PromptSummary } from "../shared/contract.ts";
import { RACE_INPUT_COLUMNS } from "./columns.ts";
import { RACE_ENGINE_VERSION } from "./constants.ts";
import { runRace } from "./index.ts";
import type { RaceInputRow, RaceOptions, RaceRunResult } from "./types.ts";

export function racePromptSummary(result: RaceRunResult): PromptSummary {
  const { rows, summary, dashboard } = result.outputs;
  return {
    engineId: "race",
    engineVersion: result.engineVersion,
    asOfDate: result.asOfDate,
    currency: result.currency,
    inputRows: result.inputRowCount,
    usedRows: summary.totalReady,
    flaggedRows: rows.length - summary.totalReady,
    warningCount: result.warnings.length,
    metrics: [
      ...dashboard.kpiPanel.map((k) => ({ id: k.kpi, value: k.value, band: k.band })),
      { id: "avgHealthScore", value: summary.avgHealthScore, band: null },
    ],
    groups: [
      {
        kind: "stage",
        items: dashboard.funnel.map((f) => ({
          id: f.stage,
          label: f.stage,
          count: f.totalVolume,
          value: f.value,
        })),
      },
      {
        kind: "weakestStage",
        items: (["reach", "act", "convert", "engage"] as const).map((stage) => ({
          id: stage,
          label: stage,
          count: rows.filter((r) => r.cleanedFlag === "ready" && r.weakestStage === stage).length,
          value: null,
        })),
      },
      {
        kind: "channel",
        items: dashboard.channels.map((c) => ({
          id: c.channel,
          label: c.channel,
          count: c.totalRevenue,
          value: c.roas,
        })),
      },
    ],
  };
}

export const raceContract: EngineContract<RaceInputRow, RaceOptions, RaceRunResult> = {
  id: "race",
  version: RACE_ENGINE_VERSION,
  columns: RACE_INPUT_COLUMNS,
  run: runRace,
  promptSummary: racePromptSummary,
};
