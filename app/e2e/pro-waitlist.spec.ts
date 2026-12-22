import { expect, test } from "@playwright/test";

test("the results screen shows the Pro waitlist card, which links to Substack in a new tab", async ({
  page,
}) => {
  await page.goto("/#/tool/rfm");
  const no = page.getByRole("button", { name: "No thanks" });
  if (await no.count()) await no.click();
  await page.getByRole("button", { name: "Try the example data" }).click();
  await expect(page.getByRole("heading", { name: "Your customers", exact: true })).toBeVisible();
  const card = page.locator("[data-pro-waitlist]");
  await expect(card).toBeVisible();
  await expect(card.getByText("AFS Pro is coming")).toBeVisible();
  const join = card.getByRole("link", { name: "Join the waitlist" });
  await expect(join).toHaveAttribute("href", /^https:\/\/[a-z0-9-]+\.substack\.com\/subscribe$/);
  await expect(join).toHaveAttribute("target", "_blank");
  await expect(join).toHaveAttribute("rel", "noopener noreferrer");
  // The card stays out of a printed report.
  await page.emulateMedia({ media: "print" });
  await expect(card).toBeHidden();
});
