import {
  botMove,
  dropInto,
  expect,
  freshUid,
  launch,
  play,
  playToGameOver,
  readColumns,
  readNumber,
  resultDialog,
  screen,
  shot,
  test,
} from "./helpers";

test("first launch tour, then a full seeded game to game over", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("full"), seed: 20261213 });
  const { page } = player;

  // First launch: the four-step tour, each step readable, then home.
  await page.goto("/");
  await expect(screen(page, "onboarding")).toBeVisible();
  await expect(page.getByText("Step 1 of 4")).toBeVisible();
  await shot(player, "01-onboarding-step1");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 2 of 4")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 3 of 4")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 4 of 4")).toBeVisible();
  await page.getByRole("button", { name: "Start playing" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Drop & Fuse" })).toBeVisible();
  await shot(player, "02-home");

  await page.getByRole("button", { name: "New game" }).click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(page.locator(".df-column")).toHaveCount(5);
  await expect(page.locator(".df-tile")).toHaveCount(0);
  await shot(player, "03-game-start");

  // Build until a drop would fuse: preview it, then play it.
  let guard = 0;
  while (!(await readColumns(page)).some((c) => c.fuses) && guard < 40) {
    await botMove(player, "build");
    guard += 1;
  }
  const columns = await readColumns(page);
  const fuseColumn = columns.find((c) => c.fuses);
  expect(fuseColumn, "a drop that fuses shows up within a few moves").toBeDefined();
  const column = page.locator(`.df-column[data-column="${fuseColumn?.column}"]`);
  await column.hover();
  await expect(page.getByTestId("preview-hint")).toContainText("Fuses into");
  await expect(page.locator(".df-ghost")).toBeVisible();
  await shot(player, "04-mechanic-preview");

  const scoreBefore = await readNumber(page, "score");
  await dropInto(player, fuseColumn?.column ?? 0);
  await expect.poll(() => readNumber(page, "score")).toBeGreaterThan(scoreBefore + 1);
  await page.waitForTimeout(150);
  await shot(player, "05-mechanic-fuse");

  // Mid-play board with the queue, score and best tier.
  await play(player, "build", 12);
  await expect(page.getByTestId("best-tier")).not.toHaveText("-");
  await shot(player, "06-game-midplay");

  // Keyboard shortcut: number keys drop (also checked on touch, where a keyboard may be attached).
  const movesBefore = await readNumber(page, "moves");
  await page.keyboard.press("3");
  await expect.poll(() => readNumber(page, "moves")).toBe(movesBefore + 1);

  // Stack a column up so the danger state shows, then end the game.
  await play(player, "sabotage", 4);
  if (!(await resultDialog(page).isVisible())) await shot(player, "07-game-danger");
  await playToGameOver(player);
  const dialog = resultDialog(page);
  await expect(dialog).toContainText("Score");
  await expect(dialog.getByRole("button", { name: "Play again" })).toBeVisible();
  await shot(player, "08-game-over");

  // Play again starts a clean board.
  await dialog.getByRole("button", { name: "Play again" }).click();
  await expect(page.locator(".df-tile")).toHaveCount(0);
  await expect(page.getByTestId("moves")).toHaveText("0");
  await expect(page.getByTestId("score")).toHaveText("0");
});
