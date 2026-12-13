import { expect, test } from "@playwright/test";

test("the boot screen shows the brand name", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Hearthfold");
});
