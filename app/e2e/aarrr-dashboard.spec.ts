import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

const TITLE = "Which stage of growth holds you back";

async function openExample(page: Page) {
  await page.goto("/#/tool/aarrr-rarra");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
}

const HEADER =
  "Cohort Period,Acquisition Channel,New Users,Activated Users,Retained Users,Paying Users,Revenue";
const ROWS = [
  "03/07/2025,Search,1000,400,100,50,50000",
  "04/07/2025,Social,1000,400,100,50,50000",
  "05/07/2025,Search,1000,400,100,50,50000",
  "06/07/2025,Search,1000,100,600,50,50000",
];
const csv = (name: string, body: string) => ({
  name,
  mimeType: "text/csv",
  buffer: Buffer.from(body),
});

test("Owner view: four headline numbers, four ECharts, the trend tiles and action cards", async ({
  page,
}) => {
  await openExample(page);
  for (const name of [
    "How healthy your growth is",
    "The stage holding growth back",
    "Money in the latest month",
    "Where to put your effort",
  ]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(4);
  await expect(page.getByRole("heading", { name: "Which way things are moving" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What to do first" })).toBeVisible();
  expect(await page.locator("article").count()).toBe(3);
  await expect(page.getByText(/^Rests on /).first()).toBeVisible();
  await expect(page.getByText(/^(Good|Watch|Act)$/).first()).toBeVisible();
  // The tables are Analyst only.
  await expect(page.getByRole("heading", { name: "Stage by stage" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Row by row/ })).toHaveCount(0);
  await noViolations(page);
});

test("Analyst view: stage, month and channel tables, the order switch, filters and axe", async ({
  page,
}) => {
  await openExample(page);
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByRole("heading", { name: "Stage by stage" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Month by month" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "By channel", exact: true })).toBeVisible();
  // The example has the RARRA signal met, so the order starts with Retention.
  const stage = page.getByRole("table", { name: /Stage table/ }).or(page.locator("table").first());
  await expect(stage.locator("tbody tr").first()).toContainText("Retention");
  await page.getByLabel("Stage order", { exact: true }).selectOption("aarrr");
  await expect(stage.locator("tbody tr").first()).toContainText("Acquisition");
  const heading = page.getByRole("heading", { name: /Row by row \((\d+)\)/ });
  const count = async () => Number(/\((\d+)\)/.exec((await heading.textContent()) ?? "")?.[1]);
  expect(await count()).toBe(63);
  await page.getByLabel("Weakest stage", { exact: true }).selectOption("retention");
  const some = await count();
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(63);
  await page.getByLabel("Data", { exact: true }).selectOption("flagged");
  await expect(page.getByText("No rows match this filter.")).toBeVisible();
  await noViolations(page);
});

test("a file with a day first date and an impossible row: left out with the reason, nothing leaves the page", async ({
  page,
}) => {
  const outgoing: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") outgoing.push(r.url());
  });
  await page.goto("/#/tool/aarrr-rarra");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(csv("cohorts.csv", [HEADER, ...ROWS].join("\n")));
  await expect(page.getByRole("heading", { name: "Match columns" })).toBeVisible();
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByText(/4 rows read, 3 will be used/)).toBeVisible();
  await page.getByRole("button", { name: "See the dashboard" }).click();
  await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
  await expect(page.getByText("3 of 4 rows used")).toBeVisible();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByText("Retained is more than Activated: 1")).toBeVisible();
  await noViolations(page);
  expect(outgoing).toEqual([]);
});

test("step 5 holds the plan by stage, weakest first", async ({ page }) => {
  await openExample(page);
  await page.getByRole("button", { name: "See what to do next" }).click();
  await expect(page.getByRole("heading", { name: "Plan by stage" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Action plan table" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "First", exact: true })).toHaveCount(1);
  await noViolations(page);
});

test("the template downloads with the sheet's 11 columns", async ({ page }) => {
  await page.goto("/#/tool/aarrr-rarra");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download the template" }).click();
  const template = await download;
  expect(template.suggestedFilename()).toBe("afs-aarrr-rarra-template.csv");
  const head = readFileSync((await template.path()) as string, "utf8").split("\r\n")[0] ?? "";
  expect(head.split(",")).toHaveLength(11);
  expect(head.endsWith("Notes")).toBe(true);
});

test("Home lists the Growth Engine as ready and every tool now has a Start button", async ({
  page,
}) => {
  await page.goto("/#/");
  await expect(page.getByRole("link", { name: "Start" })).toHaveCount(5);
  await page
    .getByRole("article")
    .filter({ hasText: "Growth Engine" })
    .getByRole("link", { name: "Start" })
    .click();
  await expect(page).toHaveURL(/#\/tool\/aarrr-rarra$/);
  await expect(page.getByRole("heading", { name: "Data in", exact: true })).toBeVisible();
});
