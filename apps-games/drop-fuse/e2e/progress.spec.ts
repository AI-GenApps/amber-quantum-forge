import {
  expect,
  freshUid,
  launch,
  openHome,
  play,
  readNumber,
  readTiles,
  screen,
  shot,
  startClassic,
  test,
} from "./helpers";

test("undo takes the last drop back, once per move, three times per game", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("undo"), seed: 7 });
  const { page } = player;
  await openHome(player);
  await startClassic(player);
  const undo = page.getByRole("button", { name: /^Undo/ });
  await expect(undo).toBeDisabled();

  await play(player, "build", 4);
  expect(await readNumber(page, "moves")).toBe(4);
  const before = await readTiles(page);
  await expect(undo).toBeEnabled();
  await expect(undo).toHaveAccessibleName("Undo, 3 left");
  await undo.click();
  await expect(page.getByTestId("moves")).toHaveText("3");
  await expect(undo).toHaveAccessibleName("Undo, 2 left");
  expect(await readTiles(page)).not.toEqual(before);
  // One step only: the button waits for a new drop.
  await expect(undo).toBeDisabled();
  await shot(player, "09-game-after-undo");

  // Keyboard: drop, then U undoes it. Three undos are spent in all.
  await page.keyboard.press("2");
  await expect(page.getByTestId("moves")).toHaveText("4");
  await page.keyboard.press("u");
  await expect(page.getByTestId("moves")).toHaveText("3");
  await play(player, "build", 1);
  await undo.click();
  await expect(undo).toHaveAccessibleName("Undo, none left");
  await play(player, "build", 1);
  await expect(undo).toBeDisabled();
});

test("reloading brings back the same board, score and moves", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("resume"), seed: 11 });
  const { page } = player;
  await openHome(player);
  await startClassic(player);
  await play(player, "build", 9);
  const tiles = await readTiles(page);
  const score = await readNumber(page, "score");
  const moves = await readNumber(page, "moves");
  expect(moves).toBe(9);
  expect(tiles.length).toBeGreaterThan(0);

  await page.reload();
  await expect(screen(page, "home")).toBeVisible();
  const resume = page.getByRole("button", { name: /^Continue/ });
  await expect(resume).toContainText("9 moves");
  await shot(player, "10-home-continue");
  await resume.click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(page.getByTestId("moves")).toHaveText(String(moves));
  await expect(page.getByTestId("score")).toHaveText(String(score));
  expect(await readTiles(page)).toEqual(tiles);

  // The restored game goes on from the same queue: one more drop works and the counters move.
  await play(player, "build", 1);
  await expect(page.getByTestId("moves")).toHaveText(String(moves + 1));
});
