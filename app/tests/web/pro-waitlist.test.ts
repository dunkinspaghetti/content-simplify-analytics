import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { EVENTS } from "../../src/web/analytics.ts";
import { PRO_TEASER, PRO_WAITLIST_ON, PRO_WAITLIST_URL } from "../../src/web/pro.ts";

const source = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../../src/web/${path}`, import.meta.url)), "utf8");

describe("Pro waitlist (Phase 0)", () => {
  it("is switched on and points at the Substack sign-up page over https", () => {
    expect(PRO_WAITLIST_ON).toBe(true);
    const url = new URL(PRO_WAITLIST_URL);
    expect(url.protocol).toBe("https:");
    expect(url.hostname.endsWith(".substack.com")).toBe(true);
    expect(url.search).toBe("");
  });

  it("counts the click as one fixed event name", () => {
    expect(EVENTS).toContain("pro_waitlist_click");
    expect(source("ProWaitlist.tsx")).toContain('track("pro_waitlist_click")');
  });

  it("collects no email in the app: the card only links out, in a new tab", () => {
    const card = source("ProWaitlist.tsx");
    expect(card).not.toMatch(/<form|<input|fetch\(/);
    expect(card).toContain("newTab");
    expect(source("shell/ui.tsx")).toContain('rel: "noopener noreferrer"');
  });

  it("sits under every dashboard and is named on the privacy page", () => {
    expect(source("ToolFlow.tsx")).toContain("<ProWaitlist />");
    expect(source("shell/Privacy.tsx")).toContain("Join the waitlist");
  });

  it("keeps the teaser plain: no price, no date, no em dash, no bold marks", () => {
    const all = JSON.stringify(PRO_TEASER);
    expect(all).not.toMatch(/[$₹]|\bNPR\b|\bUSD\b|\d{4}/);
    expect(all).not.toContain("—");
    expect(all).not.toContain("**");
    expect(all).toContain("Every free tool stays free.");
    expect(PRO_TEASER.features.length).toBeGreaterThanOrEqual(3);
  });
});
