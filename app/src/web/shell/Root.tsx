// The app root: settings, routes and the shell. Home, the privacy page and the tool pages.

import { useEffect } from "react";
import type { RouteName } from "../analytics.ts";
import { analytics } from "../analytics-client.ts";
import { ToolFlow } from "../ToolFlow.tsx";
import { AppShell } from "./AppShell.tsx";
import { ConsentBanner } from "./ConsentBanner.tsx";
import { ErrorBoundary } from "./ErrorBoundary.tsx";
import { Feedback } from "./Feedback.tsx";
import { Health } from "./Health.tsx";
import { Home } from "./Home.tsx";
import { Privacy } from "./Privacy.tsx";
import { type Route, useRoute } from "./route.ts";
import { SettingsProvider, useSettings } from "./settings.tsx";
import { toolById } from "./tools.ts";
import { LinkButton } from "./ui.tsx";

function ToolPage({ id }: { id: string }) {
  const { currency, view, setResultsShown } = useSettings();
  const tool = toolById(id);
  if (!tool?.engine) {
    return (
      <div className="shell flex max-w-[720px] flex-col gap-4">
        <h1
          data-page-heading
          tabIndex={-1}
          className="font-title text-page-title font-semibold outline-none"
        >
          {tool ? `${tool.name} is coming soon` : "We could not find that tool"}
        </h1>
        <p className="text-ink-2">
          {tool
            ? "This tool is not ready yet. Pick one of the other tools from the home page."
            : "Pick one of the tools from the home page."}
        </p>
        <div>
          <LinkButton href="#/">Back to the tools</LinkButton>
        </div>
      </div>
    );
  }
  return (
    <ToolFlow
      key={tool.id}
      engine={tool.engine}
      currency={currency}
      view={view}
      onResultsShown={setResultsShown}
    />
  );
}

// A page view reports the route name only (D-57).
function routeName(route: Route): RouteName {
  if (route.name === "tool") return route.known ? `tool/${route.id}` : "home";
  return route.name;
}

function Pages() {
  const route = useRoute();
  const name = routeName(route);
  useEffect(() => analytics().pageView(name), [name]);
  return (
    <AppShell route={route}>
      {/* The key gives each page a fresh boundary, so moving to another page recovers. */}
      <ErrorBoundary key={route.name === "tool" ? `tool/${route.id}` : route.name}>
        {route.name === "privacy" && <Privacy />}
        {route.name === "feedback" && <Feedback />}
        {route.name === "health" && <Health />}
        {route.name === "tool" && <ToolPage id={route.id} />}
        {route.name === "home" && <Home />}
      </ErrorBoundary>
    </AppShell>
  );
}

export function Root() {
  return (
    <SettingsProvider>
      <Pages />
      <ConsentBanner />
    </SettingsProvider>
  );
}
