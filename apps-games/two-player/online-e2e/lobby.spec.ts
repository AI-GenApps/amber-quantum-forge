import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test("the host and guest can review a result, suggest a replay and play again", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  const link = await create(host);
  await button(host, "Pick a game").click();
  await tile(host, "poker").click();
  await expect(host.getByText(/Change game/)).toContainText("Midnight Hold’em");
  await enter(host, guest, link);
  for (const p of [host, guest]) {
    await expect(p.getByText("Your first game starts here")).toBeVisible();
    await expect(button(p, "See history")).toHaveCount(0);
  }
  await expect(guest.getByRole("heading", { name: "Suggest a game" })).toBeVisible();
  const order = await host.locator(".room-lobby").ariaSnapshot();
  expect(order).toMatch(
    /button "Back"[\s\S]*heading "You & Star"[\s\S]*button "Room menu"[\s\S]*region "Room scores"[\s\S]*button "Play Midnight Hold’em · 2 players"[\s\S]*heading "Pick a game"[\s\S]*button "Search games"/,
  );
  await button(host, "Play Midnight Hold’em · 2 players").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await button(host, "Start game").click();
  await button(host, "Fold").click();
  await expect(guest.locator(".match-overlay")).toContainText("You win!");
  await button(host, "Choose another game").click();
  for (const p of [host, guest]) {
    await expect(p.locator(".room-score strong")).toHaveText(p === host ? "0 – 1" : "1 – 0");
    await expect(p.locator(".room-dots i")).toHaveCount(1);
    await button(p, "See history").click();
    const history = p.getByRole("dialog", { name: "Game history" });
    await expect(history).toContainText("Midnight Hold’em");
    await expect(history).toContainText(p === guest ? "You won" : "Star won");
    await expect(p).toHaveURL(/multiplayer\/standings$/);
    if (p === guest) await p.keyboard.press("Escape");
    else await p.goBack();
    await expect(history).toHaveCount(0);
    await expect(p).toHaveURL(/multiplayer\/lobby$/);
  }
  await button(guest, "Suggest Midnight Hold’em again").click();
  await expect(button(host, "Play this")).toBeVisible();
  await button(host, "Play Midnight Hold’em again").click();
  await expect(button(guest, "Ready")).toBeVisible();
  await guest.close();
});

test("secondary invitations, room menu, lock, removal and closing keep player identities", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage(),
    late = await browser.newPage();
  await guest.addInitScript(() =>
    localStorage.setItem(
      "duo.phone.profile",
      JSON.stringify({ name: "WillowMoonlightRiver", avatar: "★", color: "gold" }),
    ),
  );
  const link = await create(host);
  await enter(host, guest, link);
  await expect(host.getByRole("heading", { name: "You & WillowMoonlightRiver" })).toBeVisible();
  await button(host, "Room menu").click();
  await button(host, "Lock invite").click();
  await button(host, "Invite another player").click();
  await button(host, "New code").click();
  // The old link stays on screen until the server answers.
  await expect(host.getByLabel("Invitation link")).not.toHaveValue(link);
  const fresh = await host.getByLabel("Invitation link").inputValue();
  await enter(host, late, fresh);
  await expect(host.locator(".room-ranking li")).toHaveCount(3);
  await button(host, "Room menu").click();
  host.once("dialog", (dialog) => dialog.accept());
  await button(host, "Remove WillowMoonlightRiver").click();
  await expect(guest.getByRole("alert")).toBeVisible();
  await expect(host.locator(".room-pair")).toBeVisible();
  await button(host, "Room menu").click();
  host.once("dialog", (dialog) => dialog.accept());
  await button(host, "Close room").click();
  await expect(late.getByRole("alert")).toContainText("Host left");
  await guest.close();
  await late.close();
});

test("the solo invite shares the displayed link and hides expired codes", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      value: async ({ url }: ShareData) => Reflect.set(window, "shared", url),
    });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => Reflect.set(window, "copied", text) },
    });
  });
  const link = await create(page);
  await button(page, "Copy link").click();
  await button(page, "Share").click();
  expect(
    await page.evaluate(() => [Reflect.get(window, "shared"), Reflect.get(window, "copied")]),
  ).toEqual([link, link]);
  await page.evaluate(() => {
    const now = Date.now();
    Date.now = () => now + 180000;
  });
  await expect(page.getByText("Code locked or expired")).toBeVisible();
  await expect(page.getByLabel("Invitation link")).toHaveCount(0);
  await expect(page.getByAltText("Scan to join the room")).toHaveCount(0);
  await expect(button(page, "New code")).toBeEnabled();
});

test("profile names keep the text colour with sky and gold icons", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.getByRole("button", { name: /One Phone/ }).click();
  await page.getByText("Edit profile", { exact: false }).click();
  await page.getByLabel("Player name").fill("WillowMoonlightRiver");
  const summary = page.locator(".phone-profile summary");
  const name = summary.locator("bdi");
  for (const colour of ["sky", "gold"]) {
    await button(page, colour).click();
    await expect(name).toHaveText("WillowMoonlightRiver");
    await expect(name).toHaveCSS(
      "color",
      await summary.evaluate((el) => getComputedStyle(el).color),
    );
    await expect(summary.locator(".phone-avatar")).toHaveCSS(
      "background-color",
      colour === "sky" ? "rgb(97, 209, 255)" : "rgb(255, 188, 71)",
    );
  }
  expect(
    await page.locator(".phone-profile").evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
});
