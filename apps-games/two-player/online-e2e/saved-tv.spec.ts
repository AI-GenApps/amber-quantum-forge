import "./tv-display";
import { expect, type Page, test } from "@playwright/test";
import jsQR from "jsqr";
import { button, create, enter, tile } from "./group-helpers";

import { capture } from "./tv-capture";

async function connect(tv: Page, p: Page) {
  await tv.setViewportSize({ width: 1280, height: 720 });
  await tv.goto("/tv");
  await expect(tv.locator(".tv-qr img")).toBeVisible();
  await capture(tv, "connect");
  await button(p, "Room menu").click();
  await button(p, "Show on TV").click();
  await expect(p.getByLabel("TV code", { exact: true })).toBeVisible();
  await capture(p, "sheet");
  await p
    .getByLabel("TV code", { exact: true })
    .fill((await tv.locator(".tv-qr b").innerText()).toLowerCase());
  await button(p, "Connect TV").click();
  await expect(tv.locator(".tv-list")).toBeVisible();
  await button(p, "Done").last().click();
  await button(p, "Done").click();
}
async function start(p: Page, q: Page, game: string, host = p) {
  await tile(host, game).click();
  for (const phone of [p, q]) await button(phone, "Ready").click({ timeout: 15000 });
  if (game === "poker") await button(host, "Start game").click();
  await expect(p.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
}
test("TV follows a saved room, checkmate, rotation and a phone game", async ({
  page: host,
  browser,
}) => {
  const tv = await browser.newPage();
  const second = await browser.newPage();
  const third = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const link = await create(host);
  await enter(host, second, link);
  await enter(host, third, link);
  await connect(tv, host);
  await expect(tv.locator(".tv-row")).toHaveCount(3);
  await tile(host, "chess").click();
  await button(host, "Ready").click();
  await expect(tv.locator(".tv-next")).toContainText("1 of 2 ready");
  await capture(tv, "lobby");
  await button(second, "Ready").click();
  await expect(host.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
  await expect(third.locator(".public-board")).toBeVisible();
  await tv.reload();
  await expect(tv.locator(".public-board")).toBeVisible();
  await expect(tv.locator(".tv-who small")).toHaveText([/^Red/, /^Blue/]);
  for (const [i, move] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
    const p = i % 2 ? second : host;
    const seat = i % 2 ? "p2" : "p1";
    await expect(p.getByTestId("chs-" + seat)).toHaveAttribute("data-enabled", "true");
    for (const square of [move.slice(0, 2), move.slice(2)])
      await p.getByTestId("chs-key-" + seat + "-" + square).dispatchEvent("click");
    if (i === 1) {
      await expect(tv.locator(".chs-last")).toHaveCount(2);
      await capture(tv, "chess");
      await capture(third, "watcher");
      await third.setViewportSize({ width: 320, height: 568 });
      await capture(third, "small");
    }
  }
  await expect(tv.locator(".tv-win")).toHaveText("Star wins");
  await expect(tv.getByText("Up next · Star vs Moon")).toBeVisible();
  await expect(third.locator(".room-field .public-board")).toBeVisible();
  await capture(tv, "result");
  for (const p of [host, second, third]) await button(p, "Room lobby").click();
  await start(second, third, "tic-tac-toe", host);
  await expect(tv.locator(".tv-art")).toBeVisible();
  await capture(tv, "score");
  await button(host, "Game menu").click();
  await button(host, "Room settings").click();
  await button(host, "Show on TV · Connected").click();
  await button(host, "Disconnect TV").click();
  await expect(tv.locator(".tv-qr img")).toBeVisible();
  await Promise.all([tv.close(), second.close(), third.close()]);
});
for (const game of ["checkers", "poker"]) {
  test("TV shows " + game, async ({ page: host, browser }) => {
    const tv = await browser.newPage(),
      guest = await browser.newPage();
    await enter(host, guest, await create(host));
    await connect(tv, host);
    await start(host, guest, game);
    await expect(tv.locator(".tv-split")).toBeVisible();
    if (game === "checkers") {
      for (const p of [host, guest]) {
        const keys = p.locator('[data-testid^="ck-sq-"]');
        await keys.first().dispatchEvent("click");
        const target = await p.locator(".ck-dot").first().getAttribute("data-testid");
        await p
          .getByTestId(target!.replace("ck-board-", "ck-sq-").replace("-dot-", "-"))
          .dispatchEvent("click");
      }
      await expect(tv.locator(".ck-trail")).toHaveCount(2);
    } else await expect(tv.getByText(/chips/)).toHaveCount(2);
    await capture(tv, game);
    await Promise.all([tv.close(), guest.close()]);
  });
}
test("TV QR opens a saved room picker, remote renews the code and leaves", async ({
  page,
  browser,
}) => {
  const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await create(page);
  await tv.goto("/tv");
  const displayed = tv.locator(".tv-qr b");
  await expect(tv.locator(".tv-qr img")).toBeVisible();
  const prior = await displayed.innerText();
  await tv.keyboard.press("ArrowRight");
  await expect(button(tv, "New code")).toBeFocused();
  await tv.keyboard.press("Enter");
  await expect(displayed).not.toHaveText(prior);
  const pixels = await tv.locator(".tv-qr img").evaluate(async (el: HTMLImageElement) => {
    await el.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = el.naturalWidth;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(el, 0, 0);
    return {
      size: canvas.width,
      data: Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data),
    };
  });
  const link = jsQR(new Uint8ClampedArray(pixels.data), pixels.size, pixels.size)!.data;
  expect(link).toBe(
    new URL(tv.url()).origin + "/join#tv=" + (await displayed.innerText()).replace(" ", ""),
  );
  const phone = await page.context().newPage();
  await phone.goto(link);
  await button(phone, "New room").click();
  await button(phone, "Connect TV").click();
  await expect(tv.getByText("Waiting for others")).toBeVisible();
  await capture(tv, "solo");
  await tv.setViewportSize({ width: 3840, height: 2160 });
  await tv.keyboard.press("ArrowDown");
  await expect(button(tv, "Leave TV")).toBeFocused();
  await tv.keyboard.press("Enter");
  await expect(button(tv, "Cancel")).toBeFocused();
  await capture(tv, "leave");
  await tv.keyboard.press("Enter");
  await expect(button(tv, "Leave TV")).toBeFocused();
  await tv.keyboard.press("Enter");
  await tv.keyboard.press("ArrowRight");
  await expect(button(tv, "Confirm leave")).toBeFocused();
  await tv.keyboard.press("Enter");
  await expect(tv.locator(".tv-qr img")).toBeVisible();
  await tv.close();
});

test("a member replaces the TV with consent, a dropped socket recovers and deletion clears the screen", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  const old = await browser.newPage();
  const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await enter(host, guest, await create(host));
  await connect(old, host);
  await tv.addInitScript(() => {
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (typeof data === "string" && data.startsWith("{") && JSON.parse(data).type === "view") {
        window.addEventListener("drop-tv", () => this.close(), { once: true });
      }
      send.call(this, data);
    };
  });
  await tv.goto("/tv");
  await expect(tv.locator(".tv-qr img")).toBeVisible();
  await button(guest, "Room menu").click();
  await button(guest, "Show on TV · Connected").click();
  await expect(button(guest, "Disconnect TV")).toHaveCount(0);
  await guest
    .getByLabel("TV code", { exact: true })
    .fill((await tv.locator(".tv-qr b").innerText()).toLowerCase());
  await button(guest, "Connect TV").click();
  await expect(button(guest, "Replace TV")).toBeVisible();
  await expect(old.locator(".tv-list")).toBeVisible();
  await button(guest, "Replace TV").click();
  await expect(old.locator(".tv-qr img")).toBeVisible();
  await expect(tv.locator(".tv-list")).toBeVisible();
  await expect(button(guest, "Disconnect TV")).toBeVisible();
  await tv.evaluate(() => window.dispatchEvent(new Event("drop-tv")));
  await expect(tv.getByText("Reconnecting…")).toBeVisible();
  await expect(tv.getByText("Reconnecting…")).toHaveCount(0);
  await expect(tv.locator(".tv-list")).toBeVisible();
  await button(host, "Room menu").click();
  host.once("dialog", (d) => d.accept());
  await button(host, "Delete room").click();
  await expect(tv.locator(".tv-qr img")).toBeVisible();
  expect(await tv.evaluate(() => localStorage.getItem("duo.tv"))).toBeNull();
  await Promise.all([tv.close(), old.close(), guest.close()]);
});

test("a deleted room clears on reload without AbortSignal.timeout", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(AbortSignal, "timeout");
    localStorage.setItem(
      "duo.tv",
      JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) }),
    );
  });
  await page.goto("/tv");
  await expect(page.locator(".tv-qr img")).toBeVisible();
});

test("the TV link explains an empty list and lets a phone switch between saved rooms", async ({
  page,
}) => {
  const link = "/join#tv=ABC234";
  await page.goto(link);
  await expect(page.getByText("Open or create a room first.")).toBeVisible();
  await button(page, "Done").click();
  await create(page);
  await create(page);
  await page.goto(link);
  const rooms = button(page, "New room");
  await expect(rooms).toHaveCount(2);
  await rooms.first().click();
  await button(page, "Choose another room").click();
  await rooms.last().click();
  await expect(page.getByLabel("TV code", { exact: true })).toHaveValue("ABC234");
  await page.getByLabel("TV code", { exact: true }).fill(new URL(link, page.url()).href);
  await expect(button(page, "Connect TV")).toBeEnabled();
});
