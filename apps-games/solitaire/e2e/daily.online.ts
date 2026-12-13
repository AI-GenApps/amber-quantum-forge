import { expect, type Page, test } from "@playwright/test";
import {
  evidence,
  nearlyWonDaily,
  resetApi,
  seedGuest,
  seedProfile,
  setApiDown,
  today,
  turnOnline,
} from "./online-helpers";

test.beforeEach(async () => {
  await resetApi();
});

const finishDeal = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("table")).toBeVisible();
  await page.locator("[data-testid=control-auto]:visible").first().click();
  await expect(page.getByTestId("win-moves")).toBeVisible({ timeout: 30_000 });
};

const openLeaderboard = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Online account and cloud save" }).click();
  await page.getByRole("button", { name: "Open the leaderboards" }).click();
};

test("a daily win goes to the leaderboard with its rank, and a second player ranks below", async ({
  browser,
}) => {
  const first = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seedGuest(first, "e2e-board-one");
  await seedProfile(first, { games: nearlyWonDaily().games });
  await first.goto("/");
  await turnOnline(first);
  await first.getByTestId("back").click();
  await first.getByTestId("back").click();
  await finishDeal(first);
  await expect(first.getByTestId("daily-rank")).toContainText("Leaderboard rank 1");
  await first.screenshot({ path: evidence("daily-win-rank.png") });

  // A second guest wins the same deal; the server ranks by moves, then time (ties: earlier first).
  const second = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await seedGuest(second, "e2e-board-two");
  await seedProfile(second, { games: nearlyWonDaily().games });
  await second.goto("/");
  await turnOnline(second);
  await second.getByTestId("back").click();
  await second.getByTestId("back").click();
  await finishDeal(second);
  await expect(second.getByTestId("daily-rank")).toContainText("Leaderboard rank 2");

  await first.getByRole("button", { name: "Home", exact: true }).click();
  await openLeaderboard(first);
  await expect(first.getByTestId("board-row")).toHaveCount(2);
  await expect(first.getByTestId("board-total")).toContainText("2 players");
  await expect(first.locator(".board-row--you")).toContainText("(you)");
  await first.screenshot({ path: evidence("leaderboard-390.png") });
  await second.getByRole("button", { name: "Home", exact: true }).click();
  await openLeaderboard(second);
  await expect(second.getByTestId("board-row")).toHaveCount(2);
  await second.screenshot({ path: evidence("leaderboard-1280.png") });
  await first.close();
  await second.close();
});

test("a win made while the server is unreachable is queued, kept across a reload and sent later", async ({
  page,
}) => {
  await seedGuest(page, "e2e-queue-one");
  await seedProfile(page, { games: nearlyWonDaily().games });
  await page.goto("/");
  await turnOnline(page);
  await page.getByTestId("back").click();
  await page.getByTestId("back").click();

  await setApiDown(true);
  await finishDeal(page);
  await expect(page.getByTestId("daily-queued")).toContainText("sent when you are online");
  await page.screenshot({ path: evidence("daily-win-queued.png") });

  await page.reload();
  await expect(page.getByTestId("brand")).toBeVisible();
  await setApiDown(false);
  await openLeaderboard(page);
  await expect(page.getByTestId("board-queued")).toBeVisible();
  await page.getByRole("button", { name: "Send now" }).click();
  await expect(page.getByTestId("board-queued")).toHaveCount(0);
  await expect(page.getByTestId("board-row")).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator(".board-row--you")).toContainText("(you)");
  expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});
