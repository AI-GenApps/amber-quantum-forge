import { expect, test } from "@playwright/test";
import { legalMoves } from "@web-games/hex-hive-core";
import { Bot, keyInput, playMoves, swipeInput } from "./bot";
import {
  back,
  boardOf,
  CLASSIC_SEED,
  expectBoard,
  newPlayer,
  openFromHome,
  screen,
  shot,
  startClassic,
  startOnHome,
  statValue,
} from "./helpers";

/** Phones swipe, desktops type: both are real input events. */
const inputFor = (page: Parameters<typeof keyInput>[0], phone: boolean) =>
  phone ? swipeInput(page) : keyInput(page);

test("first launch: boot, the three onboarding steps, then home", async ({ browser }, info) => {
  const { page } = await newPlayer(browser, info);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hex Hive");
  await expect(screen(page, "onboarding")).toBeVisible();
  await shot(page, info, "01-onboarding-1");
  await page.getByRole("button", { name: "Next" }).click();
  await shot(page, info, "02-onboarding-2");
  await page.getByRole("button", { name: "Next" }).click();
  await shot(page, info, "03-onboarding-3");
  await page.getByRole("button", { name: "Start playing" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await shot(page, info, "04-home-new");
  // The onboarding is shown once: a reload goes straight home.
  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toHaveCount(0);
});

test("a full seeded game is played to game over with real input", async ({ browser }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const { page } = await startOnHome(browser, info);
  await startClassic(page);
  await expectBoard(page, new Bot(CLASSIC_SEED).state);
  await shot(page, info, "10-game-start");

  const bot = new Bot(CLASSIC_SEED, "cycle");
  const send = inputFor(page, phone);
  // A full, high-tier honeycomb: the board mid-play.
  await playMoves(page, bot, send, 500, {
    until: (b) => b.state.best >= 7 && b.state.cells.filter(Boolean).length >= 9,
  });
  await expectBoard(page, bot.state);
  await shot(page, info, "11-game-mid-play");

  // The Queen (tier 10) is celebrated once; play goes on afterwards.
  await playMoves(page, bot, send, 2000, {
    until: (b) => b.state.best >= 10,
    onWin: () => shot(page, info, "12-queen-sheet"),
  });
  expect(bot.state.won).toBe(true);
  await shot(page, info, "12b-game-after-queen");

  await playMoves(page, bot, send, Number.POSITIVE_INFINITY);
  expect(bot.over).toBe(true);
  await expect(page.getByRole("dialog", { name: "The hive is full" })).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText(
    `${bot.state.score.toLocaleString("en-US")} points in ${bot.moves} moves`,
  );
  await shot(page, info, "13-game-over");

  // Nothing moves after the end, and the result is in the stats.
  await page.getByRole("button", { name: "Home" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toHaveCount(0);
  await openFromHome(page, "Stats", "stats");
  await expect(page.getByTestId("stats")).toContainText(bot.state.score.toLocaleString("en-US"));
  await shot(page, info, "14-stats");
  await back(page, "home");
});

test("undo takes a move back and the same swipe brings the same tile", async ({
  browser,
}, info) => {
  const { page } = await startOnHome(browser, info);
  await startClassic(page);
  const bot = new Bot(CLASSIC_SEED);
  const send = keyInput(page);
  await playMoves(page, bot, send, 6);
  const before = bot.state;
  const direction = bot.next();
  await send(bot.step(direction));
  await expectBoard(page, bot.state);

  const undo = page.getByRole("button", { name: /^Undo the last move/ });
  await expect(undo).toHaveText(/Undo \(3\)/);
  await undo.click();
  await expectBoard(page, before);
  await expect(undo).toHaveText(/Undo \(2\)/);
  await shot(page, info, "15-after-undo");

  // Replaying the same swipe gives the same board: undo cannot fish for luck.
  const again = new Bot(CLASSIC_SEED);
  await playMoves(page, again, async () => undefined, 6);
  await send(again.step(direction));
  await expectBoard(page, again.state);
  expect(again.state.cells).toEqual(bot.state.cells);

  // The keyboard undoes too, and three undos are all there are.
  await page.keyboard.press("z");
  await expect(undo).toHaveText(/Undo \(1\)/);
  await expectBoard(page, before);
});

test("a game in progress resumes after a reload", async ({ browser }, info) => {
  const { page } = await startOnHome(browser, info);
  await startClassic(page);
  const bot = new Bot(CLASSIC_SEED);
  await playMoves(page, bot, keyInput(page), 25);
  await expectBoard(page, bot.state);

  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  const resume = page.getByRole("button", { name: /^Continue/ });
  await expect(resume).toContainText(`25 moves, score ${bot.state.score.toLocaleString("en-US")}`);
  await shot(page, info, "16-home-continue");
  await resume.click();
  await expectBoard(page, bot.state);
  expect(await statValue(page, "Moves")).toBe("25");
  expect(await boardOf(page)).toEqual([...bot.state.cells]);

  // Play goes on from the restored board exactly as the model predicts.
  await playMoves(page, bot, keyInput(page), 10);
  await expectBoard(page, bot.state);
});

test("a swipe in each of the six directions is read from the pointer", async ({
  browser,
}, info) => {
  const { page } = await startOnHome(browser, info);
  await startClassic(page);
  const bot = new Bot(CLASSIC_SEED);
  const swipe = swipeInput(page);
  const played = new Set<number>();
  // Walks the six sectors in turn; a direction in which nothing slides is a no-op the page ignores.
  for (let round = 0; round < 60 && played.size < 6; round += 1) {
    for (const direction of [0, 1, 2, 3, 4, 5] as const) {
      await swipe(direction);
      if (legalMoves(bot.state).includes(direction)) {
        bot.step(direction);
        played.add(direction);
      }
      await expectBoard(page, bot.state);
    }
  }
  expect([...played].sort()).toEqual([0, 1, 2, 3, 4, 5]);
});
