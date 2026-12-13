import {
  expect,
  freshUid,
  goHomeTool,
  launch,
  openHome,
  play,
  playToGameOver,
  readNumber,
  resultDialog,
  screen,
  shot,
  startClassic,
  test,
} from "./helpers";

test("with the network off, classic and the daily board are fully playable", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, { uid: freshUid("offline"), reducedMotion: true });
  const { page, context } = player;
  await openHome(player);
  await context.setOffline(true);

  // Classic: new game, drops, undo, game over, all without a request.
  await startClassic(player);
  await play(player, "build", 6);
  expect(await readNumber(page, "moves")).toBe(6);
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect(page.getByTestId("moves")).toHaveText("5");
  await playToGameOver(player);
  await resultDialog(page).getByRole("button", { name: "Home" }).click();
  await expect(screen(page, "home")).toBeVisible();

  // Statistics, how to play and settings are plain screens: no network needed either.
  await goHomeTool(page, "Statistics");
  await expect(page.locator(".df-row", { hasText: "Games played" }).locator("dd")).toHaveText("1");
  await page.getByRole("button", { name: "Go back" }).click();

  // Daily: playable, the finished result waits in a queue, the leaderboard says it is offline.
  await page.getByRole("button", { name: /^Daily Drop/ }).click();
  await expect(page.locator('[data-leaderboard-state="offline"]')).toBeVisible();
  await shot(player, "20-daily-offline");
  await page.getByRole("button", { name: "Play today's board" }).click();
  await playToGameOver(player);
  await expect(page.getByTestId("daily-submit-note")).toContainText("when you are back online");
  await shot(player, "21-daily-result-offline-queued");
  await resultDialog(page).getByRole("button", { name: "Home" }).click();

  // Back online: the queued result is sent and the board shows it.
  await context.setOffline(false);
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("online"));
    window.dispatchEvent(new Event("focus"));
  });
  await page.reload();
  await page.getByRole("button", { name: /^Daily Drop/ }).click();
  await expect(page.locator('[data-leaderboard-state="ready"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-me="true"]')).toHaveCount(1);
});
