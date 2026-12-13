import { expect, test } from "@playwright/test";
import { klondikeOptions, recordGame } from "@web-games/solitaire-core";
import { evidence, resetApi, seedGuest, seedProfile, turnOnline } from "./online-helpers";

test.beforeEach(async () => {
  await resetApi();
});

const stats = () => {
  let map = {};
  for (let index = 0; index < 5; index++) {
    map = recordGame(map, {
      options: klondikeOptions(1),
      won: index < 3,
      seconds: 120,
      moves: 100,
      score: 900,
    });
  }
  return map;
};

test("progress made on one device appears on another device of the same account", async ({
  browser,
}) => {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seedGuest(phone, "e2e-sync-one");
  await seedProfile(phone, { stats: stats() });
  await phone.goto("/");
  await turnOnline(phone);
  await expect(phone.getByTestId("sync-status")).toContainText(/Synced/);
  await phone.screenshot({ path: evidence("account-synced.png") });

  const laptop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await seedGuest(laptop, "e2e-sync-one");
  await seedProfile(laptop, {});
  await laptop.goto("/");
  await turnOnline(laptop);
  await expect(laptop.getByTestId("sync-status")).toContainText(/Synced/);
  await laptop.getByTestId("back").click();
  await laptop.getByTestId("back").click();
  await laptop.getByRole("button", { name: "Statistics" }).click();
  await expect(laptop.locator(".stats-grid").first()).toContainText("5");
  await laptop.screenshot({ path: evidence("second-device-stats.png") });
  await phone.close();
  await laptop.close();
});

test("deleting the account removes the cloud copy and the game stays playable", async ({
  page,
}) => {
  await seedGuest(page, "e2e-delete-one");
  await seedProfile(page, { stats: stats() });
  await page.goto("/");
  await turnOnline(page);
  await expect(page.getByTestId("sync-status")).toContainText(/Synced/);

  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("button", { name: "Turn on online features" })).toBeVisible();
  await page.screenshot({ path: evidence("account-deleted.png") });

  // A new guest starts empty on the server, while the games on the device are untouched.
  await page.getByTestId("back").click();
  await page.getByTestId("back").click();
  await page.getByRole("button", { name: "Statistics" }).click();
  await expect(page.locator(".stats-grid").first()).toContainText("5");
  await page.getByTestId("back").click();
  await page.getByTestId("tile-klondike").click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByTestId("table")).toBeVisible();
});
