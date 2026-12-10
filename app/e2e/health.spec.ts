import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

async function runExample(page: Page, tool: string) {
  await page.getByRole("link", { name: "Content Simplify" }).click();
  await page.locator("article", { hasText: tool }).getByRole("link", { name: "Start" }).click();
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByText("You are looking at example data")).toBeVisible();
}

const open = (page: Page) =>
  page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Business health" });

test("nothing run: the page says so and points to Home", async ({ page }) => {
  await page.goto("/");
  await open(page).click();
  await expect(page).toHaveURL(/#\/health$/);
  await expect(page.getByRole("heading", { name: "Business health", exact: true })).toBeVisible();
  await expect(page.getByText("You have not run a tool in this visit")).toBeVisible();
  await page.getByRole("link", { name: "Pick a tool" }).click();
  await expect(page.getByRole("heading", { name: "What do you want to find out?" })).toBeVisible();
});

test("two tools run: two rows with band words, three not run, and the link reopens the dashboard", async ({
  page,
}) => {
  await page.goto("/");
  await runExample(page, "Customer Retention Engine");
  await runExample(page, "Click-to-Cash Leak Detector");
  await open(page).click();

  await expect(page.getByText(/^2 of 5 tools run in this visit\./)).toBeVisible();
  const rfm = page.locator("li", { hasText: "Customer Retention Engine" });
  const race = page.locator("li", { hasText: "Click-to-Cash Leak Detector" });
  for (const row of [rfm, race]) {
    await expect(row.getByText(/^(Good|Watch|Act)$/)).toBeVisible();
    await expect(row.getByText(/^Look first: /)).toBeVisible();
    await expect(row.getByText(/^Rests on /)).toBeVisible();
  }
  await expect(page.getByText("Not run in this visit")).toHaveCount(3);
  await noViolations(page);

  await rfm.getByRole("link", { name: "Open the dashboard" }).click();
  await expect(page).toHaveURL(/#\/tool\/rfm$/);
  await expect(page.getByRole("heading", { name: "What to do first" })).toBeVisible();
});

test("a reload clears the visit", async ({ page }) => {
  await page.goto("/");
  await runExample(page, "Sales Funnel Leak Finder");
  await open(page).click();
  await expect(page.getByText(/^1 of 5 tools run in this visit\./)).toBeVisible();
  await page.reload();
  await expect(page.getByText("You have not run a tool in this visit")).toBeVisible();
});
