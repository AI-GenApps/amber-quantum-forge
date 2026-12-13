import { type Input, type Policy, playBot, readSnapshot, sendMove } from "./bot";
import {
  entry,
  expect,
  hud,
  isPhone,
  newPlayer,
  openHome,
  screen,
  shot,
  startClassic,
  stat,
  test,
} from "./helpers";

// Math.random seed of the page: a new run is the same board on every execution.
const SEED = 7;

test("plays a full seeded game to game over", async ({ browser }, testInfo) => {
  // Phone: a weaker, quicker player swiping with the pointer. Desktop: the look-ahead bot on the keys.
  const input: Input = isPhone(testInfo) ? "swipe" : "keyboard";
  const policy: Policy = isPhone(testInfo) ? "naive" : "lookahead";
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED, reducedMotion: true });
  await openHome(page);
  await startClassic(page);

  const report = await playBot(page, {
    input,
    policy,
    onWin: async () => {
      await expect(page.getByRole("dialog")).toContainText("You forged the Forge Heart!");
      await shot(page, testInfo, "05a-win");
    },
  });
  expect(report.last.over).toBe(true);
  expect(report.sawCatalyst).toBe(true);

  const result = page.locator("[data-result]");
  await expect(result).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("The forge has gone cold");
  await expect(page.locator("[data-result-score]")).toHaveText(`Score ${report.last.score}`);
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await shot(page, testInfo, "05-game-over");

  // The run is booked: stats count it and the best score is the final score.
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(screen(page, "home")).toBeVisible();
  await expect(entry(page, "continue")).toHaveCount(0);
  await entry(page, "stats").click();
  await expect(stat(page, "games")).toHaveText("1");
  await expect(stat(page, "best")).toHaveText(String(report.last.score));
  await shot(page, testInfo, "07-stats");

  // Play again starts a fresh board.
  await page.getByRole("button", { name: "Back" }).click();
  await startClassic(page);
  await expect(hud(page, "score")).toHaveText("0");
  await context.close();
});

test("the catalyst arrives on move 25, lifts a tile and the book records it", async ({
  browser,
}, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED });
  await openHome(page);
  await startClassic(page);
  await expect(page.locator(".ef-meter")).toContainText("Catalyst in 25 moves");
  await shot(page, testInfo, "03-game-start");

  // Real animations are on here: this is the picture of play.
  await playBot(page, { input: "keyboard", moves: 8 });
  await page.waitForTimeout(500);
  await shot(page, testInfo, "04-game-mid-play");

  await playBot(page, { input: "keyboard", moves: 24 });
  await expect(page.locator(".ef-meter")).toContainText("Catalyst arrives after your next move");
  await expect(page.locator('[data-tier="catalyst"]')).toHaveCount(0);
  await shot(page, testInfo, "04a-catalyst-next");

  await playBot(page, { input: "keyboard", moves: 25 });
  await expect(page.locator('[data-tier="catalyst"]')).toHaveCount(1);
  await expect(page.locator(".ef-meter")).toContainText("Catalyst on the board");
  await expect(page.locator(".ef-meter")).toHaveAttribute("data-live", "true");
  await shot(page, testInfo, "04b-catalyst-on-board");

  // Slide until the catalyst has merged with a tile; the run counts it.
  const report = await playBot(page, { input: "keyboard", moves: 90 });
  expect(report.usedCatalyst).toBe(true);
  await page.waitForTimeout(150);
  await shot(page, testInfo, "04c-catalyst-merged");

  // Ending the game books it: the statistics count the catalyst that merged.
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "End this game" }).click();
  await page.getByRole("button", { name: "End game" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await entry(page, "stats").click();
  // Moves 25, 50 and 75 each bring a catalyst; the bot used at least the first.
  await expect(stat(page, "catalysts")).not.toHaveText("0");
  await expect(stat(page, "moves")).not.toHaveText("0");
  await page.getByRole("button", { name: "Back" }).click();

  // The collection book lists what was discovered, with silhouettes for the rest.
  await entry(page, "book").click();
  const book = screen(page, "book");
  await expect(book).toBeVisible();
  await expect(book.locator('[data-found="true"]').first()).toBeVisible();
  await expect(book.locator('[data-found="false"]').first()).toBeVisible();
  await expect(book.locator('[data-found="true"]').filter({ hasText: "Catalyst" })).toHaveCount(1);
  await expect(book.getByRole("heading", { name: "Pebble", exact: true })).toBeVisible();
  await shot(page, testInfo, "06-book");
  await context.close();
});

