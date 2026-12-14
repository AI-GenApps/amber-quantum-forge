import { join } from "node:path";
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("the app boots to an empty home", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("brand")).toHaveText("Duo Arcade (working title)");
  await expect(page.getByRole("tab")).toHaveCount(7);
  await expect(page.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("catalog-empty")).toBeVisible();
  // Evidence runs set E2E_SHOT_DIR to a committed folder; normal runs write nothing.
  const dir = process.env.E2E_SHOT_DIR;
  if (dir) await page.screenshot({ path: join(dir, "empty-home.png") });
});
