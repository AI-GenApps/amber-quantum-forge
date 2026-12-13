import type { Page } from "@playwright/test";
import { type Input, type Policy, playBot, readSnapshot } from "./bot";
import {
  entry,
  expect,
  hud,
  isPhone,
  newPlayer,
  openHome,
  resetServer,
  screen,
  shot,
  stat,
  test,
  waitForApi,
} from "./helpers";

const leaderboardMe = (page: Page) => page.locator('[data-leaderboard-rank][data-me="true"]');

test("the daily board plays once, submits and appears on the leaderboard", async ({
  browser,
}, testInfo) => {
  await resetServer();
  const input: Input = isPhone(testInfo) ? "swipe" : "keyboard";
  const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
  await openHome(page);
  await expect(entry(page, "daily")).toContainText("Today's board is waiting");

  await entry(page, "daily").click();
  const daily = screen(page, "daily");
  await expect(daily).toBeVisible();
  const date = (await page.locator("[data-daily-date]").getAttribute("data-daily-date")) ?? "";
  expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await expect(page.locator("[data-leaderboard-state]")).toHaveAttribute(
    "data-leaderboard-state",
    "empty",
  );
  await shot(page, testInfo, "11-daily-before");

  await page.getByRole("button", { name: "Play today's board" }).click();
  await expect(screen(page, "game")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Daily forge");
  // One attempt, no undo on the daily board.
  await expect(page.getByRole("button", { name: /^No undo/ })).toBeDisabled();
  await playBot(page, { input, policy: "naive", moves: 12 });
  await page.waitForTimeout(300);
  await shot(page, testInfo, "11b-daily-playing");

  // The whole run goes to the server, which replays it with the same rules.
  const submitted = waitForApi(page, "POST", "/daily");
  const report = await playBot(page, { input, policy: "naive" });
  expect(report.last.over).toBe(true);
  await expect(page.getByRole("dialog")).toContainText("Daily forge complete");
  await expect(page.getByRole("dialog")).toContainText("Come back tomorrow");
  await shot(page, testInfo, "11c-daily-result");
  const response = await submitted;
  expect(((await response.json()) as { accepted?: boolean }).accepted).not.toBe(false);

  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(entry(page, "daily")).toContainText(`Done: ${report.last.score} points`);
  await entry(page, "daily").click();
  await expect(daily).toBeVisible();
  await expect(page.locator('[data-daily-status="finished"]')).toContainText(
    `${report.last.score} points`,
  );
  await expect(page.getByRole("button", { name: "Play today's board" })).toHaveCount(0);
  const mine = leaderboardMe(page);
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText(`${report.last.score}`);
  await expect(mine).toContainText("You");
  await expect(page.locator('[data-daily-row="streak"] dd')).toHaveText("1");
  await shot(page, testInfo, "11d-daily-leaderboard");

  // Today's board cannot be played twice, not even by reloading.
  await page.reload();
  await entry(page, "daily").click();
  await expect(page.getByRole("button", { name: "Play today's board" })).toHaveCount(0);
  await expect(leaderboardMe(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Back" }).click();
  await entry(page, "stats").click();
  await expect(stat(page, "games")).toHaveText("1");
  await context.close();
});

test("an unfinished daily board resumes after a reload", async ({ browser }, testInfo) => {
  await resetServer();
  const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
  await openHome(page);
  await entry(page, "daily").click();
  await page.getByRole("button", { name: "Play today's board" }).click();
  const report = await playBot(page, { input: "keyboard", moves: 18 });
  const before = report.last;
  await page.reload();
  await expect(entry(page, "daily")).toContainText("In progress");
  await entry(page, "daily").click();
  await page.getByRole("button", { name: "Resume today's board" }).click();
  await expect(hud(page, "moves")).toHaveText(String(before.moves));
  const after = await readSnapshot(page);
  expect(after.cells).toEqual(before.cells);
  expect(after.score).toBe(before.score);
  await context.close();
});

test("two players on the same board are ranked by score", async ({ browser }, testInfo) => {
  await resetServer();
  const scores: number[] = [];
  // Two different players on the same board. The server only takes finished boards.
  const policies: Policy[] = ["naive", "weak"];
  let shown: Page | null = null;
  for (const [index, policy] of policies.entries()) {
    const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
    await openHome(page);
    await entry(page, "daily").click();
    await page.getByRole("button", { name: "Play today's board" }).click();
    const submitted = waitForApi(page, "POST", "/daily");
    const report = await playBot(page, { input: "keyboard", policy });
    expect(report.last.over).toBe(true);
    await submitted;
    scores.push(report.last.score);
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await entry(page, "daily").click();
    await expect(leaderboardMe(page)).toHaveCount(1);
    if (index === policies.length - 1) {
      shown = page;
      // The same board gives different scores to different players.
      expect(new Set(scores).size).toBe(2);
      const rows = page.locator("[data-leaderboard-rank]");
      await expect(rows).toHaveCount(2);
      const first = (scores[0] as number) > (scores[1] as number) ? 0 : 1;
      // The better run is first; this player is first only when it scored more than the other.
      await expect(rows.nth(0)).toContainText(`${Math.max(...scores)}`);
      await expect(rows.nth(1)).toContainText(`${Math.min(...scores)}`);
      await expect(rows.nth(first === 1 ? 0 : 1)).toHaveAttribute("data-me", "true");
      await expect(rows.nth(first)).toHaveAttribute("data-me", "false");
      await shot(page, testInfo, "11e-daily-leaderboard-two-players");
    } else {
      await context.close();
    }
  }
  await shown?.context().close();
});

test("giving up the daily board uses the attempt but is not ranked", async ({
  browser,
}, testInfo) => {
  await resetServer();
  const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
  await openHome(page);
  await entry(page, "daily").click();
  await page.getByRole("button", { name: "Play today's board" }).click();
  await playBot(page, { input: "keyboard", moves: 10 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "End this game" }).click();
  await expect(page.getByRole("dialog")).toContainText("counts as played");
  await shot(page, testInfo, "11f-daily-give-up-confirm");
  // Only boards played to the end are ranked, so a given-up board is never sent to the server.
  const submissions: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /daily/.test(new URL(request.url()).pathname)) {
      submissions.push(request.url());
    }
  });
  await page.getByRole("button", { name: "End game" }).click();
  await expect(page.locator('[data-result="ended"]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(submissions).toEqual([]);
  await page.getByRole("button", { name: "Home", exact: true }).click();

  // The attempt is used up for today and the leaderboard stays empty.
  await entry(page, "daily").click();
  await expect(page.locator('[data-daily-status="gave-up"]')).toContainText(
    "You ended today's board early.",
  );
  await expect(page.getByRole("button", { name: "Play today's board" })).toHaveCount(0);
  await expect(page.locator("[data-leaderboard-state]")).toHaveAttribute(
    "data-leaderboard-state",
    "empty",
  );
  await shot(page, testInfo, "11g-daily-gave-up");
  await context.close();
});
