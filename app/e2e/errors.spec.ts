import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

const file = (name: string, body: string | Buffer) => ({
  name,
  mimeType: "text/plain",
  buffer: Buffer.from(body),
});

async function choose(page: Page, tool: string, f: ReturnType<typeof file>) {
  await page.goto(`/#/tool/${tool}`);
  await page.locator('input[type="file"]').first().setInputFiles(f);
}

const RFM_HEAD = "Customer ID,Last Purchase Date,Total Purchases,Total Revenue";

test.describe("a file that cannot be read stays on the start screen with a way forward", () => {
  const cases: [string, ReturnType<typeof file>, RegExp][] = [
    ["empty file", file("a.csv", ""), /The file is empty/],
    ["header row only", file("a.csv", `${RFM_HEAD}\n`), /column names but no rows of data/],
    ["wrong file type", file("a.pdf", "%PDF-1.4 binary"), /file type cannot be read/],
    ["old .xls file", file("a.xls", "x"), /Old \.xls files/],
    ["unreadable workbook", file("a.xlsx", "not a zip"), /could not be read as an Excel workbook/],
  ];
  for (const [name, f, message] of cases) {
    test(name, async ({ page }) => {
      await choose(page, "rfm", f);
      const alert = page.getByRole("alert");
      await expect(alert).toContainText("We could not finish that");
      await expect(alert).toContainText(message);
      await expect(page.getByRole("heading", { name: "Data in", exact: true })).toBeVisible();
      await noViolations(page);
      await alert.getByRole("button", { name: "Go back and try again" }).click();
      await expect(alert).toHaveCount(0);
    });
  }
});

test("a file with none of the needed columns cannot be run and says which columns are needed", async ({
  page,
}) => {
  await choose(page, "rfm", file("a.csv", "foo,bar\n1,2\n3,4\n"));
  await expect(page.getByRole("alert")).toContainText("Pick which columns in your file hold");
  await expect(page.getByRole("button", { name: "Check the data" })).toBeDisabled();
  await noViolations(page);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "Data in", exact: true })).toBeVisible();
});

test("a file where every row is flagged cannot be run, and says why", async ({ page }) => {
  await choose(
    page,
    "rfm",
    file("a.csv", `${RFM_HEAD}\nC1,notadate,abc,xyz\nC2,notadate,abc,xyz\n`),
  );
  await page.getByRole("button", { name: "Check the data" }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("None of the 2 rows in your file could be used.");
  await expect(alert).toContainText("The first problem is in row 1");
  await expect(page.getByRole("button", { name: "See the dashboard" })).toBeDisabled();
  await noViolations(page);
});

test("a file over the row limit says the limit and cannot be run", async ({ page }) => {
  const rows = Array.from({ length: 5001 }, (_, i) => `C${i},2026-09-01,3,300`).join("\n");
  await choose(page, "rfm", file("big.csv", `${RFM_HEAD}\n${rows}`));
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByRole("alert")).toContainText("The limit is 5000 rows per run.");
  await expect(page.getByRole("button", { name: "See the dashboard" })).toBeDisabled();
});

test("every tool stops on an all-flagged file", async ({ page }) => {
  const bad: [string, string][] = [
    [
      "race",
      "Period,Channel,Reach / Impressions,Interactions / Clicks,Macro-Conversions (Sales)\nbad,Email,x,x,x\n",
    ],
    [
      "clv-nps",
      "Avg Order Value (AOV),Purchase Frequency /yr,Customer Lifespan (yrs),Gross Margin %\nabc,abc,abc,abc\n",
    ],
    [
      "aarrr-rarra",
      "Cohort Period,New Visitors / Installs,Activated Users,Retained Users,Paying Users,Revenue\nnotadate,x,x,x,x,x\n",
    ],
  ];
  for (const [tool, body] of bad) {
    await choose(page, tool, file("a.csv", body));
    await page.getByRole("button", { name: "Check the data" }).click();
    await expect(page.getByRole("alert")).toContainText(
      "None of the 1 row in your file could be used.",
    );
    // The customer file of the loyalty tool goes on to the survey step instead.
    await expect(
      page.getByRole("button", { name: /See the dashboard|Add survey answers/ }),
    ).toBeDisabled();
  }
});

test("a crash while a page draws shows a plain message and Start again recovers", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function (...args) {
      if ((window as unknown as { __crash?: boolean }).__crash) throw new Error("test crash");
      return original.apply(this, args as never);
    };
  });
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { __crash?: boolean }).__crash = true;
  });
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await expect(
    page.getByRole("heading", { name: "Something went wrong on this page" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Your file was not sent anywhere");
  await expect(
    page.getByRole("heading", { name: "Something went wrong on this page" }),
  ).toBeFocused();
  await page.evaluate(() => {
    (window as unknown as { __crash?: boolean }).__crash = false;
  });
  await noViolations(page);
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.getByRole("heading", { name: "What do you want to find out?" })).toBeVisible();
  // The crashed result was forgotten, so the tool opens on its start screen.
  await page.goto("/#/tool/rfm");
  await expect(page.getByRole("heading", { name: "Data in", exact: true })).toBeVisible();
});

test("a chart that has no rows says so instead of drawing a blank frame", async ({ page }) => {
  // The RFM group filter has no customers in some groups: the table says so.
  await choose(page, "rfm", file("a.csv", `${RFM_HEAD}\nC1,2026-09-01,3,300\n`));
  await page.getByRole("button", { name: "Check the data" }).click();
  await page.getByRole("button", { name: "See the dashboard" }).click();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Analyst" }).click();
  await page.getByLabel("Group", { exact: true }).selectOption("champion");
  await expect(page.getByText("No customers in this group.")).toBeVisible();
  await noViolations(page);
});
