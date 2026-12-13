import { expect, test } from "@playwright/test";
import { dailySeed } from "@web-games/hex-hive-core";
import { Bot, keyInput, playMoves, swipeInput } from "./bot";
import {
  back,
  boardReady,
  openFromHome,
  resetServer,
  screen,
  shot,
  startOnHome,
  today,
} from "./helpers";

test.beforeAll(resetServer);

test("the daily board is played once, submitted and ranked on the leaderboard", async ({
  browser,
}, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const date = today();
  const first = await startOnHome(browser, info);
  const { page } = first;

  await expect(page.getByRole("button", { name: /^Daily hive/ })).toContainText("ready");
  await openFromHome(page, "Daily hive", "daily");
  await expect(page.getByText(`Board for ${date} (UTC)`)).toBeVisible();
  await expect(
    page.locator('[data-leaderboard-state="ready"], [data-leaderboard-state="empty"]'),
  ).toBeVisible();
  await shot(page, info, "20-daily-before");

  await page.getByRole("button", { name: "Play today's board" }).click();
  await boardReady(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Daily hive ${date}`);
  const bot = new Bot(dailySeed(date), "weak");
  const send = phone ? swipeInput(page) : keyInput(page);
  await playMoves(page, bot, send, 40);
  await shot(page, info, "21-daily-mid-play");
  await playMoves(page, bot, send, Number.POSITIVE_INFINITY);
  expect(bot.over).toBe(true);
  const sheet = page.getByRole("dialog", { name: "The hive is full" });
  await expect(sheet).toContainText(`Daily hive ${date} is done`);
  await shot(page, info, "22-daily-over");
  await sheet.getByRole("button", { name: "Home" }).click();

  // One attempt a day: the home button now reports the result and the daily has no play button.
  const score = bot.state.score.toLocaleString("en-US");
  await expect(page.getByRole("button", { name: /^Daily hive/ })).toContainText(
    `Done today: ${score} points`,
  );
  await openFromHome(page, "Daily hive", "daily");
  await expect(page.getByRole("button", { name: "Play today's board" })).toHaveCount(0);
  await expect(page.getByText("Today's result")).toBeVisible();

  // The server replayed the moves and ranks the player.
  const mine = page.locator('[data-leaderboard-rank][data-me="true"]');
  await expect(mine).toContainText(String(bot.state.score));
  await expect(mine).toHaveAttribute("data-leaderboard-rank", "1");
  await shot(page, info, "23-daily-leaderboard");

  // A reload keeps the result and the single attempt.
  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await openFromHome(page, "Daily hive", "daily");
  await expect(page.getByRole("button", { name: "Play today's board" })).toHaveCount(0);
  await expect(page.locator('[data-leaderboard-rank][data-me="true"]')).toContainText(
    String(bot.state.score),
  );

  // A second player with another account plays the same board with a different style: two rows.
  const second = await startOnHome(browser, info);
  await openFromHome(second.page, "Daily hive", "daily");
  await second.page.getByRole("button", { name: "Play today's board" }).click();
  await boardReady(second.page);
  const rival = new Bot(dailySeed(date), "cycle");
  await playMoves(second.page, rival, keyInput(second.page), Number.POSITIVE_INFINITY);
  await second.page
    .getByRole("dialog", { name: "The hive is full" })
    .getByRole("button", { name: "Home" })
    .click();
  await openFromHome(second.page, "Daily hive", "daily");
  const rows = second.page.locator("[data-leaderboard-rank]");
  await expect(rows).toHaveCount(2);
  const ranked = [bot.state.score, rival.state.score].sort((a, b) => b - a);
  const scores = await rows.evaluateAll((nodes) =>
    nodes.map((node) => node.querySelector(".ao-board-score")?.textContent),
  );
  expect(scores).toEqual(ranked.map(String));
  await expect(second.page.locator('[data-me="true"]')).toContainText(String(rival.state.score));
  await shot(second.page, info, "24-daily-leaderboard-two-players");
  await back(second.page, "home");
  await first.context.close();
  await second.context.close();
});

test("starting a classic game ends the daily attempt with the score so far", async ({
  browser,
}, info) => {
  const { page } = await startOnHome(browser, info);
  await openFromHome(page, "Daily hive", "daily");
  await page.getByRole("button", { name: "Play today's board" }).click();
  await boardReady(page);
  const bot = new Bot(dailySeed(today()), "weak");
  await playMoves(page, bot, keyInput(page), 8);
  await page.getByRole("button", { name: "Game menu" }).click();
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.getByText("ends today's daily board")).toBeVisible();
  await shot(page, info, "25-daily-give-up-confirm");
  await page.getByRole("button", { name: "Start new game" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Classic hive");
  await page.getByRole("button", { name: "Game menu" }).click();
  await page.getByRole("button", { name: "Save and go home" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Daily hive/ })).toContainText(
    `Done today: ${bot.state.score.toLocaleString("en-US")} points`,
  );
  await openFromHome(page, "Daily hive", "daily");
  await expect(page.getByText("Today's result")).toBeVisible();
  await expect(page.getByRole("button", { name: "Play today's board" })).toHaveCount(0);
});
