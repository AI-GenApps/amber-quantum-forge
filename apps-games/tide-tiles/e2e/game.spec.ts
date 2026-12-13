import { expect, test } from "@playwright/test";
import { type Input, playBot, readSnapshot, sendMove } from "./bot";
import { isPhone, newPlayer, openHome, screen, shot, startClassic, stat } from "./helpers";

// Math.random seed of the page: a new run is the same 140-swipe board on every execution.
const SEED = 7;

test("plays a full seeded game to game over", async ({ browser }, testInfo) => {
  const input: Input = isPhone(testInfo) ? "swipe" : "keyboard";
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED, reducedMotion: true });
  await openHome(page);
  await startClassic(page);

  const report = await playBot(page, { input });
  expect(report.last.over).toBe(true);
  expect(report.maxTide).toBe(2);
  expect(report.receded).toBe(true);

  const result = page.locator("[data-result]");
  await expect(result).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Tide wins");
  await expect(page.locator("[data-result-score]")).toHaveText(
    report.last.score.toLocaleString("en-US"),
  );
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
  await shot(page, testInfo, "05-game-over");

  // The run is booked: stats count it and the best score is the final score.
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(screen(page, "home")).toBeVisible();
  await expect(
    page.getByText(`Best score ${report.last.score.toLocaleString("en-US")}`),
  ).toBeVisible();
  await page.getByRole("button", { name: "Statistics" }).click();
  await expect(stat(page, "played")).toHaveText("1");
  await expect(stat(page, "best")).toHaveText(report.last.score.toLocaleString("en-US"));
  await shot(page, testInfo, "07-stats");
  await context.close();
});

test("the tide rises every 8 swipes, freezes what it covers and shows in the UI", async ({
  browser,
}, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED });
  await openHome(page);
  await shot(page, testInfo, "02-home");
  await startClassic(page);
  await expect(page.locator("[data-board]")).toHaveAttribute("data-tide", "0");
  await expect(page.locator("[data-tide-depth]")).toHaveText("Tide is out");
  await shot(page, testInfo, "03-game-start");

  // Keep the first swipes for the picture of play, then reach the rise at swipe 8.
  await playBot(page, { input: "keyboard", swipes: 5 });
  await page.waitForTimeout(500);
  await shot(page, testInfo, "04-game-mid-play");
  await playBot(page, { input: "keyboard", swipes: 8 });
  await expect(page.locator("[data-board]")).toHaveAttribute("data-tide", "1");
  await expect(page.locator("[data-tide-depth]")).not.toHaveText("Tide is out");
  await page.waitForTimeout(900);

  // Tiles under the water cannot move: they keep their cells over the next swipes.
  const frozenCells = async (): Promise<string[]> =>
    page.$$eval(".tt-tile--frozen", (nodes) =>
      nodes.map((n) => `${(n as HTMLElement).dataset.tile}:${(n as HTMLElement).dataset.cell}`),
    );
  await playBot(page, { input: "keyboard", swipes: 12 });
  await page.waitForTimeout(600);
  const before = await frozenCells();
  expect(before.length).toBeGreaterThan(0);
  await shot(page, testInfo, "04b-tide-one-row");
  await playBot(page, { input: "keyboard", swipes: 15 });
  await page.waitForTimeout(400);
  const after = await frozenCells();
  for (const entry of before) expect(after).toContain(entry);
  // The second rise comes at swipe 16.
  await playBot(page, { input: "keyboard", swipes: 17 });
  await expect(page.locator("[data-board]")).toHaveAttribute("data-tide", "2");
  await page.waitForTimeout(900);
  await shot(page, testInfo, "04c-tide-two-rows");
  await context.close();
});

test("undo takes a swipe back, three times at most", async ({ browser }, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED, reducedMotion: true });
  await openHome(page);
  await startClassic(page);
  const undo = page.getByRole("button", { name: /^Undo/ });
  await expect(undo).toBeDisabled();

  const start = await readSnapshot(page);
  await playBot(page, { input: "keyboard", swipes: 3 });
  const third = await readSnapshot(page);
  expect(third.swipes).toBe(3);
  await expect(undo).toBeEnabled();
  await expect(undo).toHaveAccessibleName("Undo, 3 left");

  await undo.click();
  await expect(stat(page, "swipes")).toHaveText("2");
  await expect(undo).toHaveAccessibleName("Undo, 2 left");
  // Keyboard undo (U) works too.
  await page.keyboard.press("u");
  await expect(stat(page, "swipes")).toHaveText("1");
  await page.keyboard.press("u");
  await expect(stat(page, "swipes")).toHaveText("0");
  const back = await readSnapshot(page);
  expect(back.cells).toEqual(start.cells);
  expect(back.score).toBe(0);
  await expect(undo).toBeDisabled();
  await expect(undo).toHaveAccessibleName("Undo, none left");

  // Replaying the same swipes gives the same board: the seed decides the spawns.
  await playBot(page, { input: "keyboard", swipes: 3 });
  expect((await readSnapshot(page)).cells).toEqual(third.cells);
  await context.close();
});

test("a reload resumes the same board", async ({ browser }, testInfo) => {
  const { page, context } = await newPlayer(browser, testInfo, { seed: SEED, reducedMotion: true });
  await openHome(page);
  await startClassic(page);
  await playBot(page, { input: "keyboard", swipes: 11 });
  const before = await readSnapshot(page);
  expect(before.tide).toBe(1);

  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  await page.getByRole("button", { name: "Continue run" }).click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(stat(page, "swipes")).toHaveText("11");
  const after = await readSnapshot(page);
  expect(after).toEqual(before);

  // The resumed run keeps going from there.
  await sendMove(page, 3, "keyboard");
  await sendMove(page, 2, "keyboard");
  await context.close();
});
