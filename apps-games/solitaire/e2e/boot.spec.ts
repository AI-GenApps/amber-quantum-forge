import { expect, test } from "@playwright/test";
import { seedProfile } from "./helpers";

test("a first run opens the introduction, a returning player opens home with the brand", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-screen=onboarding]")).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByTestId("brand")).toHaveText("Hearthfold");
  await page.reload();
  await expect(page.getByTestId("brand")).toBeVisible();
});

test("a returning player lands on home", async ({ page }) => {
  await seedProfile(page);
  await page.goto("/");
  await expect(page.getByTestId("brand")).toHaveText("Hearthfold");
});
