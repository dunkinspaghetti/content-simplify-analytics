// Calculations logic of the Founder script with the F1 to F11 fixes of docs/specs/aida.md. Only
// READY rows reach any figure.

import { mean } from "../shared/numbers.ts";
import type { Band } from "../shared/run-result.ts";
import { type CleanedAida, idKey, segmentKey } from "./clean.ts";
import {
  type AidaStage,
  BAND_GOOD,
  BAND_WATCH,
  LEVEL_GAP,
  MIN_GROUP,
  PRICE_LED_FROM,
  REASON_REPEATED_ID,
  STAGE_WEIGHT,
  STAGES,
  WEAK_BELOW,
} from "./constants.ts";
import type { AidaFigures, AidaRow, Bottleneck, SegmentRow, Share } from "./types.ts";

// F10: one band set for every stage score and the overall score.
export function bandOf(value: number | null): Band | null {
  if (value === null) return null;
  return value >= BAND_GOOD ? "healthy" : value >= BAND_WATCH ? "monitor" : "critical";
}

const avg = (a: number, b: number) => (a + b) / 2;

// F9 first, since a row's reasons decide whether it is scored. A repeat is flagged whatever state
// the earlier row was in.
export function buildRows(cleaned: readonly CleanedAida[]): AidaRow[] {
  const seen = new Set<string>();
  return cleaned.map((c) => {
    const reasons = [...c.reasons];
    const fields = [...c.fields];
    if (c.responseId !== "") {
      const key = idKey(c.responseId);
      if (seen.has(key)) {
        reasons.push(REASON_REPEATED_ID);
        fields.push("Response ID");
      }
      seen.add(key);
    }
    const ready = reasons.length === 0;
    const a = c.answers;
    const base = {
      sourceRow: c.sourceRow,
      responseId: c.responseId,
      timestamp: c.timestamp,
      ageRange: c.ageRange,
      customerType: c.customerType,
      discoveryChannel: c.discoveryChannel,
      actionTaken: c.actionTaken,
      answers: a,
      knowledge: c.knowledge,
      outcome: c.outcome,
      decisionSpeed: c.decisionSpeed,
      wouldRecommend: c.wouldRecommend,
      flagReasons: reasons,
      flagFields: fields,
    };
    if (
      !ready ||
      a.findability === null ||
      a.contentEngagement === null ||
      a.benefitComm === null ||
      a.productFit === null ||
      a.priceInfluence === null ||
      a.emotionalConnection === null ||
      a.satisfaction === null
    ) {
      return {
        ...base,
        cleanedFlag: "flagged",
        scores: null,
        overall: null,
        band: null,
        weak: null,
        priceLed: null,
      } satisfies AidaRow;
    }
    // F7: Awareness from Findability and Knowledge, Findability alone when Knowledge is unknown.
    const awareness = c.knowledge === null ? a.findability : avg(a.findability, c.knowledge);
    const interest = avg(a.contentEngagement, a.benefitComm);
    // F6: Price Influence is not part of Desire.
    const desire = avg(a.productFit, a.emotionalConnection);
    // F5: a person with no action rates satisfaction alone.
    const action =
      c.outcome === "noAction" || a.purchaseEase === null
        ? a.satisfaction
        : avg(a.purchaseEase, a.satisfaction);
    const scores: Record<AidaStage, number> = { awareness, interest, desire, action };
    const overall = STAGES.reduce((total, s) => total + scores[s] * STAGE_WEIGHT[s], 0);
    return {
      ...base,
      cleanedFlag: "ready",
      scores,
      overall,
      band: bandOf(overall),
      weak: {
        awareness: awareness < WEAK_BELOW,
        interest: interest < WEAK_BELOW,
        desire: desire < WEAK_BELOW,
        action: action < WEAK_BELOW,
      },
      priceLed: a.priceInfluence >= PRICE_LED_FROM,
    } satisfies AidaRow;
  });
}

const share = (count: number, of: number): Share => ({ count, share: of > 0 ? count / of : null });

// F3. The stage with the lowest mean, plus every stage less than LEVEL_GAP above it.
export function bottleneckOf(means: Record<AidaStage, number | null>): Bottleneck | null {
  const known = STAGES.filter((s) => means[s] !== null).map((s) => ({ s, v: means[s] as number }));
  if (known.length === 0) return null;
  known.sort((x, y) => x.v - y.v);
  const lowest = known[0]?.v ?? 0;
  const level = known.filter((k) => k.v - lowest < LEVEL_GAP - 1e-9);
  return level.length === 1
    ? { kind: "single", stage: level[0]?.s ?? "awareness" }
    : { kind: "level", stages: level.map((k) => k.s) };
}

