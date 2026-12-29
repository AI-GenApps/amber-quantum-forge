import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

async function listedOpponent(p: Page, name: string, avatar: string) {
  const list = await p.context().newPage();
  await list.goto("/");
  await list.getByRole("button", { name: /One Phone/ }).click();
  await expect(list.locator(".your-open bdi")).toHaveText(name);
  await expect(list.locator(".your-open .phone-avatar")).toHaveText(avatar);
  await list.close();
}
async function pair(host: Page, guest: Page) {
  const link = await create(host);
  await enter(host, guest, link);
  await expect(guest.locator(".room-pair")).toBeVisible();
  await guest.reload();
  await expect(guest.locator(".room-pair")).toBeVisible();
  return link;
}
test("a Poker winner keeps their identity in Chess after host transfer", async ({
  page: host,
  browser,
}) => {
  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await pair(host, guest);
  await tile(host, "poker").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await button(host, "Start game").click();
  await button(host, "Fold").click();
  await expect(guest.locator(".match-overlay")).toContainText("You win!");
  await button(host, "Choose another game").click();
  await button(host, "Room menu").click();
  await button(host, "Make host").click();
  await button(host, "Make Star host").click();
  await expect(button(host, "Delete room")).toHaveCount(0);
  await button(host, "Done").click();
  await expect(host.locator(".room-last")).toContainText("Star won");
  await listedOpponent(host, "Star", "★");
  await listedOpponent(guest, "Sun", "☀");
  await tile(guest, "chess").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  for (const p of [host, guest]) {
    for (const reload of [false, true]) {
      if (reload) await p.reload();
      await expect(p.locator("[data-live=true]")).toBeVisible();
      const other = p.locator(".stage-player[data-me=false]");
      await expect(other.locator(".stage-label b")).toHaveText(p === host ? "Star" : "Sun");
      await expect(other.locator(".stage-avatar")).toHaveText(p === host ? "★" : "☀");
      await button(p, "Game menu").click();
      const scores = p.locator("[data-standings]");
      await scores.locator("summary").click();
      await expect(scores).toContainText(p === host ? "Star · 1 wins" : "Sun · 0 wins");
      await expect(scores).toContainText(p === host ? "Star won" : "You won");
      await button(p, "Back to game").click();
    }
  }
  await guestContext.close();
});
test("default icons follow players in settings with two and three members", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage(),
    third = await browser.newPage();
  const link = await pair(host, guest);
  for (const count of [2, 3]) {
    if (count === 3) await enter(host, third, link);
    await button(host, "Room menu").click();
    const icons = host.locator(".setting-line:has(bdi[id]) .phone-avatar");
    await expect(icons).toHaveText(["☀", "★", "☾"].slice(0, count));
    await button(host, "Done").click();
  }
  await guest.close();
  await third.close();
});
test("owner leaving preserves the successor's identity after reload", async ({
  page: host,
  browser,
}) => {
  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await pair(host, guest);
  await button(host, "Room menu").click();
  host.once("dialog", (d) => d.accept());
  await button(host, "Leave room").click();
  await expect(button(guest, "New code")).toBeVisible();
  await guest.reload();
  await button(guest, "Room menu").click();
  const owner = guest.locator(".setting-line").filter({ hasText: "Host" });
  await expect(owner).toContainText("Star");
  await expect(owner.locator(".phone-avatar")).toHaveText("★");
  await button(guest, "Done").click();
  await button(guest, "New code").click();
  const nextContext = await browser.newContext();
  const next = await nextContext.newPage();
  await enter(guest, next, await guest.getByLabel("Invitation link").inputValue());
  await expect(next.locator(".room-title")).toHaveText("You & Star");
  await listedOpponent(next, "Star", "★");
  await tile(guest, "chess").click();
  for (const p of [guest, next]) await button(p, "Ready").click();
  await expect(next.locator(".stage-player[data-me=false] .stage-label b")).toHaveText("Star");
  await expect(next.locator(".stage-player[data-me=false] .stage-avatar")).toHaveText("★");
  await nextContext.close();
  await guestContext.close();
});
test("offline settings keep navigation available", async ({ page }) => {
  await create(page);
  await button(page, "Room menu").click();
  await expect(button(page, "Edit room")).toBeVisible();
  await page.context().setOffline(true);
  await expect(button(page, "Edit room")).toBeDisabled();
  await expect(button(page, "Back to games")).toBeEnabled();
  await button(page, "Done").click();
  await button(page, "Room menu").click();
  await button(page, "Back to games").click();
  await expect(page.locator(".room-lobby")).toHaveCount(0);
});
