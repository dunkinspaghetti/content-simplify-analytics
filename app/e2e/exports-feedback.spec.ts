import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { readWorkbook } from "../src/web/xlsx.ts";

// The host the suite runs against: localhost locally, app.contentsimplify.com in the live smoke job.
const ownHost = new URL(process.env.PLAYWRIGHT_BASE_URL || "http://localhost:4173").hostname;

// Once analytics ids are set the consent banner shows and covers the footer links; decline it first.
async function declineBanner(page: Page) {
  const no = page.getByRole("button", { name: "No thanks" });
  if (await no.count()) await no.click();
}

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

test("the results page downloads CSV, Excel and a PNG of the charts, and offers a prompt", async ({
  page,
}) => {
  const outgoing: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (r.method() !== "GET" || url.hostname !== ownHost) outgoing.push(`${r.method()} ${r.url()}`);
  });
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  // The charts draw on step 4 and the exports live on step 5.
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(2);
  await page.getByRole("button", { name: "See what to do next" }).click();
  await expect(page.getByRole("heading", { name: "What to do next", exact: true })).toBeVisible();

  const csv = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download as a CSV file" }).click();
  expect((await csv).suggestedFilename()).toMatch(/^rfm-results-\d{4}-\d{2}-\d{2}\.csv$/);

  const xlsx = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download as an Excel file" }).click();
  const xlsxDownload = await xlsx;
  expect(xlsxDownload.suggestedFilename()).toMatch(/\.xlsx$/);
  const [sheet] = await readWorkbook(
    new Blob([readFileSync((await xlsxDownload.path()) as string)]),
  );
  expect(sheet?.table[0]?.[0]).toBe("Source row");
  expect(sheet?.table.length).toBeGreaterThan(10);

  // The charts are drawn by a script that loads on first use, so wait until they are on the page.
  await expect(page.locator("figure[data-chart] svg")).toHaveCount(2);
  const png = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save the charts as a picture" }).click();
  const pngDownload = await png;
  expect(pngDownload.suggestedFilename()).toMatch(/-charts\.png$/);
  const bytes = readFileSync((await pngDownload.path()) as string);
  expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  expect(bytes.length).toBeGreaterThan(5000);

  const prompt = page.getByLabel("The question to paste into an AI chat");
  await expect(prompt).toContainText("Rows used");
  await page.getByLabel("What do you want from the AI?").selectOption({ index: 1 });
  await expect(prompt).toContainText("plain words");

  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  // No tracking script, no third party and no post left the page.
  expect(outgoing).toEqual([]);
});

test("the feedback form posts the note only, and says so when the send fails", async ({ page }) => {
  let body = "";
  await page.route("**/feedback.php", async (route) => {
    body = route.request().postData() ?? "";
    await route.fulfill({ status: 503, body: '{"ok":false}' });
  });
  // Results are on screen first, so the check below means something.
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  await declineBanner(page);
  await page.getByRole("link", { name: "Tell us what you think" }).click();
  await expect(page).toHaveURL(/#\/feedback$/);
  await page.getByLabel("Your note").fill("The column step was clear.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("alert")).toContainText("could not be sent");
  expect(body).toContain("The column step was clear.");
  expect(body).not.toMatch(/csv|column name|revenue|champion/i);

  await page.unroute("**/feedback.php");
  await page.route("**/feedback.php", (route) =>
    route.fulfill({ status: 200, body: '{"ok":true}' }),
  );
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("status")).toContainText("Your note was sent");
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test("without analytics ids set, no banner shows and nothing third party loads", async ({
  page,
}) => {
  // The live site has its analytics ids, so a banner is expected there; this checks the id-free build.
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), "the live site has analytics ids set");
  const hosts = new Set<string>();
  page.on("request", (r) => hosts.add(new URL(r.url()).hostname));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Accept" })).toHaveCount(0);
  expect([...hosts]).toEqual([ownHost]);
});
