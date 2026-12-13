import { expect, test } from "@playwright/test";
import {
  clearLevels,
  freshUid,
  gameReady,
  launch,
  levelStart,
  openHome,
  openLevel,
  playMoves,
  playUntilStuck,
  readBoard,
  resetServer,
  resultSheet,
  screen,
  shot,
  solutionOf,
  stat,
  stateAfter,
} from "./helpers";

test.beforeEach(async () => {
  await resetServer();
});

test("first launch tour, then a campaign level won by real swipes", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("tour") });
  const { page } = player;

  // First launch: the three-step tour, each step readable, then home.
  await page.goto("/");
  await expect(screen(page, "onboarding")).toBeVisible();
  await expect(page.getByText("Welcome. Step 1 of 3")).toBeVisible();
  await shot(player, "onboarding-1-swipe");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Welcome. Step 2 of 3")).toBeVisible();
  await shot(player, "onboarding-2-ice");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Welcome. Step 3 of 3")).toBeVisible();
  await shot(player, "onboarding-3-key");
  await page.getByRole("button", { name: "Start playing" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Merge Trails" })).toBeVisible();
  await shot(player, "home");

  // The campaign: level 1 is open, level 2 is locked.
  await page.getByRole("button", { name: "Campaign" }).click();
  await expect(screen(page, "levels")).toBeVisible();
  await expect(page.locator('[data-level="2"]')).toHaveAttribute("aria-disabled", "true");
  await shot(player, "levels-map-new", { fullPage: true });
  await page.locator('[data-level="1"]').click();
  await gameReady(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Level 1 · First Steps");
  await shot(player, "game-level-1-start");

  // Play the stored solution with swipes (touch on the phone, mouse drag on the desktop); the board
  // in the page must equal the core's board after every swipe.
  const solution = solutionOf(1);
  const played = await playMoves(player, levelStart(1), solution.slice(0, 5), "swipe");
  await expect(page.getByTestId("stat-moves")).toHaveText("5 / 20");
  await shot(player, "game-midplay");
  await playMoves(player, { ...levelStart(1), played }, solution.slice(5), "swipe");

  const sheet = resultSheet(page);
  await expect(sheet).toContainText("Level 1 cleared");
  await expect(sheet.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
  await shot(player, "game-win");

  await sheet.getByRole("button", { name: "Next level" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Level 2 · Two by Two");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(screen(page, "levels")).toBeVisible();
  await expect(page.locator('[data-level="1"]')).toHaveAttribute("aria-label", /3 of 3 stars/);
  await expect(page.locator('[data-level="2"]')).not.toHaveAttribute("aria-disabled", "true");
  await shot(player, "levels-map-progress", { fullPage: true });
  await player.context.close();
});

test("ice and key-and-lock mechanics are visible and work", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("mechanics") });
  const { page } = player;
  await openHome(player);
  await openLevel(page, 1);
  // Levels 1 to 16 with their stored solutions, then level 17 (ice, a stone, a key and a lock).
  await clearLevels(player, 1, 16, {
    start: async (level) => {
      if (level !== 9) return;
      await expect(page.locator(".mt-cell--ice")).toHaveCount(2);
      await shot(player, "mechanic-ice-start");
    },
    mid: async (level) => {
      if (level !== 9) return;
      await shot(player, "mechanic-ice-melting");
    },
  });
  await page.getByRole("button", { name: "Next level" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Level 17 · First Key");
  await gameReady(page);
  await expect(page.locator(".mt-cell--lock")).toHaveCount(1);
  await expect(page.locator(".mt-cell--stone")).toHaveCount(1);
  await expect(page.getByRole("img", { name: /^Key, row/ })).toHaveCount(1);
  await shot(player, "mechanic-key-lock-start");
  const solution = solutionOf(17);
  const played = await playMoves(player, levelStart(17), solution.slice(0, 2), "keys");
  await shot(player, "mechanic-key-lock-midplay");
  await playMoves(player, { ...levelStart(17), played }, solution.slice(2), "keys");
  await expect(page.locator(".mt-cell--ice")).toHaveCount(0);
  await expect(page.locator(".mt-cell--lock")).toHaveCount(0);
  await expect(resultSheet(page)).toContainText("Level 17 cleared");
  await shot(player, "mechanic-key-lock-win");
  await player.context.close();
});

test("a lost level shows the loss sheet and can be retried", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("lost") });
  const { page } = player;
  await openHome(player);
  await openLevel(page, 1);
  // Left and right only: the board never reaches tier 4 inside the 20-move limit.
  for (let i = 0; i < 40 && !(await resultSheet(page).isVisible()); i += 1) {
    await page.keyboard.press(i % 2 === 0 ? "ArrowLeft" : "ArrowRight");
    await page.waitForTimeout(40);
  }
  const sheet = resultSheet(page);
  await expect(sheet).toContainText("Level lost");
  await expect(sheet).toContainText("You ran out of moves.");
  await shot(player, "game-level-lost");
  await sheet.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByTestId("stat-moves")).toHaveText("0 / 20");
  await expect(resultSheet(page)).toHaveCount(0);
  await player.context.close();
});

