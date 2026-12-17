import { expect, test } from "@playwright/test";
import { driveBot, playToEnd, seedProfile, seedStorage, waitArena } from "./helpers";
import {
  freshUid,
  launch,
  ONLINE_URL,
  shot as onlineShot,
  openHome,
  playScoredDaily,
  resetServer,
  screen,
  waitWarmed,
} from "./online-helpers";

test.describe("online play is configured but the network is off", () => {
  test.use({ baseURL: ONLINE_URL });

  test.beforeEach(async () => {
    await resetServer();
  });

  test("with the network switched off the daily and a level still play, and the queued score is sent later", async ({
    browser,
  }, info) => {
    const player = await launch(browser, info, { uid: freshUid("offline"), cleared: 6 });
    const { page, context } = player;
    await openHome(player);
    await waitWarmed(page);
    await context.setOffline(true);

    // The scored daily is won with no network at all and the result is kept.
    const score = await playScoredDaily(player);
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByTestId("daily-result")).toContainText(`score of ${score}`);
    // The leaderboard says it is offline instead of failing.
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: /^Daily/ }).click();
    await expect(page.locator('[data-leaderboard-state="offline"]')).toBeVisible();
    await onlineShot(player, "daily-leaderboard-offline");

    // A campaign level is also won offline.
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: /^Play · level/ }).click();
    await page.locator("[data-level='7']").click();
    await page.getByRole("button", { name: "Start" }).click();
    await waitArena(page);
    await driveBot(page, "sweep");
    const end = await playToEnd(page);
    expect(end.status).toBe("won");
    await page.getByRole("button", { name: "Map" }).click();
    await expect(page.locator("[data-level='7']")).toHaveAttribute("data-state", "cleared");

    // Settings show the cloud badge waiting for a connection, with no error screen.
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.locator("[data-sync-badge]")).toHaveAttribute("data-sync-badge", "offline");
    await onlineShot(player, "settings-offline");

    // Back online: the queued daily score reaches the leaderboard after the next start.
    await context.setOffline(false);
    await page.reload();
    await expect(screen(page, "home")).toBeVisible();
    await expect(async () => {
      await page.getByRole("button", { name: /^Daily/ }).click();
      await expect(page.locator('[data-leaderboard-rank="1"][data-me="true"]')).toBeVisible({
        timeout: 2500,
      });
      await expect(page.locator('[data-leaderboard-rank="1"]')).toContainText(String(score));
    }).toPass({ timeout: 60_000, intervals: [1000, 2000] });
    await context.close();
  });

  test("an unreachable backend from the first launch never blocks play", async ({
    browser,
  }, info) => {
    const player = await launch(browser, info, {
      uid: freshUid("blocked"),
      cleared: 6,
      blockApi: true,
    });
    const { page } = player;
    await openHome(player);
    await playScoredDaily(player);
    await page.getByRole("button", { name: "Done" }).click();
    await expect(screen(page, "daily")).toBeVisible();
    await page.reload();
    await expect(screen(page, "home")).toBeVisible();
    await page.getByRole("button", { name: /^Daily/ }).click();
    await expect(page.getByTestId("daily-result")).toBeVisible();
    await player.context.close();
  });
});

test.describe("a build without any online env", () => {
  test("shows no account card or leaderboard, and plays with the network off", async ({
    page,
    context,
  }, info) => {
    await seedStorage(page, seedProfile({ cleared: 6, onboarded: true }));
    await page.goto("/");
    await expect(screen(page, "home")).toBeVisible();
    await waitWarmed(page);
    await context.setOffline(true);
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("button", { name: "Account" })).toHaveCount(0);
    await expect(page.locator("[data-sync-badge]")).toHaveCount(0);
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: /^Daily/ }).click();
    await expect(page.locator("[data-leaderboard]")).toHaveCount(0);
    await page.getByRole("button", { name: /^Play for score/ }).click();
    await waitArena(page);
    await driveBot(page, "sweep");
    const end = await playToEnd(page);
    expect(end.status).toBe("won");
    await expect(page.getByTestId("result")).toBeVisible();
    await onlineShot({ page, info }, "no-env-offline-daily");
  });
});
