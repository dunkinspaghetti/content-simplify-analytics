import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

const TITLE = "Where your sales funnel leaks";

async function openExample(page: Page) {
  await page.goto("/#/tool/aida");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
}

const HEADER =
  "Findability,Content Engagement,Benefit Comm,Product Fit,Price Influence,Emotional Connection,Action Taken,Purchase Ease,Overall Satisfaction";
const ROWS = [
  "4,4,4,4,2,4,Made a purchase,4,5",
  "2,3,2,3,4,2,No action yet,,2",
  "3,3,3,3,3,3,Submitted inquiry / quote request,3,3",
  "9,3,3,3,3,3,Made a purchase,3,3",
];
const csv = (name: string, body: string) => ({
  name,
  mimeType: "text/csv",
  buffer: Buffer.from(body),
});

test("Owner view: four headline numbers, four ECharts, how people find you and action cards", async ({
  page,
}) => {
  await openExample(page);
  for (const name of [
    "How well your funnel works",
    "Bought or enquired",
    "Would buy again or recommend you",
    "Where the funnel leaks most",
  ]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(4);
  await expect(
    page.getByRole("heading", { name: "How people find you and choose you" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "What to do first" })).toBeVisible();
  expect(await page.locator("article").count()).toBe(3);
  await expect(page.getByText(/^Rests on /).first()).toBeVisible();
  await expect(page.getByText(/^(Good|Watch|Act)$/).first()).toBeVisible();
  // The tables are Analyst only.
  await expect(page.getByRole("heading", { name: "Step by step" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Answer by answer/ })).toHaveCount(0);
  await noViolations(page);
});

test("Analyst view: step table, group tables, filters and axe", async ({ page }) => {
  await openExample(page);
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByRole("heading", { name: "Step by step" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "By where they found you", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("too few").first()).toBeVisible();
  const heading = page.getByRole("heading", { name: /Answer by answer \((\d+)\)/ });
  const count = async () => Number(/\((\d+)\)/.exec((await heading.textContent()) ?? "")?.[1]);
  expect(await count()).toBe(120);
  await page.getByLabel("What they did", { exact: true }).selectOption("noAction");
  const none = await count();
  expect(none).toBeGreaterThan(0);
  expect(none).toBeLessThan(120);
  await page.getByLabel("Data", { exact: true }).selectOption("flagged");
  await expect(page.getByText("No answers match this filter.")).toBeVisible();
  await noViolations(page);
});

test("a file with a blank, a 9 and a repeat: left out with the reason, and nothing leaves the page", async ({
  page,
}) => {
  const outgoing: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") outgoing.push(r.url());
  });
  await page.goto("/#/tool/aida");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(csv("survey.csv", [HEADER, ...ROWS].join("\n")));
  await expect(page.getByRole("heading", { name: "Match columns" })).toBeVisible();
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByText(/4 rows read, 3 will be used/)).toBeVisible();
  await page.getByRole("button", { name: "See the dashboard" }).click();
  await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
  await expect(page.getByText("3 of 4 survey answers used")).toBeVisible();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByText("Answer is not a whole number from 1 to 5: 1")).toBeVisible();
  await noViolations(page);
  expect(outgoing).toEqual([]);
});

test("the template and the Google Form question list download", async ({ page }) => {
  await page.goto("/#/tool/aida");
  const first = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download the template" }).click();
  const template = await first;
  expect(template.suggestedFilename()).toBe("afs-aida-template.csv");
  const head = readFileSync((await template.path()) as string, "utf8").split("\r\n")[0] ?? "";
  expect(head.split(",").length).toBeGreaterThanOrEqual(34);
  const second = page.waitForEvent("download");
  await page.getByRole("button", { name: "Get the question list for a Google Form" }).click();
  const list = await second;
  expect(list.suggestedFilename()).toBe("afs-aida-google-form-questions.txt");
  expect(readFileSync((await list.path()) as string, "utf8")).toContain("Google Form");
});

test("Home lists the Sales Funnel Leak Finder as ready", async ({ page }) => {
  await page.goto("/#/");
  await page
    .getByRole("article")
    .filter({ hasText: "Sales Funnel Leak Finder" })
    .getByRole("link", { name: "Start" })
    .click();
  await expect(page).toHaveURL(/#\/tool\/aida$/);
  await expect(page.getByRole("heading", { name: "Data in", exact: true })).toBeVisible();
});
