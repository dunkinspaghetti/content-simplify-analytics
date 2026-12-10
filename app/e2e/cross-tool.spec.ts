import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// Each tool: its name on Home, the dashboard title, and a heading only the Analyst view has.
const TOOLS = [
  { name: "Customer Retention Engine", title: "Your customers", analyst: /Customer by customer/ },
  { name: "Click-to-Cash Leak Detector", title: "Your marketing", analyst: /Row by row/ },
  {
    name: "Loyalty and Growth Dashboard",
    title: /value and loyalty/,
    analyst: /Customer by customer/,
  },
  {
    name: "Sales Funnel Leak Finder",
    title: "Where your sales funnel leaks",
    analyst: /Answer by answer/,
  },
  { name: "Growth Engine", title: "Which stage of growth holds you back", analyst: /Row by row/ },
] as const;

const view = (page: Page, name: "Owner" | "Analyst") =>
  page.getByRole("group", { name: "View" }).getByRole("button", { name });

test("all five tools in one visit, the health page lists them, a row reopens its dashboard, a reload clears it", async ({
  page,
}) => {
  await page.goto("/");
  for (const [i, tool] of TOOLS.entries()) {
    await page.getByRole("link", { name: "Content Simplify" }).click();
    await page
      .locator("article", { hasText: tool.name })
      .getByRole("link", { name: "Start" })
      .click();
    await page.getByRole("button", { name: "Try the example data" }).click();
    await expect(
      page.getByRole("heading", { name: tool.title, exact: typeof tool.title === "string" }),
    ).toBeVisible();
    await expect(page.locator("figure[data-chart] svg").first()).toBeVisible();
    // Owner and Analyst once on the way, then back.
    if (i === 2) {
      await view(page, "Analyst").click();
      await expect(page.getByRole("heading", { name: tool.analyst })).toBeVisible();
      await view(page, "Owner").click();
      await expect(page.getByRole("heading", { name: tool.analyst })).toHaveCount(0);
    }
  }

  await page
    .getByRole("navigation", { name: "Pages" })
    .getByRole("link", { name: "Business health" })
    .click();
  await expect(page.getByText(/^5 of 5 tools run in this visit\./)).toBeVisible();
  for (const tool of TOOLS) {
    const row = page.locator("li", { hasText: tool.name });
    await expect(row.getByText(/^(Good|Watch|Act)$/)).toBeVisible();
    await expect(row.getByText(/^Look first: /)).toBeVisible();
  }
  await expect(page.getByText("Not run in this visit")).toHaveCount(0);
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

  // Reopen one tool from the health page: its dashboard is back, not the start screen.
  const aida = TOOLS[3];
  await page
    .locator("li", { hasText: aida.name })
    .getByRole("link", { name: "Open the dashboard" })
    .click();
  await expect(page.getByRole("heading", { name: aida.title })).toBeVisible();
  await expect(page.locator("figure[data-chart] svg").first()).toBeVisible();

  // Nothing is stored: a reload empties the health page and the tool opens on its start screen.
  await page.goto("/#/health");
  await page.reload();
  await expect(page.getByText("You have not run a tool in this visit")).toBeVisible();
  await page.goto("/#/tool/aida");
  await expect(page.getByRole("heading", { name: "Data in", exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]),
  ).toEqual([0, 0, ""]);
});
