import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PREVIEW_ROWS, visibleRows } from "../../src/web/Plain.tsx";
import { Rail } from "../../src/web/Shell.tsx";

describe("steps and row preview", () => {
  it("the rail marks the current step, ticks the done ones and reads as words", () => {
    const html = renderToStaticMarkup(
      createElement(Rail, { step: 3, results: false, onGo: () => {} }),
    );
    expect(html).toContain('aria-label="Steps"');
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toContain("Data in");
    expect(html).toContain("Data check");
    expect(html).toContain("What to do next");
    // No results yet, so no step is a button.
    expect(html).not.toContain("<button");
  });

  it("only the dashboard and the next steps are buttons, and only with results", () => {
    const html = renderToStaticMarkup(
      createElement(Rail, { step: 4, results: true, onGo: () => {} }),
    );
    expect(html.match(/<button/g)).toHaveLength(2);
  });

  it("shows the first rows, then all up to the cap", () => {
    const rows = Array.from({ length: 300 }, (_, i) => i);
    expect(visibleRows(rows, false)).toHaveLength(PREVIEW_ROWS);
    expect(visibleRows(rows, true)).toHaveLength(300);
    expect(
      visibleRows(
        Array.from({ length: 5000 }, (_, i) => i),
        true,
      ),
    ).toHaveLength(1000);
  });
});
