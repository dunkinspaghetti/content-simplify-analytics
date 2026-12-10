import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("testers page has no axe violations and links to the app and the feedback form", async ({
  page,
}) => {
  await page.goto("/testers.html");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await page.getByRole("link", { name: "Open the app" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("h1").first()).toBeVisible();
  await page.goto("/testers.html");
  await page.getByRole("link", { name: "feedback form" }).click();
  await expect(page.getByRole("heading", { name: "Tell us what you think" })).toBeVisible();
});
