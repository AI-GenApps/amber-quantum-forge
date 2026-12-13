import type { Page } from "@playwright/test";
import { playBot } from "./bot";
import {
  entry,
  expect,
  newPlayer,
  openAccountSheet,
  openHome,
  resetServer,
  screen,
  serverHealth,
  shot,
  startClassic,
  stat,
  test,
  uniqueUid,
  waitForApi,
} from "./helpers";

const SEED_A = 11;
const SEED_B = 7;

/** Plays one full seeded run and waits until the cloud has the save. Returns the final score. */
const playToCloud = async (page: Page): Promise<number> => {
  await startClassic(page);
  const saved = waitForApi(page, "PUT", "/save");
  const report = await playBot(page, { input: "keyboard", policy: "naive" });
  expect(report.last.over).toBe(true);
  await saved;
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(screen(page, "home")).toBeVisible();
  return report.last.score;
};

const openStats = async (page: Page): Promise<void> => {
  await entry(page, "stats").click();
  await expect(screen(page, "stats")).toBeVisible();
};

test("sign-in shows the guest account and the cloud save follows the player to a second device", async ({
  browser,
}, testInfo) => {
  await resetServer();
  const uid = uniqueUid(testInfo, "sync");
  const exchangesBefore = (await serverHealth()).exchanges;

  // Device one: first run, one full game, the save reaches the cloud.
  const one = await newPlayer(browser, testInfo, { uid, seed: SEED_A, reducedMotion: true });
  await openHome(one.page);
  const scoreOne = await playToCloud(one.page);
  expect((await serverHealth()).exchanges).toBeGreaterThan(exchangesBefore);
  await expect(entry(one.page, "book")).not.toContainText("0 of 12");

  await entry(one.page, "settings").click();
  await shot(one.page, testInfo, "12-settings-account-row");
  await one.page.getByRole("button", { name: "Back" }).click();
  const sheet = await openAccountSheet(one.page);
  await expect(sheet).toContainText("You are playing as a guest.");
  await expect(one.page.locator('[data-sync-badge="synced"]').first()).toBeVisible();
  await shot(one.page, testInfo, "12-account-sheet");
  await one.page.getByRole("button", { name: "Close" }).click();

  // Device two: a brand new browser profile with the same login receives the run.
  const two = await newPlayer(browser, testInfo, { uid, seed: SEED_B, reducedMotion: true });
  await openHome(two.page);
  await openStats(two.page);
  await expect(stat(two.page, "games")).toHaveText("1");
  await expect(stat(two.page, "best")).toHaveText(String(scoreOne));
  await two.page.getByRole("button", { name: "Back" }).click();
  // The collection book came along as well.
  await expect(entry(two.page, "book")).not.toContainText("0 of 12");

  // And back: a game finished on device two shows up on device one.
  const scoreTwo = await playToCloud(two.page);
  await one.page.reload();
  await expect(screen(one.page, "home")).toBeVisible();
  await openStats(one.page);
  await expect(stat(one.page, "games")).toHaveText("2");
  await expect(stat(one.page, "best")).toHaveText(String(Math.max(scoreOne, scoreTwo)));
  await shot(one.page, testInfo, "07b-stats-after-sync");
  await one.context.close();
  await two.context.close();
});

test("deleting the account removes the cloud save and can erase this device", async ({
  browser,
}, testInfo) => {
  await resetServer();
  const uid = uniqueUid(testInfo, "del");
  const one = await newPlayer(browser, testInfo, { uid, seed: SEED_A, reducedMotion: true });
  await openHome(one.page);
  const score = await playToCloud(one.page);

  const sheet = await openAccountSheet(one.page);
  await sheet.getByRole("button", { name: "Delete account" }).click();
  await expect(sheet.locator('[data-account-delete-step="1"]')).toContainText(
    "Delete your online account?",
  );
  await shot(one.page, testInfo, "13-account-delete-step-1");
  // Cancelling changes nothing.
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(sheet.getByRole("button", { name: "Delete account" })).toBeVisible();

  await sheet.getByRole("button", { name: "Delete account" }).click();
  await sheet.getByRole("switch", { name: "Also erase my progress on this device" }).click();
  await sheet.getByRole("button", { name: "Continue" }).click();
  await expect(sheet.locator('[data-account-delete-step="2"]')).toContainText("Delete for good?");
  await shot(one.page, testInfo, "13-account-delete-step-2");
  const deleted = waitForApi(one.page, "DELETE", "/account");
  await sheet.getByRole("button", { name: "Delete my account" }).click();
  await deleted;

  // "Also erase" was on: this device is back to a clean slate.
  await one.page.reload();
  await expect(screen(one.page, "home")).toBeVisible();
  await expect(entry(one.page, "book")).toContainText("0 of 12");
  await openStats(one.page);
  await expect(stat(one.page, "best")).toHaveText("0");
  await expect(stat(one.page, "games")).toHaveText("0");

  // Nothing is left in the cloud for that login: a fresh device starts empty.
  const two = await newPlayer(browser, testInfo, { uid, reducedMotion: true });
  await openHome(two.page);
  await openStats(two.page);
  await expect(stat(two.page, "games")).toHaveText("0");
  await expect(stat(two.page, "best")).toHaveText("0");
  expect(score).toBeGreaterThan(0);
  await one.context.close();
  await two.context.close();
});

test("deleting the account without the erase option keeps this device's progress", async ({
  browser,
}, testInfo) => {
  await resetServer();
  const uid = uniqueUid(testInfo, "keep");
  const one = await newPlayer(browser, testInfo, { uid, seed: SEED_A, reducedMotion: true });
  await openHome(one.page);
  const score = await playToCloud(one.page);

  const sheet = await openAccountSheet(one.page);
  await sheet.getByRole("button", { name: "Delete account" }).click();
  await sheet.getByRole("button", { name: "Continue" }).click();
  const deleted = waitForApi(one.page, "DELETE", "/account");
  await sheet.getByRole("button", { name: "Delete my account" }).click();
  await deleted;
  await shot(one.page, testInfo, "13-account-deleted");

  // The cloud copy is gone right away: another device with that login starts empty.
  const two = await newPlayer(browser, testInfo, { uid, reducedMotion: true });
  await openHome(two.page);
  await openStats(two.page);
  await expect(stat(two.page, "games")).toHaveText("0");

  // This device kept its own progress (it is only uploaded again by a later sync).
  await one.page.getByRole("button", { name: "Close" }).click();
  await one.page.getByRole("button", { name: "Back" }).click();
  await openStats(one.page);
  await expect(stat(one.page, "best")).toHaveText(String(score));
  await one.context.close();
  await two.context.close();
});
