import { expect, test } from "@playwright/test";
import {
  freshUid,
  launch,
  ONLINE_URL,
  openHome,
  type Player,
  playScoredDaily,
  resetServer,
  screen,
  shot,
} from "./online-helpers";

test.use({ baseURL: ONLINE_URL });

test.beforeEach(async () => {
  await resetServer();
});

const settings = async ({ page }: Player): Promise<void> => {
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(screen(page, "settings")).toBeVisible();
};

const waitForSynced = async ({ page }: Player): Promise<void> => {
  await expect(page.locator("[data-sync-badge]")).toHaveAttribute("data-sync-badge", "synced", {
    timeout: 20_000,
  });
};

test("fake sign-in: the scored daily reaches the leaderboard with its rank, and the save syncs to a second device", async ({
  browser,
}, info) => {
  const uid = freshUid("cloud");
  const device1 = await launch(browser, info, { uid, cleared: 6 });
  await openHome(device1);
  const { page } = device1;

  // The scored daily is won offline-first, submitted with the core-encoded input log and ranked.
  const score = await playScoredDaily(device1);
  await shot(device1, "daily-result");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(screen(page, "daily")).toBeVisible();
  const mine = page.locator('[data-leaderboard-rank="1"][data-me="true"]');
  await expect(mine).toBeVisible({ timeout: 20_000 });
  await expect(mine).toContainText(String(score));
  await shot(device1, "daily-leaderboard");

  // The cloud badge says the save reached the server.
  await page.getByRole("button", { name: "Back" }).click();
  await settings(device1);
  await waitForSynced(device1);
  await shot(device1, "settings-synced");
  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.locator("[data-account-kind]")).toBeVisible();
  await shot(device1, "account-sheet");

  // A second device: same player, empty storage. Its first launch pulls the cloud save down.
  const device2 = await launch(browser, info, { uid });
  await openHome(device2);
  await expect(device2.page.getByRole("button", { name: /^Play · level 7/ })).toBeVisible({
    timeout: 20_000,
  });
  await shot(device2, "home-after-cloud-restore");
  await device1.context.close();
  await device2.context.close();
});

test("delete account with 'also erase on this device' returns to the first screen", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("delete"), cleared: 2 });
  await openHome(player);
  const { page } = player;
  await settings(player);
  await waitForSynced(player);
  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.locator('[data-account-delete-step="1"] [role="switch"]').click();
  await shot(player, "delete-confirm");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(screen(page, "onboarding")).toBeVisible({ timeout: 20_000 });
  await player.context.close();
});
