import { expect, test } from "@playwright/test";

test("the boot screen shows the game name", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Element Forge");
});
