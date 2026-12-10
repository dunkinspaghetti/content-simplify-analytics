// Hash routes, so the static host needs no rewrite rules: #/ is Home, #/privacy the privacy page
// and #/tool/<id> a tool. Anything else is Home.

import { useEffect, useRef, useState } from "react";
import { toolById } from "./tools.ts";

export type Route =
  | { name: "home" }
  | { name: "privacy" }
  | { name: "feedback" }
  | { name: "health" }
  | { name: "tool"; id: string; known: boolean };

export function parseRoute(hash: string): Route {
  if (hash === "#/privacy") return { name: "privacy" };
  if (hash === "#/feedback") return { name: "feedback" };
  if (hash === "#/health") return { name: "health" };
  const tool = /^#\/tool\/([a-z0-9-]+)$/.exec(hash);
  if (tool?.[1]) return { name: "tool", id: tool[1], known: toolById(tool[1]) !== undefined };
  return { name: "home" };
}

export const HOME_HREF = "#/";
export const PRIVACY_HREF = "#/privacy";
export const FEEDBACK_HREF = "#/feedback";
export const HEALTH_HREF = "#/health";
export const toolHref = (id: string) => `#/tool/${id}`;

// The current route. A route change scrolls to the top and, once the new page is drawn, moves the
// keyboard to its heading (so a screen reader starts at the top of what changed).
export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash);
  const first = useRef(true);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the route changes
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>("[data-page-heading], [data-step-heading]")?.focus();
  }, [hash]);
  return parseRoute(hash);
}
