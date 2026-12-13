import { expect, test } from "@playwright/test";
import {
  dailyWalk,
  freshUid,
  gameReady,
  launch,
  openHome,
  playDaily,
  playMoves,
  resetServer,
  resultSheet,
  screen,
  shot,
  stateAfter,
  todaysDaily,
} from "./helpers";

test.beforeEach(async () => {
  await resetServer();
});

test("the daily board plays once, resumes after a reload, submits and ranks", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("daily") });
  const { page } = player;
  await openHome(player);
  await expect(page.getByRole("button", { name: /^Daily Trail\s*New board/ })).toBeVisible();

  await page.getByRole("button", { name: /^Daily Trail/ }).click();
  await expect(screen(page, "daily")).toBeVisible();
  await expect(page.locator('[data-leaderboard-state="empty"]')).toBeVisible();
  await shot(player, "daily-before-play", { fullPage: true });
  await page.getByRole("button", { name: "Play today's board" }).click();
  await gameReady(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Daily Trail");
  await expect(page.getByRole("button", { name: "No undo" })).toBeDisabled();
  await shot(player, "game-daily-start");

  // Thirty moves, then the page is reloaded: Home offers the board as in progress.
  const daily = todaysDaily();
  const walk = dailyWalk(daily.seed, daily.options);
  const first = await playMoves(player, { ...daily, played: [] }, walk.slice(0, 30), "keys");
  await shot(player, "game-daily-midplay");
  await page.keyboard.press("z");
  await expect(page.getByTestId("stat-moves")).toHaveText("30");
  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Daily Trail\s*In progress/ })).toBeVisible();
  await page.getByRole("button", { name: /^Daily Trail/ }).click();
  await page.getByRole("button", { name: "Continue today's board" }).click();
  await gameReady(page);
  await expect(page.getByTestId("stat-moves")).toHaveText("30");
  const board = stateAfter(daily.seed, daily.options, first);
  await expect(page.getByTestId("stat-score")).toHaveText(String(board.score));

  // The rest of the walk ends the board.
  await playMoves(player, { ...daily, played: first }, walk.slice(30), "keys");
  const sheet = resultSheet(page);
  await expect(sheet).toContainText("Daily Trail finished");
  const score = stateAfter(daily.seed, daily.options, walk).score;
  await expect(sheet).toContainText(`Score ${score}`);
  await expect(sheet).toContainText("Next board in");
  await expect(sheet.getByRole("button", { name: "Undo last move" })).toHaveCount(0);
  await shot(player, "game-over-daily");

  // One attempt a day: Home says done, the daily screen has no play button, and the score is
  // on the leaderboard once the server accepted the replay of the move list.
  await sheet.getByRole("button", { name: "Home" }).click();
  await expect(page.getByRole("button", { name: /^Daily Trail\s*Done for today/ })).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: /^Daily Trail/ }).click();
    await expect(screen(page, "daily")).toBeVisible();
    await expect(page.locator('[data-leaderboard-rank="1"][data-me="true"]')).toBeVisible({
      timeout: 2500,
    });
  }).toPass({ timeout: 30_000, intervals: [500, 1000] });
  await expect(page.getByTestId("daily-score")).toHaveText(`Today: ${score} points`);
  await expect(
    page.getByRole("button", { name: /Play today's board|Continue today's/ }),
  ).toHaveCount(0);
  await expect(page.locator('[data-leaderboard-rank="1"]')).toContainText(`${score}`);
  await expect(page.locator('[data-leaderboard-rank="1"]')).toContainText("(You)");
  await shot(player, "daily-leaderboard", { fullPage: true });

  // It survives a reload and cannot be replayed.
  await page.reload();
  await expect(page.getByRole("button", { name: /^Daily Trail\s*Done for today/ })).toBeVisible();
  await player.context.close();
});

test("two players share one daily board and the leaderboard orders them by score", async ({
  browser,
}, info) => {
  const high = await launch(browser, info, { uid: freshUid("high") });
  const low = await launch(browser, info, { uid: freshUid("low") });
  const results: number[] = [];
  for (const [player, order] of [
    [high, [0, 2]],
    [low, [3, 0, 2, 1]],
  ] as const) {
    await openHome(player);
    await player.page.getByRole("button", { name: /^Daily Trail/ }).click();
    await player.page.getByRole("button", { name: "Play today's board" }).click();
    await gameReady(player.page);
    results.push((await playDaily(player, order)).score);
  }
  expect(results[0]).not.toBe(results[1]);
  const best = Math.max(...results);
  const worst = Math.min(...results);

  const { page } = low;
  await page.getByRole("button", { name: "Home" }).click();
  await expect(async () => {
    await page.getByRole("button", { name: /^Daily Trail/ }).click();
    await expect(page.locator('[data-leaderboard-rank="2"]')).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 30_000, intervals: [500, 1000] });
  await expect(page.locator('[data-leaderboard-rank="1"]')).toContainText(String(best));
  await expect(page.locator('[data-leaderboard-rank="2"]')).toContainText(String(worst));
  // "low" is the player the page belongs to: its own row carries the marker.
  await expect(page.locator('[data-me="true"]')).toHaveCount(1);
  await expect(page.locator('[data-me="true"]')).toContainText(String(results[1]));
  await shot(low, "daily-leaderboard-two-players", { fullPage: true });
  await high.context.close();
  await low.context.close();
});
