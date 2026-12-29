import { expect, test } from "@playwright/test";

test("Chess is isolated on a cold deep link and reloads the position paused", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await page.goto("/games/chess/play/local");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
    timeout: 12000,
  });
  const red = page.getByTestId("chs-p1");
  await page.getByTestId("chs-key-p1-e2").dispatchEvent("click");
  await page.getByTestId("chs-key-p1-e4").dispatchEvent("click");
  await expect(red).toHaveAttribute("data-plies", "2");
  const bytes = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .reduce(
        (n, r) =>
          n + (r.name.endsWith(".js") && "encodedBodySize" in r ? Number(r.encodedBodySize) : 0),
        0,
      ),
  );
  console.log("Chess compressed JS", bytes);
  expect(bytes).toBeLessThan(102400);
  expect(
    requests.filter((path) =>
      /posthog|qrcode|jsqr|online-|party-|\.webp|\/api\/duo|\/(?!74-chess)\d+-[a-z]/i.test(path),
    ),
  ).toEqual([]);
  await page.reload();
  await expect(red).toHaveAttribute("data-plies", "2");
  await expect(page.getByTestId("overlay-p1")).toHaveAttribute("data-kind", "paused");
  await page.getByTestId("overlay-p1").getByText("Resume").click();
  await expect(red).toHaveAttribute("data-turn", "p2");
});
test("cards, history and private search state", async ({ page }) => {
  await page.goto("/games/chess");
  await expect(page.getByTestId("pregame-title")).toHaveText("Chess");
  await page.getByText("How to play", { exact: true }).click();
  await expect(page).toHaveURL(/chess\/how-to$/);
  await page.goBack();
  await expect(page.getByTestId("start")).toBeVisible();
  await page.goForward();
  await expect(page.getByText("Got it")).toBeVisible();
  await page.goto("/games/unknown");
  await page.getByRole("button", { name: "Search games" }).click();
  await expect(page.getByTestId("catalog-search")).toBeFocused();
  await page.getByTestId("catalog-search").fill("chess");
  await expect(page).toHaveURL(/\/search$/);
  await page.reload();
  await expect(page.getByTestId("catalog-search")).toHaveValue("chess");
  expect(await page.evaluate(() => JSON.stringify(history.state))).not.toContain("chess");
});
test("routes validate tabs, expired rooms, and paused realtime bot checkpoints", async ({
  page,
}) => {
  for (const path of [
    "settings",
    "scores",
    "favourites",
    "category/gt",
    "multiplayer",
    "multiplayer/create",
    "multiplayer/join",
  ]) {
    await page.goto("/" + path);
    await expect(page.locator("#app button").first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/" + path);
  }
  await page.goto("/multiplayer/lobby");
  await expect(page.getByRole("alert")).toContainText("no longer available");
  await page.goto("/games/palm-slap/play/bot");
  await expect(page.getByTestId("match")).toHaveAttribute("data-mode", "bot");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
    timeout: 9000,
  });
  await page.reload();
  await expect(page.getByTestId("overlay-p1")).toHaveAttribute("data-kind", "paused");
});