// F11. Every value present, read loosely, largest group first, first spelling kept.
function segmentTable(rows: readonly AidaRow[], pick: (r: AidaRow) => string): SegmentRow[] {
  const groups = new Map<string, { label: string; rows: AidaRow[] }>();
  for (const r of rows) {
    const label = pick(r);
    if (label === "") continue;
    const key = segmentKey(label);
    const g = groups.get(key);
    if (g) g.rows.push(r);
    else groups.set(key, { label, rows: [r] });
  }
  return [...groups.values()]
    .map((g): SegmentRow => {
      const tooFew = g.rows.length < MIN_GROUP;
      return {
        label: g.label,
        count: g.rows.length,
        conversion: tooFew
          ? null
          : g.rows.filter((r) => r.outcome === "converted").length / g.rows.length,
        meanOverall: tooFew ? null : mean(g.rows.map((r) => r.overall)),
        tooFew,
      };
    })
    .sort((x, y) => y.count - x.count);
}

export function figuresOf(all: readonly AidaRow[]): AidaFigures {
  const ready = all.filter((r) => r.cleanedFlag === "ready");
  const n = ready.length;
  const flaggedByReason: Record<string, number> = {};
  for (const r of all) {
    if (r.cleanedFlag !== "flagged") continue;
    for (const reason of r.flagReasons)
      flaggedByReason[reason] = (flaggedByReason[reason] ?? 0) + 1;
  }

  const stageMeans = {} as Record<AidaStage, number | null>;
  const stageBands = {} as Record<AidaStage, Band | null>;
  const weak = {} as Record<AidaStage, Share>;
  for (const s of STAGES) {
    stageMeans[s] = mean(ready.map((r) => r.scores?.[s] ?? null));
    stageBands[s] = bandOf(stageMeans[s]);
    weak[s] = share(ready.filter((r) => r.weak?.[s]).length, n);
  }
  const overallMean = mean(ready.map((r) => r.overall));

  const count = (o: "converted" | "noAction" | "other") =>
    share(ready.filter((r) => r.outcome === o).length, n);
  const yes = ready.filter((r) => r.wouldRecommend === true).length;
  const no = ready.filter((r) => r.wouldRecommend === false).length;

  // Channel counts, loosely read.
  const channels = new Map<string, { label: string; count: number }>();
  for (const r of ready) {
    if (r.discoveryChannel === "") continue;
    const key = segmentKey(r.discoveryChannel);
    const c = channels.get(key);
    if (c) c.count += 1;
    else channels.set(key, { label: r.discoveryChannel, count: 1 });
  }
  const topCount = Math.max(0, ...[...channels.values()].map((c) => c.count));
  const discoveryChannel = segmentTable(ready, (r) => r.discoveryChannel);
  const eligible = discoveryChannel.filter((g) => g.conversion !== null);
  let best: AidaFigures["bestConvertingChannel"] = null;
  for (const g of eligible) {
    if (g.conversion === null) continue;
    if (best === null || g.conversion > best.conversion) {
      best = { label: g.label, conversion: g.conversion, count: g.count };
    }
  }

  return {
    responses: n,
    flaggedRows: all.length - n,
    flaggedByReason,
    stageMeans,
    stageBands,
    overallMean,
    overallBand: bandOf(overallMean),
    weak,
    converted: count("converted"),
    noAction: count("noAction"),
    otherAction: count("other"),
    wouldRecommend: { yes, no, pct: yes + no > 0 ? yes / (yes + no) : null },
    priceLed: share(ready.filter((r) => r.priceLed).length, n),
    meanDecisionSpeed: mean(ready.map((r) => r.decisionSpeed)),
    bottleneck: bottleneckOf(stageMeans),
    topChannel:
      topCount === 0
        ? null
        : {
            labels: [...channels.values()].filter((c) => c.count === topCount).map((c) => c.label),
            count: topCount,
          },
    bandCounts: {
      healthy: ready.filter((r) => r.band === "healthy").length,
      monitor: ready.filter((r) => r.band === "monitor").length,
      critical: ready.filter((r) => r.band === "critical").length,
    },
    knowledgeUnknownRows: ready.filter((r) => r.knowledge === null).length,
    ageRange: segmentTable(ready, (r) => r.ageRange),
    customerType: segmentTable(ready, (r) => r.customerType),
    discoveryChannel,
    bestConvertingChannel: best,
  };
}
