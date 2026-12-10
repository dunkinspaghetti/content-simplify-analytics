import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

test("home loads with the problem picker and has no WCAG A or AA violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "What do you want to find out?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Customer Retention Engine" })).toBeVisible();
  await expect(page.getByText("Coming soon")).toHaveCount(0);
  await expectNoViolations(page);
});

test("the header holds the money label, USD by default", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Currency")).toHaveValue("USD");
  // The view switch only shows once there are results.
  await expect(page.getByRole("group", { name: "View" })).toHaveCount(0);
});

test("the privacy page opens from the footer and has no violations", async ({ page }) => {
  await page.goto("/");
  const no = page.getByRole("button", { name: "No thanks" });
  if (await no.count()) await no.click();
  await page.getByRole("link", { name: "How your data is handled", exact: true }).click();
  await expect(page).toHaveURL(/#\/privacy$/);
  await expect(page.getByRole("heading", { name: "How your data is handled" })).toBeVisible();
  await expectNoViolations(page);
});

test("the desktop notice shows on a phone and not on a computer", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Best on a computer")).toBeHidden();
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.getByText("Best on a computer")).toBeVisible();
});

test("a tool page shows its own start choice and has no violations", async ({ page }) => {
  await page.goto("/");
  await page
    .locator("article", { hasText: "Customer Retention Engine" })
    .getByRole("link", { name: "Start" })
    .click();
  await expect(page).toHaveURL(/#\/tool\/rfm$/);
  await expect(page.getByRole("heading", { name: "Data in", exact: true })).toBeVisible();
  await expect(page.getByText("Bring a customer list.")).toBeVisible();
  await expect(page.getByText("Bring your marketing results")).toHaveCount(0);
  await expectNoViolations(page);
});

test("a tool that does not exist says so", async ({ page }) => {
  await page.goto("/#/tool/nothing");
  await expect(page.getByRole("heading", { name: "We could not find that tool" })).toBeVisible();
});

test("example results use the header currency and the Owner and Analyst switch", async ({
  page,
}) => {
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  await expect(page.getByText(/USD [\d,]+/).first()).toBeVisible();

  const view = page.getByRole("group", { name: "View" });
  await expect(view.getByRole("button", { name: "Owner" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: /Customer by customer/ })).toHaveCount(0);
  await view.getByRole("button", { name: "Analyst" }).click();
  await expect(page.getByRole("heading", { name: /Customer by customer/ })).toBeVisible();

  await page.getByLabel("Currency").selectOption("EUR");
  await expect(page.getByText(/EUR [\d,]+/).first()).toBeVisible();
  await expectNoViolations(page);
});

test("a messy file shows the data check, runs in the browser and sends no rows anywhere", async ({
  page,
}) => {
  const outgoing: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") outgoing.push(r.url());
  });
  await page.goto("/#/tool/rfm");
  await page.locator('input[type="file"]').first().setInputFiles("tests/fixtures/messy-rfm.csv");
  await expect(page.getByRole("heading", { name: "Match columns" })).toBeVisible();
  await page.getByRole("button", { name: "Check the data" }).click();
  await expect(page.getByText(/\d+ rows read/)).toBeVisible();
  await expect(page.getByText(/Total Revenue is not a number/)).toBeVisible();
  await expectNoViolations(page);
  await page.getByRole("button", { name: "See the dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  expect(outgoing).toEqual([]);
});
