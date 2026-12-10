import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// Wave 02.2 mockups: every screen passes axe (WCAG A and AA). SHOTS=1 also saves the screenshots
// committed in docs/logs/screenshots.
const SCREENS: [string, string, ((p: Page) => Promise<void>)?][] = [
  ["home", "#/"],
  ["step1-data-in", "#/rfm/1"],
  ["step2-match", "#/rfm/2"],
  ["step3-check", "#/rfm/3"],
  ["step4-owner", "#/rfm/4"],
  ["step4-analyst", "#/rfm/4", (p) => p.getByRole("button", { name: "Analyst" }).click()],
  ["step5-next", "#/rfm/5"],
];

for (const [name, hash, act] of SCREENS) {
  test(`mockup ${name} has no WCAG A or AA violations`, async ({ page }) => {
    await page.goto(`/mockups/${hash}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (act) await act(page);
    if (hash === "#/rfm/4") await expect(page.locator("figure svg").first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    if (process.env.SHOTS) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `../docs/logs/screenshots/w2-2-${name}.png`, fullPage: true });
    }
  });
}
