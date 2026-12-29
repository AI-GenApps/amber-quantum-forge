import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

async function capture(p: Page, name: string) {
  if (process.env.ROOM_SETTINGS_SHOTS)
    await p.screenshot({ path: process.env.ROOM_SETTINGS_SHOTS + "/" + name + ".png" });
}
test("members see room edits, reopen, transfer control and remove the former host", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await guest.addInitScript(() =>
    localStorage.setItem(
      "duo.phone.profile",
      JSON.stringify({ name: "Rowan", avatar: "◆", color: "mint" }),
    ),
  );
  await enter(host, guest, await create(host));
  await expect(guest.locator(".room-pair")).toBeVisible();
  await guest.reload();
  await expect(guest.locator(".room-pair")).toBeVisible();
  await host.locator(".room-title").click();
  await button(host, "Edit room").click();
  await host.getByLabel("Room name").fill(" Friday   friends ");
  await button(host, "Heart").click();
  await button(host, "lilac").click();
  await capture(host, "editor");
  await button(host, "Save").click();
  for (const p of [host, guest])
    await expect(p.locator(".room-title")).toContainText("Friday friends");
  await expect(button(host, "Make host")).toBeVisible();
  await capture(host, "host");
  await button(guest, "Room menu").click();
  await expect(button(guest, "My name and icon")).toBeVisible();
  for (const name of ["Edit room", "Make host", "Delete room", "Lock invite"])
    await expect(button(guest, name)).toHaveCount(0);
  await capture(guest, "guest");
  await button(guest, "My name and icon").click();
  await guest.getByLabel("My name", { exact: true }).fill("Rory");
  await button(guest, "Moon").click();
  await button(guest, "Save").click();
  await expect(button(host, "Remove Rory")).toBeVisible();
  await button(guest, "Done").click();
  await capture(guest, "lobby");
  await button(guest, "Back").click();
  await guest.getByRole("button", { name: /One Phone/ }).click();
  await expect(guest.locator(".your-open")).toContainText("Friday friends");
  await capture(guest, "your-rooms");
  await guest.locator(".your-open").click();
  await expect(guest.locator(".room-title")).toContainText("Friday friends");
  await button(host, "Make host").click();
  await expect(button(host, "Make Rory host")).toBeVisible();
  await capture(host, "make-host");
  await button(host, "Make Rory host").click();
  await expect(button(host, "Delete room")).toHaveCount(0);
  await button(host, "Done").click();
  await guest.reload();
  await expect(guest.locator(".room-title")).toContainText("Friday friends");
  await tile(guest, "poker").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await button(guest, "Start game").click();
  await expect(button(guest, "Fold")).toBeVisible();
  await button(guest, "Game menu").click();
  await expect(guest.getByRole("dialog")).toContainText("Friday friends");
  await button(guest, "Room settings").click();
  await expect(guest.getByText(/between games/)).toBeVisible();
  await expect(button(guest, "Make host")).toHaveCount(0);
  guest.once("dialog", (d) => d.accept());
  await guest.locator("[data-remove]").click();
  await expect(host.getByRole("alert")).toBeVisible();
  await guest.close();
});
test("replace link declines waiting requests and the previous code stops working", async ({
  page: host,
  browser,
}) => {
  const old = await create(host);
  const waiting = await browser.newPage();
  await waiting.goto("/");
  await waiting.getByRole("button", { name: /One Phone/ }).click();
  await waiting.getByLabel("Paste invitation link").fill(old);
  await button(waiting, "Join room").click();
  await button(waiting, "Ask to join").click();
  await expect(button(host, "Let them in")).toBeVisible();
  await host.keyboard.press("Escape");
  await button(host, "Room menu").click();
  await host.getByText("Share or replace link").click();
  await button(host, "Replace link").click();
  await expect(waiting.getByRole("alert")).toContainText("Request declined");
  const input = host.getByRole("dialog").getByLabel("Invitation link");
  await expect(input).not.toHaveValue(old);
  const fresh = await input.inputValue();
  await button(host, "Done").click();
  await enter(host, waiting, fresh);
  await expect(waiting.locator(".room-pair")).toBeVisible();
  await waiting.close();
});
test("settings fit small screens and landscape in each appearance, with offline feedback", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const theme of ["pop", "rush", "club", "puff", "byte"]) {
    await page.goto("/settings/appearance");
    await page
      .locator(".samples button")
      .filter({ hasText: new RegExp(theme, "i") })
      .click();
    await button(page, "Apply").click();
    await expect(page.locator("html")).toHaveAttribute("data-duo-theme", theme);
    await expect(button(page, "Apply")).toBeEnabled();
    await create(page);
    await button(page, "Room menu").click();
    const dialog = page.getByRole("dialog", { name: "Room settings" });
    await expect(button(page, "Edit room")).toBeVisible();
    for (const size of [
      { width: 320, height: 568 },
      { width: 568, height: 320 },
    ]) {
      await page.setViewportSize(size);
      expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await button(page, "Edit room").click();
      const editor = page.getByRole("dialog", { name: "Edit room" });
      await expect(editor).toBeVisible();
      expect(await editor.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await page.getByLabel("Room name").fill("👩🏽‍🚀".repeat(25));
      await button(page, "Save").click();
      await expect(editor).toContainText("Use up to 24");
      await page.keyboard.press("Escape");
      await expect(editor).toHaveCount(0);
      await expect(dialog).toBeVisible();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    if (theme === "byte") {
      await page.context().setOffline(true);
      await expect(dialog).toContainText("Reconnect to change room settings");
      await expect(button(page, "Edit room")).toBeDisabled();
      await page.context().setOffline(false);
    }
  }
});
