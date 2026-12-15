import { expect, test } from "@playwright/test";
import { driveBot, playToEnd, seedProfile, seedStorage, shot, waitArena } from "./helpers";

test("builds a base building and recruits a champion with coins", async ({ page }, info) => {
  await seedStorage(page, seedProfile({ cleared: 10, onboarded: true, progress: { coins: 900 } }));
  await page.goto("/");
  await page.getByRole("button", { name: "Lantern Isle" }).click();
  await expect(page.locator("[data-screen='base']")).toBeVisible();
  const forge = page.getByTestId("building-forge");
  await expect(forge).toHaveAttribute("data-level", "0");
  await page
    .getByRole("button", { name: /^Build · 80 coins/ })
    .first()
    .click();
  await expect(forge).toHaveAttribute("data-level", "1");
  await expect(page.getByTestId("coins")).toContainText("820");
  await shot(page, info, "base");
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Champions" }).click();
  await page.getByRole("button", { name: "Recruit · free" }).click();
  await expect(page.getByRole("button", { name: "Equipped" })).toBeVisible();
  await shot(page, info, "champions");
  await page.reload();
  await page.getByRole("button", { name: "Lantern Isle" }).click();
  await expect(page.getByTestId("building-forge")).toHaveAttribute("data-level", "1");
});

test("daily challenge is locked until level 5 is cleared", async ({ page }) => {
  await seedStorage(page, seedProfile({ cleared: 2, onboarded: true }));
  await page.goto("/");
  await page.getByRole("button", { name: /Daily/ }).click();
  await expect(page.getByTestId("daily-locked")).toBeVisible();
  await expect(page.getByRole("button", { name: /Play for score/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Practice/ })).toBeDisabled();
});

test("daily practice is unlimited and pays nothing", async ({ page }, info) => {
  await seedStorage(page, seedProfile({ cleared: 6, onboarded: true, progress: { coins: 50 } }));
  await page.goto("/");
  await page.getByRole("button", { name: /Daily/ }).click();
  await shot(page, info, "daily");
  for (let round = 0; round < 2; round += 1) {
    await page.getByRole("button", { name: /Practice/ }).click();
    await waitArena(page);
    await driveBot(page, "sweep");
    const end = await playToEnd(page);
    expect(["won", "lost"]).toContain(end.status);
    await expect(page.getByTestId("result")).toBeVisible();
    if (round === 0) await shot(page, info, "daily-practice-result");
    await expect(page.getByTestId("rewards")).toHaveCount(0);
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.locator("[data-screen='daily']")).toBeVisible();
  }
  await expect(page.getByTestId("coins")).toContainText("50");
  // Practice never uses the scored try.
  await expect(page.getByRole("button", { name: /Play for score/ })).toBeEnabled();
});

test("settings persist: reduced motion, high contrast, left-handed HUD", async ({ page }) => {
  await seedStorage(page, seedProfile({ cleared: 1, onboarded: true }));
  await page.goto("/");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("switch", { name: "Reduced motion" }).click();
  await page.getByRole("switch", { name: "High contrast" }).click();
  await page.getByRole("switch", { name: "Left-handed HUD" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "true");
  await expect(page.locator("html")).toHaveAttribute("data-reduced", "true");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "true");
  await expect(page.locator("html")).toHaveAttribute("data-lefty", "true");
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("switch", { name: "Reduced motion" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});