test("undo takes a move back, three times at most", async ({ browser }, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED, reducedMotion: true });
  await openHome(page);
  await startClassic(page);
  const undo = page.getByRole("button", { name: /^Undo/ });
  await expect(undo).toBeDisabled();
  await expect(undo).toContainText("Undo (3 left)");

  const start = await readSnapshot(page);
  await playBot(page, { input: "keyboard", moves: 3 });
  const third = await readSnapshot(page);
  expect(third.moves).toBe(3);
  await expect(undo).toBeEnabled();

  await undo.click();
  await expect(hud(page, "moves")).toHaveText("2");
  await expect(undo).toContainText("Undo (2 left)");
  // Keyboard undo (U) works too.
  await page.keyboard.press("u");
  await expect(hud(page, "moves")).toHaveText("1");
  await page.keyboard.press("u");
  await expect(hud(page, "moves")).toHaveText("0");
  const back = await readSnapshot(page);
  expect(back.cells).toEqual(start.cells);
  expect(back.score).toBe(0);
  await expect(undo).toBeDisabled();
  await expect(undo).toContainText("Undo (none)");

  // Replaying the same swipes gives the same board: the seed decides the spawns.
  await playBot(page, { input: "keyboard", moves: 3 });
  expect((await readSnapshot(page)).cells).toEqual(third.cells);
  await context.close();
});

test("a reload resumes the same board", async ({ browser }, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED, reducedMotion: true });
  await openHome(page);
  await startClassic(page);
  await playBot(page, { input: "keyboard", moves: 11 });
  const before = await readSnapshot(page);
  expect(before.moves).toBe(11);

  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await expect(entry(page, "continue")).toContainText("11 moves");
  await shot(page, testInfo, "02b-home-continue");
  await entry(page, "continue").click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(hud(page, "moves")).toHaveText("11");
  expect(await readSnapshot(page)).toEqual(before);

  // The resumed run keeps going from there, and undo still works after the reload.
  await playBot(page, { input: "keyboard", moves: 13 });
  await expect(hud(page, "moves")).toHaveText("13");
  await page.keyboard.press("u");
  await expect(hud(page, "moves")).toHaveText("12");
  await sendMove(page, 3, "keyboard").catch(() => undefined);
  await context.close();
});

test("ending a game early counts it and a new game asks first", async ({ browser }, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED, reducedMotion: true });
  await openHome(page);
  await startClassic(page);
  await playBot(page, { input: "keyboard", moves: 6 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "End this game" }).click();
  await expect(page.getByRole("dialog")).toContainText("End this game?");
  await shot(page, testInfo, "04e-end-confirm");
  await page.getByRole("button", { name: "End game" }).click();
  await expect(page.locator('[data-result="ended"]')).toBeVisible();
  await shot(page, testInfo, "05b-game-ended");
  await page.getByRole("button", { name: "Home", exact: true }).click();

  await startClassic(page);
  await playBot(page, { input: "keyboard", moves: 2 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await entry(page, "new").click();
  await expect(page.getByRole("dialog")).toContainText("Start a new game?");
  await shot(page, testInfo, "02c-new-game-confirm");
  await page.getByRole("button", { name: "End it and start new" }).click();
  await expect(hud(page, "moves")).toHaveText("0");
  await context.close();
});
