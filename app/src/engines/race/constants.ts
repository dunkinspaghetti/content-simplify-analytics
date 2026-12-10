// Thresholds and layout choices for the RACE engine.
// Source: engines/RACE Model/02-Code/GSCode/RACE MODEL Bundle Script Founders Final.md
// (CHANNEL_OPTIONS, buildCalculationsSheet, buildDashboardSheet).

export const RACE_ENGINE_VERSION = "2.0.0";

// CHANNEL_OPTIONS in the Founder script. They are suggestions for the form and the template only
// (F4): the channel table lists whatever channels the data holds.
export const CHANNEL_OPTIONS = [
  "Paid Social",
  "SEO & Content",
  "Email",
  "WhatsApp & SMS",
  "OOH & Print",
  "Events & Sponsorship",
  "Influencer",
  "Referral",
  "Direct",
  "Mixed",
] as const;

export interface Threshold {
  // At or above this value the KPI is healthy.
  healthy: number;
  // At or above this value (and below healthy) the KPI is monitor. Below it is critical.
  monitor: number;
}

// Calculations health score and metric flags, Dashboard KPI panel. Rates are fractions. The
// healthy lines also decide the weakest stage (F1).
export const KPI_THRESHOLDS = {
  actRate: { healthy: 0.03, monitor: 0.01 },
  microCvr: { healthy: 0.1, monitor: 0.03 },
  // F2: Macro-CVR is sales per lead, so its lines are lead to sale rates, not the sheet's
  // sales per visitor benchmarks of 2% and 0.5%. A proposal from the funnel's own shape (D-51).
  macroCvr: { healthy: 0.2, monitor: 0.1 },
  roas: { healthy: 4, monitor: 2 },
  loyaltyRate: { healthy: 0.2, monitor: 0.1 },
} as const satisfies Record<string, Threshold>;

// Health score: each KPI that has a value earns 20, 10 or 0 points. The score is points divided
// by the maximum possible for the KPIs present, times 100.
export const HEALTH_POINTS_HEALTHY = 20;
export const HEALTH_POINTS_MONITOR = 10;

// Dashboard SOSTAC control: progress at or above 1 is met, at or above 0.75 is close.
export const TARGET_MET_PROGRESS = 1;
export const TARGET_CLOSE_PROGRESS = 0.75;

// Raw sheet validation ranges.
export const NEW_AUDIENCE_RANGE = { min: 0, max: 100 } as const;
export const NPS_RANGE = { min: -100, max: 100 } as const;
