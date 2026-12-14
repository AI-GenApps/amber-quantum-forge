import type { Page } from "@playwright/test";
import {
  expect,
  freshUid,
  goHomeTool,
  launch,
  openHome,
  type Player,
  playToGameOver,
  resetServer,
  resultDialog,
  screen,
  shot,
  test,
} from "./helpers";

const openAccountSheet = async (page: Page) => {
  await goHomeTool(page, "Settings");
  await expect(screen(page, "settings")).toBeVisible();
  await page.getByRole("button", { name: "Account and cloud save" }).click();
  const sheet = page.getByRole("dialog", { name: "Account" });
  await expect(sheet).toBeVisible();
  return sheet;
};

const statsRow = (page: Page, label: string) =>
  page.locator(".df-row", { hasText: label }).locator("dd");

const finishAGame = async (player: Player): Promise<number> => {
  await player.page.getByRole("button", { name: "New game" }).click();
  await playToGameOver(player, 6);
  const score = Number(await player.page.getByTestId("score").innerText());
  await resultDialog(player.page).getByRole("button", { name: "Home" }).click();
  await expect(screen(player.page, "home")).toBeVisible();
  return score;
};

test("sign in, save to the cloud, and find the progress on a second device", async ({
  browser,
}, info) => {
  await resetServer();
  const uid = freshUid("sync");
  const phone = await launch(browser, info, { uid, seed: 31, reducedMotion: true });
  await openHome(phone);

  // The account card is there because the backend is configured; the guest session is signed in.
  const sheet = await openAccountSheet(phone.page);
  await expect(sheet).toContainText("You are playing as a guest");
  await shot(phone, "15-settings-account-sheet");
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(phone.page.locator("[data-sync-badge]")).toBeVisible();
  await phone.page.getByRole("button", { name: "Go back" }).click();

  // One finished game is progress worth saving; it is pushed after the game ends.
  const score = await finishAGame(phone);
  await goHomeTool(phone.page, "Settings");
  await expect(phone.page.locator('[data-sync-badge="synced"]')).toBeVisible();
  await shot(phone, "16-settings-synced");

  // A second browser, same sign-in, nothing stored locally: the cloud save arrives by itself.
  const tablet = await launch(browser, info, { uid, reducedMotion: true });
  await openHome(tablet);
  await expect(tablet.page.getByText(`Best score ${score}`)).toBeVisible();
  await goHomeTool(tablet.page, "Statistics");
  await expect(statsRow(tablet.page, "Games played")).toHaveText("1");
  await expect(statsRow(tablet.page, "Best score")).toHaveText(String(score));
  await shot(tablet, "17-stats-from-cloud");
});

test("deleting the account removes the cloud copy, and can erase this device too", async ({
  browser,
}, info) => {
  await resetServer();
  const uid = freshUid("delete");
  const first = await launch(browser, info, { uid, seed: 41, reducedMotion: true });
  await openHome(first);
  const score = await finishAGame(first);
  await goHomeTool(first.page, "Settings");
  await expect(first.page.locator('[data-sync-badge="synced"]')).toBeVisible();

  // Two confirmations; the checkbox decides whether this device is erased as well.
  await first.page.getByRole("button", { name: "Account and cloud save" }).click();
  const sheet = first.page.getByRole("dialog", { name: "Account" });
  await sheet.getByRole("button", { name: "Delete account" }).click();
  await expect(sheet).toContainText("Delete your online account?");
  await sheet.getByRole("switch", { name: "Also erase my progress on this device" }).click();
  await shot(first, "18-account-delete-step1");
  await sheet.getByRole("button", { name: "Continue" }).click();
  await expect(sheet).toContainText("Delete for good?");
  await shot(first, "19-account-delete-step2");
  await sheet.getByRole("button", { name: "Delete my account" }).click();
  await expect(sheet.locator('[data-account-kind="none"]')).toBeVisible();
  await expect(sheet.locator("[data-account-working]")).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: "Delete account" })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Close" }).click();
  await first.page.getByRole("button", { name: "Go back" }).click();
  await expect(first.page.getByText("Best score 0")).toBeVisible();

  // The same sign-in on another device finds an empty cloud: the old save is gone for good.
  const second = await launch(browser, info, { uid, reducedMotion: true });
  await openHome(second);
  await goHomeTool(second.page, "Statistics");
  await expect(statsRow(second.page, "Games played")).toHaveText("0");
  await second.page.waitForTimeout(500);
  await expect(statsRow(second.page, "Best score")).toHaveText("0");
  expect(score).toBeGreaterThan(0);
});
