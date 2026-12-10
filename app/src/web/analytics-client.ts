// The one analytics instance for the page (see analytics.ts and D-57). Built on first use, in the
// browser only.

import {
  type Analytics,
  type AnalyticsConfig,
  type AnalyticsEvent,
  type AnalyticsWindow,
  configFromEnv,
  createAnalytics,
  ga4Configured,
} from "./analytics.ts";

let instance: Analytics | undefined;

export function analyticsConfig(): AnalyticsConfig {
  return configFromEnv(import.meta.env as Record<string, string | undefined>);
}

export function analytics(): Analytics {
  instance ??= createAnalytics(analyticsConfig(), window as unknown as AnalyticsWindow);
  return instance;
}

export const track = (name: AnalyticsEvent) => analytics().event(name);
export const consentNeeded = () => ga4Configured(analyticsConfig());
