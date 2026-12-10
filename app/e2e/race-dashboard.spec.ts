import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

async function openExample(page: Page) {
  await page.goto("/#/tool/race");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: "Your marketing", exact: true })).toBeVisible();
}

test("Owner view: headline numbers, two ECharts, five measures and action cards", async ({
  page,
}) => {
  await openExample(page);
  await expect(page.getByRole("heading", { name: "Overall marketing score" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sales money", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your five measures" })).toBeVisible();
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "What to do first" })).toBeVisible();
  expect(await page.locator("article").count()).toBeGreaterThan(0);
  await expect(page.getByText(/^(Good|Watch|Act)$/).first()).toBeVisible();
  // The row table and the channel table are Analyst only.
  await expect(page.getByRole("heading", { name: /Row by row/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Channel by channel" })).toHaveCount(0);
  await noViolations(page);
});

test("Analyst view: channel table, channel filter, row table, targets and axe", async ({
  page,
}) => {
  await openExample(page);
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByRole("heading", { name: "Channel by channel" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Against your targets" })).toBeVisible();
  const heading = page.getByRole("heading", { name: /Row by row \((\d+)\)/ });
  await expect(heading).toBeVisible();
  const all = Number(/\((\d+)\)/.exec((await heading.textContent()) ?? "")?.[1]);

  const select = page.getByLabel("Channel", { exact: true });
  const options = await select.locator("option").allTextContents();
  await select.selectOption({ index: 1 });
  const one = Number(
    /\((\d+)\)/.exec(
      (await page.getByRole("heading", { name: /Row by row/ }).textContent()) ?? "",
    )?.[1],
  );
  expect(options.length).toBeGreaterThan(2);
  expect(one).toBeGreaterThan(0);
  expect(one).toBeLessThan(all);
  await noViolations(page);
});

test("Analyst view: targets are checked in plain words, apply to the table, survive a view switch and clear", async ({
  page,
}) => {
  await openExample(page);
  const switcher = page.getByRole("group", { name: "View" });
  await switcher.getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByText("No targets were set for this run.")).toBeVisible();

  const revenue = page.getByLabel(/^Sales money target/);
  await revenue.fill("0");
  await expect(page.getByText("Sales money: the target must be more than 0.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply targets" })).toBeDisabled();

  await revenue.fill("1000000000");
  await page.getByLabel(/^People who responded target/).fill("1");
  await page.getByLabel(/^Interested people who bought target/).fill("25");
  await page.getByRole("button", { name: "Apply targets" }).click();
  await expect(page.getByText("Using your targets")).toBeVisible();
  await expect(page.getByText("No targets were set for this run.")).toHaveCount(0);
  const table = page.getByRole("table").filter({ hasText: "Target" }).filter({ hasText: "Status" });
  await expect(table.getByRole("row", { name: /Sales money/ })).toBeVisible();
  await expect(table.getByRole("row", { name: /People who responded/ })).toBeVisible();
  await expect(table.getByRole("row", { name: /Interested people who bought/ })).toContainText(
    "25.00%",
  );

  await switcher.getByRole("button", { name: "Owner" }).click();
  await expect(page.getByText("Using your targets")).toBeVisible();
  await switcher.getByRole("button", { name: "Analyst" }).click();
  await expect(revenue).toHaveValue("1000000000");
  await noViolations(page);

  await page.getByRole("button", { name: "Clear targets" }).click();
  await expect(page.getByText("Using your targets")).toHaveCount(0);
  await expect(revenue).toHaveValue("");
  await expect(page.getByText("No targets were set for this run.")).toBeVisible();
});

test("the charts save as a picture and the file has a CSV button", async ({ page }) => {
  await openExample(page);
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(2);
  await page.getByRole("button", { name: "See what to do next" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save the charts as a picture" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  await expect(page.getByRole("button", { name: "Download as a CSV file" })).toBeVisible();
});

test("Analyst view in print: says how many rows are listed and which channel is chosen", async ({
  page,
}) => {
  // 30 rows, more than the 25 the table lists at first.
  const lines = ["Period,Channel,Reach,Interactions,Macro-Conv"];
  for (let i = 0; i < 30; i++) {
    const month = String((i % 12) + 1).padStart(2, "0");
    lines.push(`2026-${month}-01,${i % 2 ? "Email" : "Facebook"},1000,100,5`);
  }
  await page.goto("/#/tool/race");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "thirty.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(lines.join("\n")),
    });
  await page.getByRole("button", { name: "Check the data" }).click();
  await page.getByRole("button", { name: "See the dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Your marketing", exact: true })).toBeVisible();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByRole("heading", { name: "Row by row (30)" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("Showing 25 of 30 rows.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Show all/ })).toBeHidden();

  await page.emulateMedia({ media: "screen" });
  await page.getByLabel("Channel", { exact: true }).selectOption("Email");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("Channel: Email")).toBeVisible();
});

test("Step 5: the plan by channel table sits on the next step", async ({ page }) => {
  await openExample(page);
  await page.getByRole("button", { name: "See what to do next" }).click();
  await expect(page.getByRole("heading", { name: "Plan by channel" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Channel plan table" })).toBeVisible();
  await noViolations(page);
});
