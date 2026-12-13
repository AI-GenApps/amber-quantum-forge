import {
  expect,
  freshUid,
  launch,
  openHome,
  type Player,
  play,
  playToGameOver,
  resetServer,
  resultDialog,
  screen,
  shot,
  test,
} from "./helpers";

const openDaily = async (player: Player): Promise<void> => {
  await player.page.getByRole("button", { name: /^Daily Drop/ }).click();
  await expect(screen(player.page, "daily")).toBeVisible();
};

test("the daily board plays once, submits, and shows up on the leaderboard", async ({
  browser,
}, info) => {
  await resetServer();
  const ana = await launch(browser, info, { uid: freshUid("ana"), reducedMotion: true });
  const ben = await launch(browser, info, { uid: freshUid("ben"), reducedMotion: true });
  await openHome(ana);
  await openHome(ben);

  // Before anyone played: the date, the empty board and the play button.
  await openDaily(ana);
  await expect(ana.page.getByTestId("daily-date")).toContainText("Board of 20");
  await expect(ana.page.locator('[data-leaderboard-state="empty"]')).toBeVisible();
  await shot(ana, "11-daily-before");

  // Ana plays today's board to its end.
  await ana.page.getByRole("button", { name: "Play today's board" }).click();
  await expect(screen(ana.page, "game")).toBeVisible();
  await expect(ana.page.getByRole("heading", { name: "Daily Drop" })).toBeVisible();
  await play(ana, "build", 10);
  await shot(ana, "12-daily-midplay");
  const anaMoves = 10 + (await playToGameOver(ana));
  expect(anaMoves).toBeGreaterThan(10);
  const result = resultDialog(ana.page);
  await expect(result).toContainText("Daily result");
  await expect(ana.page.getByTestId("daily-submit-note")).toContainText("Rank 1");
  await shot(ana, "13-daily-result");
  const anaScore = Number(
    (await result.locator(".df-stat", { hasText: "Score" }).locator("dd").innerText()).trim(),
  );
  await result.getByRole("button", { name: "Home" }).click();
  await expect(screen(ana.page, "home")).toBeVisible();

  // Ben plays the very same board with a different plan and lands on the same leaderboard.
  await openDaily(ben);
  await ben.page.getByRole("button", { name: "Play today's board" }).click();
  await playToGameOver(ben);
  await expect(ben.page.getByTestId("daily-submit-note")).toContainText("Rank");
  await resultDialog(ben.page).getByRole("button", { name: "Home" }).click();

  // The daily screen of Ana: played once, no second attempt, leaderboard with both players.
  await openDaily(ana);
  await expect(ana.page.getByTestId("daily-done")).toContainText(`You scored ${anaScore}`);
  await expect(ana.page.getByRole("button", { name: /Play today's board|Resume/ })).toHaveCount(0);
  const rows = ana.page.locator("[data-leaderboard-rank]");
  await expect(rows).toHaveCount(2);
  await expect(ana.page.locator('[data-me="true"]')).toHaveCount(1);
  const scores = await rows.locator(".ao-board-score").allInnerTexts();
  expect(scores.map(Number)).toEqual([...scores.map(Number)].sort((a, b) => b - a));
  expect(scores.map(Number)).toContain(anaScore);
  await shot(ana, "14-daily-leaderboard");

  // Home reflects it too, and the streak starts.
  await ana.page.getByRole("button", { name: "Go back" }).click();
  await expect(ana.page.getByRole("button", { name: /^Daily Drop/ })).toContainText(
    `Done today: ${anaScore} points`,
  );
  await expect(ana.page.getByText("1 day streak")).toBeVisible();
});

test("a finished daily stays finished after a reload", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("once"), reducedMotion: true });
  await openHome(player);
  await openDaily(player);
  await player.page.getByRole("button", { name: "Play today's board" }).click();
  await playToGameOver(player);
  await resultDialog(player.page).getByRole("button", { name: "Home" }).click();
  await player.page.reload();
  await expect(screen(player.page, "home")).toBeVisible();
  await openDaily(player);
  await expect(player.page.getByTestId("daily-done")).toBeVisible();
  await expect(player.page.getByRole("button", { name: "Play today's board" })).toHaveCount(0);
});
