import { expect, type Page, test } from "@playwright/test";
import { button, create, enter } from "./group-helpers";

async function capture(page: Page, name: string) {
  if (process.env.SEARCH_CAPTURES)
    await page.screenshot({ path: process.env.SEARCH_CAPTURES + "/" + name + ".png" });
}

test("search, clear, open and remove games on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const search = button(page, "Search games");
  await expect(search).toBeVisible();
  await capture(page, "home");
  await search.click();
  const input = page.getByRole("searchbox");
  await expect(input).toBeFocused();
  await expect(page.getByText("Suggested games")).toBeVisible();
  await capture(page, "empty");
  await input.fill("not a game");
  await expect(page.getByRole("dialog")).toContainText("No games match “not a game”");
  await capture(page, "none");
  await button(page, "Clear search").click();
  await expect(input).toBeFocused();
  await input.fill("tic tac");
  await expect(page.locator("mark").first()).toHaveText("Tic Tac");
  await capture(page, "results");
  await page.getByRole("button", { name: /^Tic Tac Toe ·/ }).click();
  await expect(page.getByTestId("pregame-title")).toHaveText("Tic Tac Toe");
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(search).toBeFocused();
  await search.click();
  await button(page, "Remove Tic Tac Toe").click();
  await expect(page.getByText("Recent games")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();
  await expect(page).toHaveURL(/\/$/);
  await page.setViewportSize({ width: 568, height: 320 });
  const screen = page.locator(".wg-screen.home");
  await screen.evaluate((el) => {
    el.scrollTop = 500;
  });
  await expect(search).toBeInViewport();
  const bounds = await search.boundingBox();
  if (!bounds) throw Error("Missing sticky search button");
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await input.fill("chess");
  await page.goBack();
  await expect(search).toBeFocused();
  await expect(screen).toHaveJSProperty("scrollTop", 500);
  await page.goto("/search");
  await expect(input).toHaveValue("chess");
  await button(page, "Back").click();
  await expect(page).toHaveURL(/\/$/);
});

test("room search respects Back, guest suggestions and host selection", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: { width: 320, height: 568 } });
  const link = await create(host);
  await enter(host, guest, link);
  const search = button(host, "Search games");
  await expect(search).toBeVisible();
  await capture(host, "lobby");
  await search.click();
  await host.getByRole("searchbox").fill("chess");
  await host.goBack();
  await expect(search).toBeFocused();
  await host.goForward();
  await expect(host.getByRole("searchbox")).toHaveValue("chess");
  await host.goBack();
  await expect(search).toBeFocused();
  await expect(host).toHaveURL(/multiplayer\/lobby$/);
  await button(guest, "Search games").click();
  await guest.getByRole("searchbox").fill("chess");
  await guest.goBack();
  await expect(button(guest, "Search games")).toBeFocused();
  await guest.goForward();
  await expect(guest.getByRole("searchbox")).toHaveValue("chess");
  await button(guest, "Chess · Grid").click();
  await expect(button(host, "Play this")).toBeVisible();
  await button(guest, "Search games").click();
  await search.click();
  await host.getByRole("searchbox").fill("tic");
  await expect(host.getByRole("button", { name: /^Tic Tac Toe ·/ })).toBeVisible();
  await capture(host, "room-results");
  await host.getByRole("button", { name: /^Tic Tac Toe ·/ }).click();
  for (const p of [host, guest]) {
    await expect(button(p, "Ready")).toBeVisible();
    await expect(p.getByRole("searchbox")).toHaveCount(0);
    await expect(p.getByRole("heading", { name: "Tic Tac Toe" })).toBeVisible();
    await button(p, "Ready").click();
  }
  for (const p of [host, guest]) {
    await expect(p).toHaveURL(/multiplayer\/play\/tic-tac-toe$/);
  }
  await guest.close();
});

test("Back keeps the solo picker open and group results only include playable games", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  const third = await browser.newPage();
  const link = await create(host);
  await button(host, "Pick a game").click();
  await button(host, "Search games").click();
  await expect(host.getByRole("searchbox")).toBeFocused();
  await host.goBack();
  await expect(button(host, "Search games")).toBeFocused();
  await button(host, "Done").click();
  await enter(host, guest, link);
  await expect(host.getByText("105 games for 2")).toBeVisible();
  await button(guest, "Search games").click();
  await guest.getByRole("searchbox").fill("chess");
  await expect(button(guest, "Chess · Grid")).toBeVisible();
  await enter(host, third, link);
  await expect(host.getByText("2 games for 3")).toBeVisible();
  await expect(guest.getByRole("dialog")).toContainText("No games match “chess”");
  await expect(guest.locator(".search-game")).toHaveCount(2);
  await expect(button(guest, "Chess · Grid")).toHaveCount(0);
  await guest.close();
  await third.close();
});

test("unusable queries give no results and accents match base letters", async ({ page }) => {
  await page.goto("/search");
  for (const query of ["!!!", "棋"]) {
    await page.getByRole("searchbox").fill(query);
    await expect(page.getByRole("dialog")).toContainText("No games match “" + query + "”");
  }
  await page.getByRole("searchbox").fill("chéss");
  await expect(page.locator("mark").first()).toHaveText("Chess");
});

for (const mode of ["retry", "reopen", "online", "stale"]) {
  test("recovers a failed search download via " + mode, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let failures = mode === "stale" ? 2 : 1;
    await page.route(/\/SearchResults-[^/]+\.js(\?.*)?$/, (route) => {
      if (failures-- <= 0) return route.continue();
      return mode === "stale" ? route.fulfill({ status: 404 }) : route.abort();
    });
    await page.goto("/");
    await button(page, "Search games").click();
    const input = page.getByRole("searchbox");
    await input.fill("chess");
    await expect(page.getByRole("alert")).toContainText("Couldn’t load search");
    if (mode === "reopen") {
      await button(page, "Back").click();
      await expect(page).toHaveURL(/\/$/);
      await button(page, "Search games").click();
      await input.fill("chess");
    } else if (mode === "online")
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
    else await button(page, "Retry").click();
    if (mode === "stale") await button(page, "Reload").click();
    await expect(button(page, "Chess · Grid")).toBeVisible();
    expect(errors).toEqual([]);
  });
}
