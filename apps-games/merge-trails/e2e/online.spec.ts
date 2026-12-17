import { expect, test } from "@playwright/test";
import {
  clearLevels,
  freshUid,
  gameReady,
  launch,
  openHome,
  openLevel,
  type Player,
  playDaily,
  resetServer,
  resultSheet,
  screen,
  shot,
} from "./helpers";

test.beforeEach(async () => {
  await resetServer();
});

const settings = async ({ page }: Player): Promise<void> => {
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(screen(page, "settings")).toBeVisible();
};

const syncBadge = (page: Player["page"]) => page.locator("[data-sync-badge]");

/** The cloud badge on the settings screen, once it says the save reached the server. */
const waitForSynced = async (player: Player): Promise<void> => {
  await expect(syncBadge(player.page)).toHaveAttribute("data-sync-badge", "synced", {
    timeout: 20_000,
  });
};

const homeStars = (page: Player["page"]) => page.getByRole("button", { name: /^Campaign/ });

test("sign-in with fake auth, then a cloud save round trip on a second browser context", async ({
  browser,
}, info) => {
  const uid = freshUid("cloud");
  const device1 = await launch(browser, info, { uid });
  await openHome(device1);
  await openLevel(device1.page, 1);
  await clearLevels(device1, 1, 1);
  await resultSheet(device1.page).getByRole("button", { name: "Home" }).click();
  await settings(device1);
  await waitForSynced(device1);
  await expect(
    device1.page.getByText("Cloud save ready").or(device1.page.getByText("Saved to the cloud")),
  ).toBeVisible();
  await shot(device1, "settings-synced", { fullPage: true });

  // A second device: same player, empty storage. Its first launch pulls the cloud save down.
  const device2 = await launch(browser, info, { uid });
  await openHome(device2);
  await expect(homeStars(device2.page)).toContainText("3 of 120 stars", { timeout: 20_000 });
  await shot(device2, "home-after-cloud-restore");
  await device2.page.getByRole("button", { name: "Campaign" }).click();
  await expect(device2.page.locator('[data-level="2"]')).not.toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(device2.page.locator('[data-level="1"]')).toHaveAttribute(
    "aria-label",
    /3 of 3 stars/,
  );

  // Progress made there flows back to the first device.
  await device2.page.locator('[data-level="2"]').click();
  await gameReady(device2.page);
  await clearLevels(device2, 2, 2);
  await resultSheet(device2.page).getByRole("button", { name: "Home" }).click();
  await settings(device2);
  await waitForSynced(device2);

  await device1.page.reload();
  await expect(screen(device1.page, "home")).toBeVisible();
  await expect(homeStars(device1.page)).toContainText("6 of 120 stars", { timeout: 20_000 });

  // The daily result of one device is known to the other (a played board stays played).
  await device1.page.getByRole("button", { name: /^Daily Trail/ }).click();
  await device1.page.getByRole("button", { name: "Play today's board" }).click();
  await gameReady(device1.page);
  const { score } = await playDaily(device1);
  await device1.page.getByRole("button", { name: "Home" }).click();
  await settings(device1);
  await waitForSynced(device1);
  await device2.page.reload();
  await expect(screen(device2.page, "home")).toBeVisible();
  await expect(
    device2.page.getByRole("button", { name: /^Daily Trail\s*Done for today/ }),
  ).toBeVisible({ timeout: 20_000 });
  await device2.page.getByRole("button", { name: /^Daily Trail/ }).click();
  await expect(device2.page.getByTestId("daily-score")).toHaveText(`Today: ${score} points`);
  await device1.context.close();
  await device2.context.close();
});

test("the account sheet shows the guest profile and deleting the account removes the cloud save", async ({
  browser,
}, info) => {
  const uid = freshUid("delete");
  const player = await launch(browser, info, { uid });
  const { page } = player;
  await openHome(player);
  await openLevel(page, 1);
  await clearLevels(player, 1, 1);
  await resultSheet(page).getByRole("button", { name: "Home" }).click();
  await settings(player);
  await waitForSynced(player);

  await page.getByRole("button", { name: "Account", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Account" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("You are playing as a guest.");
  await shot(player, "account-sheet");

  await sheet.getByRole("button", { name: "Delete account" }).click();
  await expect(sheet).toContainText("Delete your online account?");
  await sheet.getByRole("switch", { name: "Also erase my progress on this device" }).click();
  await shot(player, "account-delete-step-1");
  await sheet.getByRole("button", { name: "Continue" }).click();
  await expect(sheet).toContainText("Delete for good?");
  await shot(player, "account-delete-step-2");
  await sheet.getByRole("button", { name: "Delete my account" }).click();

  // "Also erase" was ticked, so the app returns to a clean home.
  await expect(screen(page, "home")).toBeVisible();
  await expect(homeStars(page)).toContainText("0 of 120 stars");
  await shot(player, "home-after-account-deleted");

  // The server no longer holds a save for that uid: a new device starts from nothing.
  const other = await launch(browser, info, { uid });
  await openHome(other);
  await settings(other);
  await waitForSynced(other);
  await other.page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(homeStars(other.page)).toContainText("0 of 120 stars");
  await other.context.close();
  await player.context.close();
});

test("deleting the account without erasing the device keeps local progress", async ({
  browser,
}, info) => {
  const uid = freshUid("keep");
  const player = await launch(browser, info, { uid });
  const { page } = player;
  await openHome(player);
  await openLevel(page, 1);
  await clearLevels(player, 1, 1);
  await resultSheet(page).getByRole("button", { name: "Home" }).click();
  await settings(player);
  await waitForSynced(player);
  await page.getByRole("button", { name: "Account", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Account" });
  await sheet.getByRole("button", { name: "Delete account" }).click();
  await sheet.getByRole("button", { name: "Continue" }).click();
  await sheet.getByRole("button", { name: "Delete my account" }).click();
  // The account is gone: the sheet says the cloud save is off (nothing is uploaded until the
  // player turns it on again), and there is no delete button.
  await expect(sheet.getByRole("button", { name: "Delete account" })).toHaveCount(0);
  await expect(sheet).toContainText("Cloud save is off on this device");
  await shot(player, "account-after-delete-kept-local");
  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await expect(homeStars(page)).toContainText("3 of 120 stars");
  await player.context.close();
});
