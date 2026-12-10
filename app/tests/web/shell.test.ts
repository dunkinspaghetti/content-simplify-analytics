import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CURRENCIES } from "../../src/web/format.ts";
import { Home } from "../../src/web/shell/Home.tsx";
import { Privacy } from "../../src/web/shell/Privacy.tsx";
import { parseRoute, toolHref } from "../../src/web/shell/route.ts";
import { DEFAULT_CURRENCY_LABEL, VIEWS } from "../../src/web/shell/settings.tsx";
import { TOOLS, toolById } from "../../src/web/shell/tools.ts";

describe("shell routes", () => {
  it("reads Home, the privacy page and tools from the hash", () => {
    expect(parseRoute("")).toEqual({ name: "home" });
    expect(parseRoute("#/")).toEqual({ name: "home" });
    expect(parseRoute("#/privacy")).toEqual({ name: "privacy" });
    expect(parseRoute("#/feedback")).toEqual({ name: "feedback" });
    expect(parseRoute("#/tool/rfm")).toEqual({ name: "tool", id: "rfm", known: true });
    expect(parseRoute("#/tool/nothing")).toEqual({ name: "tool", id: "nothing", known: false });
    expect(parseRoute("#/elsewhere")).toEqual({ name: "home" });
  });

  it("builds a link that reads back to the same tool", () => {
    for (const tool of TOOLS) expect(parseRoute(toolHref(tool.id))).toMatchObject({ id: tool.id });
  });
});

describe("shell tools and settings", () => {
  it("lists the five tools by problem, all with a dashboard", () => {
    expect(TOOLS.map((t) => t.id)).toEqual(["rfm", "clv-nps", "race", "aida", "aarrr-rarra"]);
    expect(TOOLS.filter((t) => t.engine !== null).map((t) => t.engine)).toEqual([
      "rfm",
      "clv-nps",
      "race",
      "aida",
      "aarrr-rarra",
    ]);
    expect(toolById("race")?.name).toBe("Click-to-Cash Leak Detector");
  });

  it("starts in the Owner view with USD, which the picker offers", () => {
    expect(VIEWS).toEqual(["Owner", "Analyst"]);
    expect(DEFAULT_CURRENCY_LABEL).toBe("USD");
    expect(CURRENCIES).toContain(DEFAULT_CURRENCY_LABEL);
  });

  it("Home links to the tools that exist and marks the rest coming soon", () => {
    const html = renderToStaticMarkup(createElement(Home));
    expect(html).toContain('href="#/tool/rfm"');
    expect(html).toContain('href="#/tool/race"');
    expect(html).toContain('href="#/tool/clv-nps"');
    expect(html).toContain('href="#/tool/aida"');
    expect(html).toContain('href="#/tool/aarrr-rarra"');
    expect(html).not.toContain("Coming soon");
  });

  it("the privacy page says what is stored, what is counted and what feedback carries", () => {
    const html = renderToStaticMarkup(createElement(Privacy));
    expect(html).toContain("Nothing is saved");
    expect(html).toContain("not sent to");
    expect(html).toContain("Umami");
    expect(html).toContain("press Accept");
    expect(html).toContain("column names");
    expect(html).toContain("rough location");
  });
});
