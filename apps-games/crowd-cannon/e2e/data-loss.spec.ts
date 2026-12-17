import { expect, test } from "@playwright/test";
import {
  API,
  freshUid,
  launch,
  ONLINE_URL,
  openHome,
  type Player,
  resetServer,
  screen,
} from "./online-helpers";

/**
 * The two data-loss bugs of the second browser check, on the fake sign-in build (the in-memory
 * arcade backend): a reset of this device must never replace the cloud save by accident, and after
 * the account is deleted a reload must not sign in again or upload anything.
 */

test.use({ baseURL: ONLINE_URL });
test.beforeEach(async () => {
  await resetServer();
});

const openSettings = async ({ page }: Player): Promise<void> => {
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(screen(page, "settings")).toBeVisible();
};

const waitForBadge = async ({ page }: Player, status: string): Promise<void> => {
  await expect(page.locator("[data-sync-badge]")).toHaveAttribute("data-sync-badge", status, {
    timeout: 20_000,
  });
};

/** The cloud save as the server holds it, read with the page's own API session. */
const cloudStars = async ({ page }: Player): Promise<number[] | null> =>
  page.evaluate(
    async ({ api }) => {
      const raw = localStorage.getItem("arcade.crowd-cannon.online.session");
      if (raw === null) return null;
      const { accessToken } = JSON.parse(raw) as { accessToken: string };
      const response = await fetch(`${api}/api/games/arcade/crowd-cannon/save`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const body = (await response.json()) as { save: { payload: { stars: number[] } } | null };
      return body.save === null ? [] : body.save.payload.stars;
    },
    { api: API },
  );

const sum = (list: readonly number[] | null): number => (list ?? []).reduce((a, b) => a + b, 0);

const resetDevice = async ({ page }: Player, eraseCloud: boolean): Promise<void> => {
  await page.getByRole("button", { name: "Reset progress" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  if (eraseCloud) await dialog.getByRole("switch", { name: "Also erase my cloud save" }).click();
  await dialog.getByRole("button", { name: "Erase everything" }).click();
};

test("A: resetting this device keeps the cloud save and gets the progress back, also after a reload", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("reset"), cleared: 3 });
  await openHome(player);
  const { page } = player;
  await openSettings(player);
  await waitForBadge(player, "synced");
  expect(sum(await cloudStars(player))).toBe(9);

  await resetDevice(player, false);

  // The report's steps: reload, skip the intro if it shows, reload again.
  await page.reload();
  const skip = page.getByRole("button", { name: "Skip" });
  await expect(skip.or(screen(page, "home"))).toBeVisible();
  // The restore from the cloud can move the app on to home just as Skip is tapped.
  await skip.click({ timeout: 3000 }).catch(() => undefined);
  await expect(screen(page, "home")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Play · level 4/ })).toBeVisible({
    timeout: 20_000,
  });
  expect(sum(await cloudStars(player))).toBe(9);
  await player.context.close();
});

test("A: the reset dialog says what happens to the cloud save", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("copy"), cleared: 3 });
  await openHome(player);
  const { page } = player;
  await openSettings(player);
  await waitForBadge(player, "synced");
  await page.getByRole("button", { name: "Reset progress" }).click();
  const dialog = page.getByRole("dialog");
  await expect(page.getByTestId("reset-cloud-note")).toContainText(
    "Your cloud save is not changed",
  );
  // The fake sign-in build cannot sign in, so the dialog never promises that.
  await expect(dialog).not.toContainText(/sign(ing)? in/i);
  await dialog.getByRole("switch", { name: "Also erase my cloud save" }).click();
  await expect(page.getByTestId("reset-cloud-note")).toContainText("erased too");
  await dialog.getByRole("button", { name: "Keep playing" }).click();
  await player.context.close();
});

test("A: 'also erase my cloud save' erases both, and a reload keeps them erased", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("erase"), cleared: 3 });
  await openHome(player);
  const { page } = player;
  await openSettings(player);
  await waitForBadge(player, "synced");
  expect(sum(await cloudStars(player))).toBe(9);

  await resetDevice(player, true);
  await expect(screen(page, "onboarding")).toBeVisible();
  await expect.poll(async () => sum(await cloudStars(player)), { timeout: 20_000 }).toBe(0);
  await page.reload();
  await expect(screen(page, "onboarding")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(sum(await cloudStars(player))).toBe(0);
  await player.context.close();
});

const deleteAccountKeepingLocal = async ({ page }: Player): Promise<void> => {
  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("button", { name: "Delete account" })).toHaveCount(0, {
    timeout: 20_000,
  });
};

test("B: after deleting the account a reload signs in nobody and uploads nothing", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("deleted"), cleared: 3 });
  await openHome(player);
  const { page } = player;
  await openSettings(player);
  await waitForBadge(player, "synced");
  await deleteAccountKeepingLocal(player);
  await page.getByRole("button", { name: "Close" }).click();

  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(API)) requests.push(`${request.method()} ${request.url()}`);
  });
  await page.reload();
  await expect(page.getByRole("button", { name: /^Play · level 4/ })).toBeVisible();
  await page.waitForTimeout(3000);
  expect(requests).toEqual([]);
  await player.context.close();
});

test("B: after deletion the copy says the cloud save is off, and 'Turn on cloud save' starts again", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("off"), cleared: 3 });
  await openHome(player);
  const { page } = player;
  await openSettings(player);
  await waitForBadge(player, "synced");
  await deleteAccountKeepingLocal(player);
  // Bug 7: the sheet no longer calls this a guest profile; it says the cloud save is off.
  const sheet = page.locator('[data-account-sheet="true"]');
  await expect(sheet).toContainText("Cloud save is off on this device");
  await expect(sheet).not.toContainText("playing as a guest");
  await page.getByRole("button", { name: "Close" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Play · level 4/ })).toBeVisible();
  await openSettings(player);
  await expect(page.getByTestId("account-note")).toContainText("Cloud save is off");
  await expect(page.locator("[data-sync-badge]")).toHaveCount(0);

  // The reset dialog is honest too: only this device is affected, no promise of signing in.
  await page.getByRole("button", { name: "Reset progress" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("only this device is affected");
  await expect(dialog).not.toContainText(/sign(ing)? in/i);
  await dialog.getByRole("button", { name: "Keep playing" }).click();

  // The player starts again on purpose: a new guest, and this device's progress goes up.
  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("button", { name: "Turn on cloud save" }).click();
  await expect(sheet).not.toContainText("Cloud save is off");
  await page.getByRole("button", { name: "Close" }).click();
  await waitForBadge(player, "synced");
  expect(sum(await cloudStars(player))).toBe(9);
  await player.context.close();
});
