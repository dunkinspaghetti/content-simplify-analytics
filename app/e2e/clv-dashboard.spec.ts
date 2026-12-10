import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

const TITLE = "Your customers' value and loyalty";

async function openExample(page: Page) {
  await page.goto("/#/tool/clv-nps");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
}

const CUSTOMERS = [
  "Customer ID,Avg order,Orders a year,Years as customer,Profit margin,Cost to acquire",
  "A1,4000,6,5,45,3000",
  "A2,1500,3,3,35,2000",
  "A3,500,1,1,25,900",
].join("\n");
const SURVEY = ["Customer ID,Rating,Comments", "A1,10,Great", "A2,8,Fine", "A3,3,Slow"].join("\n");
const csv = (name: string, body: string) => ({
  name,
  mimeType: "text/csv",
  buffer: Buffer.from(body),
});

test("Owner view: four headline numbers, two ECharts, the money at risk and action cards", async ({
  page,
}) => {
  await openExample(page);
  await expect(
    page.getByRole("heading", { name: "Average customer value", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Return on winning customers", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Months to win the money back", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Would they recommend you?", exact: true }),
  ).toBeVisible();
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(2);
  await expect(
    page.getByRole("heading", { name: "Lifetime profit at risk", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "What to do first" })).toBeVisible();
  expect(await page.locator("article").count()).toBeGreaterThan(0);
  await expect(page.getByText(/^(Good|Watch|Act)$/).first()).toBeVisible();
  // The tables and the guess box are Analyst only.
  await expect(page.getByRole("heading", { name: "Group by group" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Customer by customer/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Who to look after, and when" })).toHaveCount(0);
  await noViolations(page);
  // The action plan is on step 5.
  await page.getByRole("button", { name: "See what to do next" }).click();
  await expect(page.getByRole("heading", { name: "Who to look after, and when" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Action plan table" })).toBeVisible();
});

test("Analyst view: group tables, group filter, survey comments and axe", async ({ page }) => {
  await openExample(page);
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByRole("heading", { name: "Group by group" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Customers by group and answer" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Survey answers/ })).toBeVisible();
  const heading = page.getByRole("heading", { name: /Customer by customer \((\d+)\)/ });
  const count = async () => Number(/\((\d+)\)/.exec((await heading.textContent()) ?? "")?.[1]);
  expect(await count()).toBe(60);
  await page.getByLabel("Group", { exact: true }).selectOption("low");
  const low = await count();
  expect(low).toBeGreaterThan(0);
  expect(low).toBeLessThan(60);
  await noViolations(page);
});

test("Analyst view: the win back guess is checked, applied, kept across views and reset", async ({
  page,
}) => {
  await openExample(page);
  const switcher = page.getByRole("group", { name: "View" });
  await switcher.getByRole("button", { name: "Analyst" }).click();
  const box = page.getByLabel("Share you could win back, in 100");
  await box.fill("150");
  await expect(
    page.getByText("Type a number from 0 to 100, or leave the box empty."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply my guess" })).toBeDisabled();
  await box.fill("25");
  await page.getByRole("button", { name: "Apply my guess" }).click();
  await expect(page.getByText("Using your guess")).toBeVisible();
  await switcher.getByRole("button", { name: "Owner" }).click();
  await expect(page.getByText("If 25 in 100 of it is won back.")).toBeVisible();
  await switcher.getByRole("button", { name: "Analyst" }).click();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByText("Using your guess")).toHaveCount(0);
  await switcher.getByRole("button", { name: "Owner" }).click();
  await expect(page.getByText("If 60 in 100 of it is won back.")).toBeVisible();
});

test("two files: customers, then survey, then results; nothing leaves the page", async ({
  page,
}) => {
  const outgoing: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") outgoing.push(r.url());
  });
  await page.goto("/#/tool/clv-nps");
  await page.locator('input[type="file"]').first().setInputFiles(csv("customers.csv", CUSTOMERS));
  await expect(page.getByRole("heading", { name: "Match columns" })).toBeVisible();
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByText(/3 rows read, 3 will be used/)).toBeVisible();
  await page.getByRole("button", { name: "Add survey answers" }).click();

  await expect(page.getByRole("heading", { name: "Add your survey answers" })).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles(csv("survey.csv", SURVEY));
  await expect(page.getByRole("heading", { name: "Match columns" })).toBeVisible();
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByText(/3 rows read, 3 will be used/)).toBeVisible();
  await page.getByRole("button", { name: "See the dashboard" }).click();

  await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
  await expect(page.getByText("3 of 3 customers used and 3 survey answers")).toBeVisible();
  await noViolations(page);
  expect(outgoing).toEqual([]);
});

test("the survey step can be skipped, and the results say there is no survey", async ({ page }) => {
  await page.goto("/#/tool/clv-nps");
  await page.locator('input[type="file"]').first().setInputFiles(csv("customers.csv", CUSTOMERS));
  await page.getByRole("button", { name: "Check the data" }).click();
  await page.getByRole("button", { name: "Add survey answers" }).click();
  await page.getByRole("button", { name: "Skip and see the dashboard" }).click();
  await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
  await expect(page.getByText("No survey", { exact: true })).toBeVisible();
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(1);
  await noViolations(page);
});

test("a bad survey file says what is missing and keeps the customers", async ({ page }) => {
  await page.goto("/#/tool/clv-nps");
  await page.locator('input[type="file"]').first().setInputFiles(csv("customers.csv", CUSTOMERS));
  await page.getByRole("button", { name: "Check the data" }).click();
  await page.getByRole("button", { name: "Add survey answers" }).click();
  await page.locator('input[type="file"]').first().setInputFiles(csv("bad.csv", "Name\nAnn"));
  await expect(page.getByRole("heading", { name: "Match columns" })).toBeVisible();
  await expect(page.getByText(/Pick which column in your file holds NPS Score/)).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "Add your survey answers" })).toBeVisible();
});

test("the template downloads for both files", async ({ page }) => {
  await page.goto("/#/tool/clv-nps");
  const first = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download the template" }).click();
  expect((await first).suggestedFilename()).toBe("afs-clv-nps-template.csv");
  const second = page.waitForEvent("download");
  await page.getByRole("button", { name: "Get the survey template file" }).click();
  expect((await second).suggestedFilename()).toBe("afs-clv-survey-template.csv");
});
