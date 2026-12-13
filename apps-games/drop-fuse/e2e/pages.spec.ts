import {
  back,
  expect,
  freshUid,
  goHomeTool,
  launch,
  openHome,
  play,
  screen,
  shot,
  startClassic,
  test,
} from "./helpers";

test("statistics, how to play and credits are reachable from home and from the game", async ({
  browser,
}, info) => {
  const player = await launch(browser, info, {
    uid: freshUid("pages"),
    seed: 5,
    reducedMotion: true,
  });
  const { page } = player;
  await openHome(player);

  await goHomeTool(page, "Statistics");
  await expect(screen(page, "stats")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Statistics" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tier ladder" })).toBeVisible();
  await shot(player, "26-stats-empty");
  await back(page);

  await goHomeTool(page, "How to play");
  await expect(screen(page, "howto")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tap a column" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Chain reactions" })).toBeVisible();
  await shot(player, "27-howto");
  await page.locator(".df-ladder").scrollIntoViewIfNeeded();
  await page.getByText("Scoring:").scrollIntoViewIfNeeded();
  await shot(player, "28-howto-ladder");
  await back(page);

  await goHomeTool(page, "Credits");
  await expect(screen(page, "credits")).toBeVisible();
  await expect(page.getByText("Made by W3Dev.")).toBeVisible();
  await shot(player, "29-credits");
  await back(page);

  // From the pause menu of a running game: how to play opens and Back returns to the board.
  await startClassic(player);
  await play(player, "build", 8);
  await page.getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "Paused" });
  await expect(menu).toBeVisible();
  await shot(player, "30-game-menu");
  await menu.getByRole("button", { name: "How to play" }).click();
  await expect(screen(page, "howto")).toBeVisible();
  await back(page);
  await expect(screen(page, "game")).toBeVisible();
  await expect(page.getByTestId("moves")).toHaveText("8");

  // A game still in progress is not counted yet.
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(screen(page, "home")).toBeVisible();
  await goHomeTool(page, "Statistics");
  await expect(page.locator(".df-row", { hasText: "Games played" }).locator("dd")).toHaveText("0");
});
