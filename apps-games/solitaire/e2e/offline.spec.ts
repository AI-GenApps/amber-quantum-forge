import { expect, test } from "@playwright/test";
import { centreOf, seedProfile } from "./helpers";

/// The default build has no backend and no Firebase config: online features do not exist, and the
/// game must work with every network request blocked.
test("with no online configuration the game works and shows no online entry", async ({
  page,
  context,
  baseURL,
}) => {
  const blocked: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(baseURL ?? "http://127.0.0.1:4028").origin) return route.continue();
    blocked.push(url.origin);
    return route.abort("internetdisconnected");
  });
  await seedProfile(page);
  await page.goto("/");
  await expect(page.getByTestId("brand")).toBeVisible();

  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("button", { name: "Online account and cloud save" })).toHaveCount(0);
  await page.getByTestId("back").click();

  await page.getByTestId("daily-card").click();
  await expect(page.getByRole("button", { name: "Daily leaderboards" })).toHaveCount(0);
  await page.getByTestId("back").click();

  await page.getByTestId("tile-klondike").click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByTestId("table")).toBeVisible();
  const stock = await centreOf(page, "[data-slot=stock]");
  await page.mouse.click(stock.x, stock.y);
  await expect(page.getByTestId("moves")).toHaveText("1");

  expect(blocked).toEqual([]);
  expect(errors).toEqual([]);
});
