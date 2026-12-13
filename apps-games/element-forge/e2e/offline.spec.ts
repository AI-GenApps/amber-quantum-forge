import { playBot, readSnapshot } from "./bot";
import {
  backgroundAndResume,
  entry,
  expect,
  hud,
  newPlayer,
  openHome,
  resetServer,
  screen,
  shot,
  startClassic,
  stat,
  test,
  waitForApi,
} from "./helpers";

const unreachable = "**/127.0.0.1:4135/**";

test("with the network off the game stays fully playable and banks the daily for later", async ({
  browser,
}, testInfo) => {
  await resetServer();
  const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
  // The API is unreachable from the first request on; the page itself loads from the dev server.
  await context.route(unreachable, (route) => route.abort("internetdisconnected"));
  await openHome(page);

  // Classic: new game, moves, undo, resume after a reload.
  await startClassic(page);
  await playBot(page, { input: "keyboard", moves: 12 });
  await page.keyboard.press("u");
  await expect(hud(page, "moves")).toHaveText("11");
  const before = await readSnapshot(page);
  await page.reload();
  await entry(page, "continue").click();
  await expect(hud(page, "moves")).toHaveText("11");
  expect(await readSnapshot(page)).toEqual(before);
  await shot(page, testInfo, "14-offline-game");

  // Settings: the cloud chip says it will retry, nothing else is blocked.
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator('[data-sync-badge="offline"]').first()).toBeVisible();
  await shot(page, testInfo, "14-offline-settings");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(hud(page, "moves")).toHaveText("11");

  // Daily: the leaderboard says it needs a connection, the board plays through and is banked.
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await entry(page, "daily").click();
  await expect(screen(page, "daily")).toContainText("You are offline");
  await shot(page, testInfo, "14-offline-daily");
  await page.getByRole("button", { name: "Play today's board" }).click();
  const report = await playBot(page, { input: "keyboard", policy: "naive" });
  expect(report.last.over).toBe(true);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(entry(page, "daily")).toContainText(`Done: ${report.last.score} points`);

  // Back online (the app returns to the foreground): the queued board is submitted and ranked.
  await context.unroute(unreachable);
  const submitted = waitForApi(page, "POST", "/daily");
  await backgroundAndResume(page);
  await submitted;
  await page.reload();
  await entry(page, "daily").click();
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
  await playBot(page, { input: "keyboard", moves: 5 });
  await context.setOffline(true);
  // The whole rest of the game is played with no connection at all.
  const report = await playBot(page, { input: "keyboard", policy: "naive" });
  expect(report.last.over).toBe(true);
  await expect(page.locator("[data-result]")).toBeVisible();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await entry(page, "stats").click();
  await expect(stat(page, "best")).toHaveText(String(report.last.score));
  await page.getByRole("button", { name: "Back" }).click();
  await context.setOffline(false);
  const saved = waitForApi(page, "PUT", "/save");
  await backgroundAndResume(page);
  await saved;
  await context.close();
});