test("undo by button and by key, with the count of undos left", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("undo") });
  const { page } = player;
  await openHome(player);
  await openLevel(page, 1);
  await clearLevels(player, 1, 1);
  await page.getByRole("button", { name: "Next level" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Level 2");
  await gameReady(page);

  const solution = solutionOf(2);
  const start = levelStart(2);
  await expect(page.getByRole("button", { name: /^Undo/ })).toBeDisabled();
  const played = await playMoves(player, start, solution.slice(0, 5), "keys");
  await expect(page.getByRole("button", { name: "Undo (5)" })).toBeEnabled();

  await page.getByRole("button", { name: "Undo (5)" }).click();
  await expect(page.getByTestId("stat-moves")).toHaveText(/^4 /);
  await expect(page.getByRole("button", { name: "Undo (4)" })).toBeVisible();
  const four = stateAfter(start.seed, start.options, played.slice(0, 4));
  expect(await readBoard(page)).toEqual([...four.cells]);

  await page.keyboard.press("z");
  await expect(page.getByTestId("stat-moves")).toHaveText(/^3 /);
  await expect(page.getByRole("button", { name: "Undo (3)" })).toBeVisible();
  await shot(player, "game-after-undo");

  // The undone moves can be played again and the level is still won.
  await playMoves(player, { ...start, played: played.slice(0, 3) }, solution.slice(3), "keys");
  await expect(resultSheet(page)).toContainText("Level 2 cleared");
  await player.context.close();
});

test("reloading resumes the same board, move count and undo budget", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("resume") });
  const { page } = player;
  await openHome(player);
  await openLevel(page, 1);
  await clearLevels(player, 1, 2);
  await page.getByRole("button", { name: "Next level" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Level 3");
  await gameReady(page);

  const solution = solutionOf(3);
  const start = levelStart(3);
  const played = await playMoves(player, start, solution.slice(0, 6), "keys");
  await page.keyboard.press("z");
  await expect(page.getByTestId("stat-moves")).toHaveText(/^5 /);
  const before = { board: await readBoard(page), score: await stat(page, "score") };

  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  const resume = page.getByRole("button", { name: /^Continue/ });
  await expect(resume).toContainText("Level 3, Stepping Stones, 5 moves played");
  await shot(player, "home-continue");
  await resume.click();
  await gameReady(page);
  await expect(page.getByTestId("stat-moves")).toHaveText(/^5 /);
  await expect(page.getByTestId("stat-score")).toHaveText(before.score);
  expect(await readBoard(page)).toEqual(before.board);
  await expect(page.getByRole("button", { name: "Undo (4)" })).toBeVisible();

  // The rest of the level plays on from the restored state.
  await playMoves(player, { ...start, played: played.slice(0, 5) }, solution.slice(5), "keys");
  await expect(resultSheet(page)).toContainText("Level 3 cleared");
  await player.context.close();
});

test("an endless 4x4 run plays to No moves left and is recorded", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("endless"), seed: 20261213 });
  const { page } = player;
  await openHome(player);
  await page.getByRole("button", { name: "Endless 4×4" }).click();
  await gameReady(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Endless 4×4");
  await shot(player, "game-endless-start");

  await playUntilStuck(player, 12);
  await shot(player, "game-endless-midplay");
  const moves = await playUntilStuck(player);
  expect(moves).toBeGreaterThan(20);

  const sheet = resultSheet(page);
  await expect(sheet).toContainText("No moves left");
  await expect(sheet).toContainText(`${moves} moves`);
  const score = await stat(page, "score");
  await expect(sheet).toContainText(`Score ${score}`);
  await shot(player, "game-over-endless");

  await sheet.getByRole("button", { name: "Home" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Continue/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Stats" }).click();
  await expect(screen(page, "stats")).toBeVisible();
  await expect(page.locator("dt", { hasText: "Games finished" }).locator("+ dd")).toHaveText("1");
  await expect(page.locator("dt", { hasText: "Best score" }).first().locator("+ dd")).toHaveText(
    score,
  );
  await shot(player, "stats", { fullPage: true });
  await player.context.close();
});

test("the menu, ending a 5x5 run on purpose, and leaving it", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("end"), seed: 7 });
  const { page } = player;
  await openHome(player);
  await page.getByRole("button", { name: "Endless 5×5" }).click();
  await gameReady(page);
  await expect(page.locator(".mt-board")).toHaveAttribute("data-size", "5");
  await playUntilStuck(player, 15);
  await shot(player, "game-endless-5x5");

  await page.getByRole("button", { name: "Menu" }).first().click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await shot(player, "game-menu");
  await menu.getByRole("button", { name: "End run" }).click();
  await expect(page.getByRole("dialog", { name: "End this run?" })).toBeVisible();
  await shot(player, "game-end-confirm");
  await page
    .getByRole("dialog", { name: "End this run?" })
    .getByRole("button", { name: "End run" })
    .click();
  await expect(resultSheet(page)).toContainText("Run ended");
  await shot(player, "game-over-run-ended");
  await resultSheet(page).getByRole("button", { name: "Home" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await player.context.close();
});
