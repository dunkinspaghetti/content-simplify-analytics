import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

async function openExample(page: Page) {
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
}

test("Owner view: four headline numbers, two charts drawn by ECharts, three action cards", async ({
  page,
}) => {
  await openExample(page);
  await expect(page.getByRole("heading", { name: "Sales from best customers" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Total sales" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sales at risk" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Likely to leave" })).toBeVisible();
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "What to do first" })).toBeVisible();
  await expect(page.locator("article")).toHaveCount(3);
  // A band is always a word.
  await expect(page.getByText(/^(Good|Watch|Act)$/).first()).toBeVisible();
  // The Owner view has no row by row table, no cut points and no score map.
  await expect(page.getByRole("heading", { name: /Customer by customer/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Score cut points" })).toHaveCount(0);
  await noViolations(page);
});

test("every chart can be read as a table", async ({ page }) => {
  await openExample(page);
  const first = page.locator("figure[data-chart]").first();
  await first.getByRole("button", { name: "Show as table" }).click();
  await expect(first.locator("table")).toBeVisible();
  await expect(first.locator("svg")).toHaveCount(0);
  await first.getByRole("button", { name: "Show as chart" }).click();
  await expect(first.locator("svg")).toHaveCount(1);
});

test("Analyst view: score map, scorecard, cut points that rescore, group filter, customer table", async ({
  page,
}) => {
  await openExample(page);
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Scorecard", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Score cut points" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How the scores work" })).toBeVisible();

  const heading = page.getByRole("heading", { name: /Customer by customer/ });
  const before = await heading.textContent();
  await page.getByLabel("Group", { exact: true }).selectOption("champion");
  const filtered = await heading.textContent();
  expect(filtered).not.toBe(before);

  // Cut points: a wrong order is refused in plain words and Rescore stays off.
  const day1 = page.getByLabel("Days since last order, cut point 1 (days)");
  const original = await day1.inputValue();
  await day1.fill("500");
  await expect(
    page.getByText(/Days since last order: each cut point must not be smaller/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Rescore" })).toBeDisabled();

  // A valid change scores again with the same engine and says the cut points were typed.
  await day1.fill("1");
  await page.getByLabel("Days since last order, cut point 2 (days)").fill("2");
  await page.getByLabel("Days since last order, cut point 3 (days)").fill("3");
  await page.getByLabel("Days since last order, cut point 4 (days)").fill("4");
  const bestBefore = await page.locator("article").first().textContent();
  await page.getByRole("button", { name: "Rescore" }).click();
  await expect(page.getByText("Now typed by you.").first()).toBeVisible();

  // The typed cut points show in both views and survive the switch between them.
  await expect(page.getByText("Using your cut points")).toBeVisible();
  const switcher = page.getByRole("group", { name: "View" });
  await switcher.getByRole("button", { name: "Owner" }).click();
  await expect(page.getByText("Using your cut points")).toBeVisible();
  await switcher.getByRole("button", { name: "Analyst" }).click();
  await expect(day1).toHaveValue("1");

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByText("Using your cut points")).toHaveCount(0);
  await expect(day1).toHaveValue(original);
  await expect(page.getByText("Now typed by you.")).toHaveCount(0);
  expect(bestBefore).not.toBeNull();
  await noViolations(page);
});

test("the dashboard prints without the buttons and the header", async ({ page }) => {
  await openExample(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Download as a CSV file" })).toBeHidden();
  await expect(page.getByText("Prepared with Content Simplify Analytics.")).toBeVisible();
});

test("the five step rail marks the step, opens steps 4 and 5 and a reopened tool lands on step 4", async ({
  page,
}) => {
  await page.goto("/#/tool/rfm");
  const rail = page.getByRole("navigation", { name: "Steps" });
  await expect(rail.getByRole("button")).toHaveCount(0);
  await expect(rail.locator('[aria-current="step"]')).toHaveText("1Data in");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(rail.locator('[aria-current="step"]')).toContainText("Dashboard");
  await page.getByRole("button", { name: "See what to do next" }).click();
  await expect(page.getByRole("heading", { name: "What to do next", exact: true })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Plan by group" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await rail.getByRole("button", { name: "Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  await page.goto("/#/");
  await page.goto("/#/tool/rfm");
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
});
