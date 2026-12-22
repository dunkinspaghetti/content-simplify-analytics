// The only file that talks to Umami or GA4 (D-57). An event is one of a fixed list of names, and a
// page view carries only a route name, so a value, a column name or a file name cannot be sent:
// there is no argument to put one in. Umami loads when its two ids are set at build time. GA4
// loads only after the person accepts the banner, and only when its id is set.

export const EVENTS = [
  "tool_started",
  "results_shown",
  "export_csv",
  "export_xlsx",
  "export_png",
  "print",
  "prompt_copy",
  "feedback_sent",
  "pro_waitlist_click",
] as const;
export type AnalyticsEvent = (typeof EVENTS)[number];

export interface AnalyticsConfig {
  umamiSrc?: string | undefined;
  umamiId?: string | undefined;
  ga4Id?: string | undefined;
}

export interface AnalyticsWindow {
  document: {
    createElement: (tag: "script") => HTMLScriptElement;
    head: Pick<HTMLHeadElement, "appendChild">;
  };
  umami?: {
    track: (
      name: string | ((props: Record<string, unknown>) => Record<string, unknown>),
      data?: unknown,
    ) => void;
  };
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
}

// The route name a page view reports, never a file or tool state.
export type RouteName = "home" | "privacy" | "feedback" | "health" | `tool/${string}`;

export function configFromEnv(env: Record<string, string | undefined>): AnalyticsConfig {
  return {
    umamiSrc: env.VITE_UMAMI_SRC,
    umamiId: env.VITE_UMAMI_WEBSITE_ID,
    ga4Id: env.VITE_GA4_ID,
  };
}

export function ga4Configured(config: AnalyticsConfig): boolean {
  return Boolean(config.ga4Id);
}

function addScript(
  win: AnalyticsWindow,
  src: string,
  attrs: Record<string, string>,
  onload?: () => void,
) {
  const script = win.document.createElement("script");
  script.async = true;
  script.src = src;
  for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
  if (onload) script.onload = onload;
  win.document.head.appendChild(script);
}

export function createAnalytics(config: AnalyticsConfig, win: AnalyticsWindow) {
  let ga4On = false;
  // The Umami script loads after the page, so a call made before it is ready (the landing page
  // view) waits here and runs when the script has loaded.
  const waiting: (() => void)[] = [];
  const umamiWanted = Boolean(config.umamiSrc && config.umamiId);
  const withUmami = (call: (umami: NonNullable<AnalyticsWindow["umami"]>) => void) => {
    if (win.umami) call(win.umami);
    else if (umamiWanted) {
      waiting.push(() => {
        if (win.umami) call(win.umami);
      });
    }
  };
  if (config.umamiSrc && config.umamiId) {
    addScript(
      win,
      config.umamiSrc,
      {
        "data-website-id": config.umamiId,
        "data-auto-track": "false",
        "data-do-not-track": "true",
      },
      () => {
        for (const call of waiting.splice(0)) call();
      },
    );
  }
  return {
    // Called when the person presses Accept on the banner.
    acceptGa4() {
      if (!config.ga4Id || ga4On) return;
      ga4On = true;
      win.dataLayer = win.dataLayer ?? [];
      const layer = win.dataLayer;
      // gtag.js only reads Arguments objects from the data layer, not arrays, so this must be a
      // plain function that pushes `arguments`.
      win.gtag = function () {
        // biome-ignore lint/complexity/noArguments: see above
        layer.push(arguments);
      };
      win.gtag("js", new Date());
      win.gtag("config", config.ga4Id, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      addScript(
        win,
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.ga4Id)}`,
        {},
      );
    },
    pageView(route: RouteName) {
      const url = `/${route === "home" ? "" : route}`;
      withUmami((umami) => umami.track((props) => ({ ...props, url, title: route })));
      if (ga4On) win.gtag?.("event", "page_view", { page_path: url, page_title: route });
    },
    event(name: AnalyticsEvent) {
      withUmami((umami) => umami.track(name));
      if (ga4On) win.gtag?.("event", name);
    },
  };
}

export type Analytics = ReturnType<typeof createAnalytics>;
