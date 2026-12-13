import { expect, test } from "@playwright/test";
import { Bot, keyInput, playMoves } from "./bot";
import {
  back,
  CLASSIC_SEED,
  cloudSaveOf,
  freshUid,
  newPlayer,
  openFromHome,
  type Player,
  resetServer,
  screen,
  serverHealth,
  shot,
  startClassic,
  startOnHome,
} from "./helpers";

test.beforeAll(resetServer);

/** Plays one whole classic game and returns to the home screen. */
const finishGame = async ({ page }: Player): Promise<Bot> => {
  await startClassic(page);
  const bot = new Bot(CLASSIC_SEED);
  await playMoves(page, bot, keyInput(page), Number.POSITIVE_INFINITY);
  await expect(page.getByRole("dialog", { name: "The hive is full" })).toBeVisible();
  await page.getByRole("button", { name: "Home" }).click();
  await expect(screen(page, "home")).toBeVisible();
  return bot;
};

const openAccount = async ({ page }: Player): Promise<void> => {
  await openFromHome(page, "Settings", "settings");
  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.locator('[data-account-sheet="true"]')).toBeVisible();
};

interface CloudSave {
  readonly payload?: { readonly gamesPlayed?: number; readonly bestScore?: number };
}
const cloud = async (uid: string) => ((await cloudSaveOf(uid)).save ?? null) as CloudSave | null;

test("fake sign-in, cloud save and a second browser context that gets the same progress", async ({
  browser,
}, info) => {
  const uid = freshUid();
  const before = await serverHealth();
  const first = await startOnHome(browser, info, uid);
  // The guest signed in on start: the stand-in server exchanged a token for it.
  await expect.poll(async () => (await serverHealth()).exchanges).toBeGreaterThan(before.exchanges);
  await expect(first.page.locator('[data-sync-badge="synced"]')).toBeVisible();

  const bot = await finishGame(first);
  await expect.poll(async () => (await cloud(uid))?.payload?.gamesPlayed).toBe(1);
  expect((await cloud(uid))?.payload?.bestScore).toBe(bot.state.score);

  await openAccount(first);
  await expect(first.page.locator('[data-account-kind="guest"]')).toContainText("guest");
  await shot(first.page, info, "30-account-sheet");
  await first.page.getByRole("button", { name: "Close" }).click();
  await expect(first.page.locator('[data-sync-badge="synced"]')).toBeVisible();
  await shot(first.page, info, "31-settings-signed-in");

  // The same account on a clean browser profile: onboarding, then the cloud save arrives.
  const second = await newPlayer(browser, info, uid);
  await second.page.goto("/");
  await second.page.getByRole("button", { name: "Skip" }).click();
  await expect(screen(second.page, "home")).toBeVisible();
  await openFromHome(second.page, "Stats", "stats");
  const stats = second.page.getByTestId("stats");
  await expect(stats).toContainText(bot.state.score.toLocaleString("en-US"));
  await expect(stats.locator("div", { hasText: "Games played" })).toContainText("1");
  await shot(second.page, info, "32-stats-from-cloud");
  await back(second.page, "home");

  // And the other way: progress made there reaches the first context after a sync.
  const more = await finishGame(second);
  expect(more.state.score).toBe(bot.state.score);
  await expect.poll(async () => (await cloud(uid))?.payload?.gamesPlayed).toBe(2);
  await first.page.reload();
  await expect(screen(first.page, "home")).toBeVisible();
  await openFromHome(first.page, "Stats", "stats");
  await expect(
    first.page.getByTestId("stats").locator("div", { hasText: "Games played" }),
  ).toContainText("2");
  await first.context.close();
  await second.context.close();
});

test("deleting the account removes the cloud save and keeps local progress by default", async ({
  browser,
}, info) => {
  const uid = freshUid();
  const player = await startOnHome(browser, info, uid);
  const { page } = player;
  const bot = await finishGame(player);
  await expect.poll(async () => (await cloud(uid))?.payload?.gamesPlayed).toBe(1);

  await openAccount(player);
  await page.getByRole("button", { name: "Delete account" }).click();
  await expect(page.locator('[data-account-delete-step="1"]')).toContainText("cannot be undone");
  await shot(page, info, "33-account-delete-step-1");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator('[data-account-delete-step="2"]')).toBeVisible();
  await shot(page, info, "34-account-delete-step-2");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.locator("[data-account-working]")).toHaveCount(0);

  // Gone on the server (a fresh profile has no save), still on this device.
  await expect.poll(async () => (await cloud(uid)) === null).toBe(true);
  await page.getByRole("button", { name: "Close" }).click();
  await back(page, "home");
  await openFromHome(page, "Stats", "stats");
  await expect(page.getByTestId("stats")).toContainText(bot.state.score.toLocaleString("en-US"));
});

test("deleting the account can also erase the progress on this device", async ({
  browser,
}, info) => {
  const uid = freshUid();
  const player = await startOnHome(browser, info, uid);
  const { page } = player;
  await finishGame(player);
  await expect.poll(async () => (await cloud(uid))?.payload?.gamesPlayed).toBe(1);

  await openAccount(player);
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByRole("switch", { name: "Also erase my progress on this device" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect.poll(async () => (await cloud(uid)) === null).toBe(true);
  await page.getByRole("button", { name: "Close" }).click();
  await back(page, "home");
  await openFromHome(page, "Stats", "stats");
  await expect(page.getByTestId("stats").locator("div", { hasText: "Games played" })).toContainText(
    "0",
  );
  await shot(page, info, "35-stats-after-erase");
});
