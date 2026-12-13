import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { type Input, type Policy, playBot, readSnapshot } from "./bot";
import {
  isPhone,
  newPlayer,
  openHome,
  resetServer,
  screen,
  shot,
  stat,
  waitForApi,
} from "./helpers";

test("the daily board plays once, submits and appears on the leaderboard", async ({
  browser,
}, testInfo) => {
  await resetServer();
  const input: Input = isPhone(testInfo) ? "swipe" : "keyboard";
  const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
  await openHome(page);
  await expect(page.getByText("Today's board is waiting")).toBeVisible();

  await page.locator("[data-daily-card]").click();
  const daily = screen(page, "daily");
  await expect(daily).toBeVisible();
  const date = (await page.locator("[data-daily-date]").textContent()) ?? "";
  expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await expect(page.locator("[data-leaderboard-state]")).toHaveAttribute(
    "data-leaderboard-state",
    "empty",
  );
  await shot(page, testInfo, "06-daily-before");

  await page.getByRole("button", { name: "Play today's board" }).click();
  await expect(screen(page, "game")).toHaveAttribute("data-mode", "daily");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(date);
  // One attempt, no undo on the daily board.
  await expect(page.getByRole("button", { name: /^Undo/ })).toBeDisabled();
  await playBot(page, { input, swipes: 6 });
  await shot(page, testInfo, "06b-daily-playing");

  // The whole run goes to the server, which replays it with the same rules.
  const submitted = waitForApi(page, "POST", "/daily");
  const report = await playBot(page, { input });
  expect(report.last.over).toBe(true);
  await expect(page.getByRole("dialog")).toContainText("Daily Tide banked");
  await shot(page, testInfo, "06c-daily-result");
  const response = await submitted;
  expect(((await response.json()) as { accepted?: boolean }).accepted).not.toBe(false);

  await page.getByRole("button", { name: "Daily Tide" }).click();
  await expect(daily).toBeVisible();
  const score = report.last.score.toLocaleString("en-US");
  await expect(page.locator('[data-daily-status="done"]')).toContainText(score);
  await expect(page.getByRole("button", { name: "Played today" })).toBeDisabled();
  const mine = page.locator('[data-leaderboard-rank][data-me="true"]');
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText(`${report.last.score}`);
  await expect(mine).toContainText("You");
  await expect(page.locator('[data-sync-badge="synced"]')).toBeVisible();
  await expect(page.locator('[data-streak="current"]')).toHaveText("1");
  await shot(page, testInfo, "06d-daily-leaderboard");

  // Today's board cannot be played twice, not even by reloading.
  await page.reload();
  await page.locator("[data-daily-card]").click();
  await expect(page.getByRole("button", { name: "Played today" })).toBeDisabled();
  await expect(page.locator('[data-leaderboard-rank][data-me="true"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByText(`Banked ${score} points today`)).toBeVisible();
  await page.getByRole("button", { name: "Statistics" }).click();
  await expect(stat(page, "dailies")).toHaveText("1");
  await context.close();
});

test("an unfinished daily board resumes after a reload", async ({ browser }, testInfo) => {
  await resetServer();
  const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
  await openHome(page);
  await page.locator("[data-daily-card]").click();
  await page.getByRole("button", { name: "Play today's board" }).click();
  const report = await playBot(page, { input: "keyboard", swipes: 18 });
  const before = report.last;
  await page.reload();
  await expect(page.getByText("Pick up today's board")).toBeVisible();
  await page.locator("[data-daily-card]").click();
  await expect(page.locator('[data-daily-status="inProgress"]')).toContainText(
    `${before.swipes} swipes`,
  );
  await page.getByRole("button", { name: "Continue today's board" }).click();
  await expect(stat(page, "swipes")).toHaveText(String(before.swipes));
  const after = await readSnapshot(page);
  expect(after.cells).toEqual(before.cells);
  expect(after.score).toBe(before.score);
  await context.close();
});

test("two players on the same board are ranked by score", async ({ browser }, testInfo) => {
  await resetServer();
  const scores: number[] = [];
  const policies: Policy[] = ["lookahead", "naive"];
  let shown: Page | null = null;
  for (const policy of policies) {
    const { page, context } = await newPlayer(browser, testInfo, { reducedMotion: true });
    await openHome(page);
    await page.locator("[data-daily-card]").click();
    await page.getByRole("button", { name: "Play today's board" }).click();
    const submitted = waitForApi(page, "POST", "/daily");
    const report = await playBot(page, { input: "keyboard", policy });
    await submitted;
    scores.push(report.last.score);
    await page.getByRole("button", { name: "Daily Tide" }).click();
    await expect(page.locator('[data-leaderboard-rank][data-me="true"]')).toHaveCount(1);
    if (policy === "naive") {
      shown = page;
      const rows = page.locator("[data-leaderboard-rank]");
      await expect(rows).toHaveCount(2);
      // The better run is first, this (weaker) player is second.
      await expect(rows.nth(0)).toHaveAttribute("data-me", "false");
      await expect(rows.nth(1)).toHaveAttribute("data-me", "true");
      await expect(rows.nth(0)).toContainText(`${scores[0]}`);
      await expect(rows.nth(1)).toContainText(`${scores[1]}`);
      await shot(page, testInfo, "06e-daily-leaderboard-two-players");
    } else {
      await context.close();
    }
  }
  expect(scores[0]).toBeGreaterThan(scores[1] as number);
  await shown?.context().close();
});
