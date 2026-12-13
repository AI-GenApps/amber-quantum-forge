import { expect, test } from "@playwright/test";
import { centreOf } from "./helpers";
import {
  evidence,
  resetApi,
  seedGuest,
  seedProfile,
  setApiDown,
  turnOnline,
} from "./online-helpers";

test.beforeEach(async () => {
  await resetApi();
});

test("the whole game works with the network cut off from the start, even when online is configured", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  const blocked: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Only the app's own origin is reachable: no API, no Firebase, nothing else.
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "http://127.0.0.1:4038") return route.continue();
    blocked.push(url.origin);
    return route.abort("internetdisconnected");
  });
  await seedProfile(page, {});
  await page.goto("/");
  await expect(page.getByTestId("brand")).toBeVisible();

  // A game starts and is playable.
  await page.getByTestId("tile-klondike").click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByTestId("table")).toBeVisible();
  const stock = await centreOf(page, "[data-slot=stock]");
  await page.mouse.click(stock.x, stock.y);
  await expect(page.getByTestId("moves")).toHaveText("1");
  await page.screenshot({ path: evidence("offline-game.png") });
  // Nothing reached for the network while online features were off.
  expect(blocked).toEqual([]);
  await page.goto("/");

  // The online screens fail calmly and never block anything.
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Online account and cloud save" }).click();
  await page.getByRole("button", { name: "Turn on online features" }).click();
  await expect(page.getByTestId("account-error")).toBeVisible();
  expect(blocked.length).toBeGreaterThan(0);
  await page.screenshot({ path: evidence("offline-account.png") });
  await page.getByTestId("back").click();
  await page.getByTestId("back").click();
  await expect(page.getByTestId("brand")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a player who turned online on keeps playing and sees the leaderboard offline state", async ({
  page,
  context,
}) => {
  await seedGuest(page, "e2e-offline-1");
  await seedProfile(page, {});
  await page.goto("/");
  await turnOnline(page);
  await expect(page.getByTestId("sync-status")).toContainText(/Synced|Not synced/);

  await context.setOffline(true);
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByTestId("sync-status")).toHaveAttribute("data-phase", "offline");
  await expect(page.getByTestId("sync-status")).toContainText("safe on this device");

  await page.getByRole("button", { name: "Open the leaderboards" }).click();
  await expect(page.getByTestId("board-offline")).toBeVisible();
  await page.screenshot({ path: evidence("offline-leaderboard.png") });

  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("board")).toBeVisible();
  await expect(page.getByTestId("board-empty")).toBeVisible();

  // The server being down (not the network) is just as harmless.
  await setApiDown(true);
  await page.getByRole("radio", { name: "Spider" }).click();
  await expect(page.getByTestId("board-error")).toBeVisible();
  await setApiDown(false);
});
