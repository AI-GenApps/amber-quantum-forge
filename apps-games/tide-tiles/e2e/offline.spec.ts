import { expect, test } from "@playwright/test";
import { playBot, readSnapshot } from "./bot";
import {
  API,
  backgroundAndResume,
  newPlayer,
  openHome,
  resetServer,
  screen,
  shot,
  startClassic,
  stat,
  waitForApi,
} from "./helpers";

const unreachable = "**/127.0.0.1:4131/**";

test("with the network off the game stays fully playable and banks the daily for later", async ({
  browser,
}, testInfo) => {
  await resetServer();
  const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
  // The API is unreachable from the first request on; the page itself loads from the dev server.
  await context.route(unreachable, (route) => route.abort("internetdisconnected"));
  await openHome(page);

  // Classic: new game, swipes, undo, resume after a reload.
  await startClassic(page);
  await playBot(page, { input: "keyboard", swipes: 12 });
  await page.keyboard.press("u");
  await expect(stat(page, "swipes")).toHaveText("11");
  const before = await readSnapshot(page);
  await page.reload();
  await page.getByRole("button", { name: "Continue run" }).click();
  await expect(stat(page, "swipes")).toHaveText("11");
  expect(await readSnapshot(page)).toEqual(before);
  await shot(page, testInfo, "13-offline-game");

  // Settings: the cloud chip says it will retry, nothing else is blocked.
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator('[data-sync-badge="offline"]').first()).toBeVisible();
  await shot(page, testInfo, "13-offline-settings");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(stat(page, "swipes")).toHaveText("11");

  // Daily: the leaderboard says it needs a connection, the board plays through and is banked.
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.locator("[data-daily-card]").click();
  await expect(page.locator("[data-leaderboard-state], .ao-muted").first()).toBeVisible();
  await expect(screen(page, "daily")).toContainText("You are offline");
  await shot(page, testInfo, "13-offline-daily");
  await page.getByRole("button", { name: "Play today's board" }).click();
  const report = await playBot(page, { input: "keyboard" });
  expect(report.last.over).toBe(true);
  await page.getByRole("button", { name: "Daily Tide" }).click();
  await expect(page.locator('[data-daily-status="done"]')).toContainText(
    report.last.score.toLocaleString("en-US"),
  );

  // Back online (the app returns to the foreground): the queued board is submitted and ranked.
  await context.unroute(unreachable);
  const submitted = waitForApi(page, "POST", "/daily");
  await backgroundAndResume(page);
  await submitted;
  await page.reload();
  await page.locator("[data-daily-card]").click();
  const mine = page.locator('[data-leaderboard-rank][data-me="true"]');
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText(`${report.last.score}`);
  await context.close();
});

test("a connection lost mid-run does not interrupt play", async ({ browser }, testInfo) => {
  await resetServer();
  const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
  await openHome(page);
  await startClassic(page);
  await playBot(page, { input: "keyboard", swipes: 5 });
  await context.setOffline(true);
  // The whole rest of the game is played with no connection at all.
  const report = await playBot(page, { input: "keyboard" });
  expect(report.last.over).toBe(true);
  await expect(page.locator("[data-result]")).toBeVisible();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(
    page.getByText(`Best score ${report.last.score.toLocaleString("en-US")}`),
  ).toBeVisible();
  await context.setOffline(false);
  const saved = waitForApi(page, "PUT", "/save");
  await backgroundAndResume(page);
  await saved;
  expect(API).toContain("4131");
  await context.close();
});
