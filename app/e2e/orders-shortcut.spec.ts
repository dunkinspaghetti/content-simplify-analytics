import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

// Two good customers and three orders that cannot be used.
const ORDERS = [
  "Customer ID,Order Date,Order Amount,Order ID",
  "A1,2026-09-01,1500,O1",
  "A1,2026-10-01,2500,O2",
  "A2,2026-08-15,900,O3",
  ",2026-10-02,300,O4",
  "A3,not a date,300,O5",
  "A4,2026-10-03,abc,O6",
].join("\n");
const file = { name: "orders.csv", mimeType: "text/csv", buffer: Buffer.from(ORDERS) };

test("RFM from example orders: match, report date, dashboard", async ({ page }) => {
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Use the orders shortcut" }).click();
  await expect(page.getByRole("button", { name: "Try example orders" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Order Date", exact: true })).toBeVisible();
  await noViolations(page);
  await page.getByRole("button", { name: "Try example orders" }).click();
  await expect(page.getByRole("heading", { name: "Match columns" })).toBeVisible();
  await noViolations(page);
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByRole("heading", { name: "Data check" })).toBeVisible();
  await expect(page.getByText(/orders read and added up into/)).toBeVisible();
  await expect(page.getByLabel("Score customers as of")).toBeVisible();
  await expect(page.getByText("Days since the last order are counted to this date.")).toBeVisible();
  await noViolations(page);
  await page.getByRole("button", { name: "See the dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  await expect(page.getByText("You are looking at example data")).toBeVisible();
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(2);
});

test("RFM from a file of orders: dropped orders show on the data check and with the results", async ({
  page,
}) => {
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Use the orders shortcut" }).click();
  await page.locator('input[type="file"]').first().setInputFiles(file);
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByText("3 orders were left out.")).toBeVisible();
  await expect(page.getByText("Order row 4: Customer ID is blank, order left out.")).toBeVisible();
  // Changing the report date works the figures again.
  await page.getByLabel("Score customers as of").fill("2026-12-01");
  await expect(page.getByText("3 orders were left out.")).toBeVisible();
  await page.getByRole("button", { name: "See the dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  await expect(page.getByText("Order row 4: Customer ID is blank")).toBeVisible();
});

test("RFM from a customer file still shows the report date", async ({ page }) => {
  await page.goto("/#/tool/rfm");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "c.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "Customer ID,Last Purchase Date,Total Purchases,Total Revenue\nA1,2026-09-01,3,3000\nA2,2026-05-01,1,500",
      ),
    });
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByLabel("Score customers as of")).toBeVisible();
});

test("CLV-NPS from example orders: margin, lifespan, survey skipped, dashboard", async ({
  page,
}) => {
  await page.goto("/#/tool/clv-nps");
  await page.getByRole("button", { name: "Use the orders shortcut" }).click();
  await page.getByRole("button", { name: "Try example orders" }).click();
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByRole("heading", { name: "Data check" })).toBeVisible();
  const next = page.getByRole("button", { name: "Add survey answers" });
  // The margin is required.
  await expect(next).toBeDisabled();
  await page.getByLabel("Gross margin (percent)").fill("140");
  await expect(next).toBeDisabled();
  await page.getByLabel("Gross margin (percent)").fill("40");
  await expect(next).toBeEnabled();
  await expect(page.getByText(/Customer lifespan: .* years/)).toBeVisible();
  await noViolations(page);
  await page.getByLabel("Years a customer stays (optional)").fill("4");
  await expect(page.getByText("Customer lifespan: 4 years, the number you typed.")).toBeVisible();
  await next.click();
  await page.getByRole("button", { name: "Skip and see the dashboard" }).click();
  await expect(
    page.getByRole("heading", { name: "Your customers' value and loyalty", exact: true }),
  ).toBeVisible();
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(1);
});
