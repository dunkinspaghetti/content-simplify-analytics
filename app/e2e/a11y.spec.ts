import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

const ROUTES: [string, string][] = [
  ["home", "#/"],
  ["privacy", "#/privacy"],
  ["feedback", "#/feedback"],
  ["health with nothing run", "#/health"],
  ["a tool that does not exist", "#/tool/nothing"],
  ["a tool start screen", "#/tool/aida"],
];

for (const [name, hash] of ROUTES) {
  test(`route: ${name} has no violations and moves focus to its heading`, async ({ page }) => {
    await page.goto("/");
    await page.evaluate((h) => {
      window.location.hash = h;
    }, hash);
    await expect(page.locator("h1").first()).toBeFocused();
    await noViolations(page);
  });
}

const TOOLS = ["rfm", "race", "clv-nps", "aida", "aarrr-rarra"];

for (const tool of TOOLS) {
  test(`dashboard ${tool}: Owner and Analyst views, charts have a text alternative, no violations`, async ({
    page,
  }) => {
    await page.goto(`/#/tool/${tool}`);
    await page.getByRole("button", { name: "Try the example data" }).click();
    await expect(page.locator("figure[data-chart] svg").first()).toBeVisible();
    for (const view of ["Owner", "Analyst"]) {
      await page.getByRole("group", { name: "View" }).getByRole("button", { name: view }).click();
      await expect(page.locator("figure[data-chart] svg").first()).toBeVisible();
      for (const fig of await page.locator("figure[data-chart]").all()) {
        // The reading line is the text alternative, in the figure caption and the image label.
        await expect(fig.locator("figcaption")).not.toBeEmpty();
        expect(await fig.locator('[role="img"]').getAttribute("aria-label")).toMatch(/\S/);
      }
      await noViolations(page);
    }
  });
}

test("keyboard: Tab reaches every control with a visible focus, and a route change lands on the heading", async ({
  page,
}) => {
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByRole("heading", { name: /Customer by customer/ })).toBeVisible();
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  const expected = await page.evaluate(
    () =>
      document.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]',
      ).length,
  );
  const seen = new Set<Element | string>();
  const weak: string[] = [];
  for (let i = 0; i < expected + 5; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const outline = s.outlineStyle !== "none" && Number.parseFloat(s.outlineWidth) > 0;
      const ring = s.boxShadow !== "none";
      const label = `${el.tagName} ${el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 30) ?? ""}`;
      return {
        label,
        visible: outline || ring,
        id: `${label}#${[...document.querySelectorAll(el.tagName)].indexOf(el)}`,
      };
    });
    if (!info) break;
    if (seen.has(info.id)) break;
    seen.add(info.id);
    if (!info.visible) weak.push(info.label);
  }
  expect(weak).toEqual([]);
  expect(seen.size).toBeGreaterThan(20);

  await page
    .getByRole("navigation", { name: "Pages" })
    .getByRole("link", { name: "Business health" })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Business health", exact: true })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
});
