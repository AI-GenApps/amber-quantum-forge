import { expect, test } from "@playwright/test";
import {
  clearLevels,
  freshUid,
  gameReady,
  launch,
  openHome,
  openLevel,
  playDaily,
  resetServer,
  resultSheet,
  screen,
  shot,
} from "./helpers";

test.beforeEach(async () => {
  await resetServer();
});

test("with the network switched off a level and the daily board still play", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("offline") });
  const { page, context } = player;
  await openHome(player);
  await context.setOffline(true);

  // A level is won with no network at all.
  await openLevel(page, 1);
  await clearLevels(player, 1, 1);
  await expect(resultSheet(page)).toContainText("3 moves".replace("3", "9"));
  await resultSheet(page).getByRole("button", { name: "Home" }).click();
  await expect(page.getByRole("button", { name: /^Campaign/ })).toContainText("3 of 120 stars");

  // The daily board plays to its end offline; the leaderboard says so instead of failing.
  await page.getByRole("button", { name: /^Daily Trail/ }).click();
  await page.getByRole("button", { name: "Play today's board" }).click();
  await gameReady(page);
  const { score } = await playDaily(player);
  await resultSheet(page).getByRole("button", { name: "Home" }).click();
  await page.getByRole("button", { name: /^Daily Trail/ }).click();
  await expect(page.getByTestId("daily-score")).toHaveText(`Today: ${score} points`);
  await expect(page.locator('[data-leaderboard-state="offline"]')).toBeVisible();
  await expect(page.locator('[data-leaderboard-state="offline"]')).toContainText("You are offline");
  await shot(player, "daily-leaderboard-offline", { fullPage: true });

  // Settings show the cloud badge waiting for a connection, with no error screen.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator("[data-sync-badge]")).toHaveAttribute("data-sync-badge", "offline");
  await shot(player, "settings-offline", { fullPage: true });

  // Back online: the queued daily score reaches the leaderboard after the next start.
  await context.setOffline(false);
  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: /^Daily Trail/ }).click();
    await expect(page.locator('[data-leaderboard-rank="1"][data-me="true"]')).toBeVisible({
      timeout: 2500,
    });
    await expect(page.locator('[data-leaderboard-rank="1"]')).toContainText(String(score));
  }).toPass({ timeout: 40_000, intervals: [1000, 2000] });
  await context.close();
});

test("an unreachable backend from the first launch never blocks play", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("blocked"), blockApi: true });
  const { page } = player;
  await openHome(player);
  await expect(page.getByRole("button", { name: /^Campaign/ })).toBeVisible();
  await openLevel(page, 1);
  await clearLevels(player, 1, 1);
  await resultSheet(page).getByRole("button", { name: "Level map" }).click();
  await expect(page.locator('[data-level="2"]')).not.toHaveAttribute("aria-disabled", "true");
  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Campaign/ })).toContainText("3 of 120 stars");
  await player.context.close();
});
