// Data Cleaning logic of the Founder script (buildDataCleaningSheet), columns A to N and U.
// Each function is one ARRAYFORMULA column. Null stands for the sheet's empty string.

import { parseNumberCell, ratio, trimCell } from "../shared/numbers.ts";
import type { RunWarning } from "../shared/run-result.ts";
import { NEW_AUDIENCE_RANGE, NPS_RANGE } from "./constants.ts";
import type { CleanedFlag, RaceCleanedFields, RaceInputRow, RawCell } from "./types.ts";

type Notify = (message: string) => void;

// numericGuard(col, min, allowBlankAsZero):
//   =ARRAYFORMULA(IF(rowBlank,"",[IF(src="",0,] IF((ISNUMBER(VALUE(src)))*(VALUE(src)>=min),VALUE(src),"")[)]))
// Used for Reach, Ad Spend, Interactions, Micro-Conv, Macro-Conv, Revenue and Repeat.
function cleanCount(
  cell: RawCell,
  label: string,
  blankAsZero: boolean,
  notify: Notify,
): number | null {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return blankAsZero ? 0 : null;
  if (parsed.kind === "number" && parsed.value >= 0) return parsed.value;
  notify(`${label} "${trimCell(cell)}" is not a number of 0 or more, left empty.`);
  return null;
}

// E, % New Audience:
//   =ARRAYFORMULA(IF(rowBlank,"",IF((ISNUMBER(VALUE(E)))*(VALUE(E)>=0)*(VALUE(E)<=100),VALUE(E)/100,"")))
function cleanNewAudience(cell: RawCell, notify: Notify): number | null {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return null;
  if (
    parsed.kind === "number" &&
    parsed.value >= NEW_AUDIENCE_RANGE.min &&
    parsed.value <= NEW_AUDIENCE_RANGE.max
  ) {
    return parsed.value / 100;
  }
  notify(`% New Audience "${trimCell(cell)}" is not between 0 and 100, left empty.`);
  return null;
}

// K, Avg Order Value: use the raw value if present, else derive from revenue and macro.
//   =ARRAYFORMULA(IF(rowBlank,"",IF(RawK<>"",VALUE(RawK),IF((ISNUMBER(I))*(I>0),J/I,""))))
function cleanAvgOrderValue(
  cell: RawCell,
  macroConv: number | null,
  revenue: number | null,
  notify: Notify,
): number | null {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "number") return parsed.value;
  if (parsed.kind === "invalid") {
    notify(`Avg Order Value "${trimCell(cell)}" is not a number, left empty.`);
    return null;
  }
  return ratio(revenue, macroConv);
}

// M, Community Growth: blank is 0, any number (negative allowed) is kept.
//   =ARRAYFORMULA(IF(rowBlank,"",IF(RawM="",0,IF(ISNUMBER(VALUE(RawM)),VALUE(RawM),""))))
function cleanCommunityGrowth(cell: RawCell, notify: Notify): number | null {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return 0;
  if (parsed.kind === "number") return parsed.value;
  notify(`Community Growth "${trimCell(cell)}" is not a number, left empty.`);
  return null;
}

// N, NPS Score: -100 to 100, empty if missing or out of range.
//   =ARRAYFORMULA(IF(rowBlank,"",IF(RawN="","",IF((ISNUMBER(VALUE(RawN)))*(VALUE(RawN)>=-100)*(VALUE(RawN)<=100),VALUE(RawN),""))))
function cleanNps(cell: RawCell, notify: Notify): number | null {
  const parsed = parseNumberCell(cell);
  if (parsed.kind === "blank") return null;
  if (parsed.kind === "number" && parsed.value >= NPS_RANGE.min && parsed.value <= NPS_RANGE.max) {
    return parsed.value;
  }
  notify(`NPS Score "${trimCell(cell)}" is not between -100 and 100, left empty.`);
  return null;
}

// U, Cleaned Flag: Reach, Interactions and Macro-Conv must all be numbers of 0 or more.
//   =ARRAYFORMULA(IF(A="","",IF((ISNUMBER(D))*(D>=0)*(ISNUMBER(G))*(G>=0)*(ISNUMBER(I))*(I>=0),"✅ READY","⚠️ FLAGGED")))
function cleanedFlag(
  reach: number | null,
  interactions: number | null,
  macroConv: number | null,
): { flag: CleanedFlag; reasons: string[] } {
  const reasons: string[] = [];
  if (reach === null) reasons.push("Reach is missing or invalid");
  if (interactions === null) reasons.push("Interactions is missing or invalid");
  if (macroConv === null) reasons.push("Macro-Conv is missing or invalid");
  return { flag: reasons.length === 0 ? "ready" : "flagged", reasons };
}

function isBlankCell(cell: RawCell): boolean {
  return trimCell(cell) === "";
}

function hasAnyData(row: RaceInputRow): boolean {
  return Object.values(row).some((cell) => !isBlankCell(cell as RawCell));
}

// Cleans one input row. Returns null when the row is skipped, which the sheet does for a blank
// Period (rowBlank). A row with data but no Period is reported, an empty row is skipped silently.
export function cleanRow(
  row: RaceInputRow,
  sourceRow: number,
  warn: (w: RunWarning) => void,
): RaceCleanedFields | null {
  const notify: Notify = (message) => warn({ row: sourceRow, message });

  // A, B, C: =ARRAYFORMULA(IF(RawA<>"",TRIM(RawA),""))
  const period = trimCell(row.period);
  if (period === "") {
    if (hasAnyData(row)) notify("Period is blank, row skipped.");
    return null;
  }
  const channel = trimCell(row.channel);
  const campaignName = trimCell(row.campaignName);

  const reach = cleanCount(row.reach, "Reach", false, notify);
  const adSpend = cleanCount(row.adSpend, "Ad Spend", true, notify);
  const interactions = cleanCount(row.interactions, "Interactions", false, notify);
  const microConv = cleanCount(row.microConv, "Micro-Conv", false, notify);
  const macroConv = cleanCount(row.macroConv, "Macro-Conv", false, notify);
  const revenue = cleanCount(row.revenue, "Revenue", true, notify);
  const repeatInteractions = cleanCount(
    row.repeatInteractions,
    "Repeat Interactions",
    true,
    notify,
  );
  const newAudience = cleanNewAudience(row.newAudiencePct, notify);
  const avgOrderValue = cleanAvgOrderValue(row.avgOrderValue, macroConv, revenue, notify);
  const communityGrowth = cleanCommunityGrowth(row.communityGrowth, notify);
  const nps = cleanNps(row.npsScore, notify);

  const { flag, reasons } = cleanedFlag(reach, interactions, macroConv);
  if (flag === "flagged") notify(`Row flagged: ${reasons.join(", ")}.`);

  return {
    period,
    channel,
    campaignName,
    reach,
    newAudience,
    adSpend,
    interactions,
    microConv,
    macroConv,
    revenue,
    avgOrderValue,
    repeatInteractions,
    communityGrowth,
    nps,
    cleanedFlag: flag,
    flagReasons: reasons,
  };
}
