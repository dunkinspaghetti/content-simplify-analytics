import { expect, test } from "@playwright/test";

// Quick check that works on any host, local preview or the live site.
test("home loads, one tool runs on its example data, no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "What do you want to find out?" })).toBeVisible();
  await page.goto("/#/tool/rfm");
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
