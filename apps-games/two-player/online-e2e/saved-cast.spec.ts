import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture } from "./tv-capture";

const sender = `
window.chrome ??= {};
window.chrome.cast={AutoJoinPolicy:{TAB_AND_ORIGIN_SCOPED:"tab_and_origin_scoped"}};
let active = false, first = true;
const events = new Map();
const session = {
 getCastDevice:()=>({friendlyName:"Living room"}),
 addMessageListener:(ns,fn)=>window.reply=data=>fn(ns,JSON.stringify(data)),
 removeMessageListener:()=>delete window.reply,
 sendMessage:(_,data)=>window.deliver(JSON.parse(data))
};
const context = {
 setOptions:options=>{if(options.autoJoinPolicy!=="tab_and_origin_scoped") throw Error("Join policy")},
 addEventListener:(name,fn)=>events.set(name,fn),
 removeEventListener:name=>events.delete(name),
 getCastState:()=>active?"CONNECTED":"NOT_CONNECTED",
 getCurrentSession:()=>active?session:null,
 async requestSession(){
   if(first){first=false;throw window.cancelPicker?"cancel":Error("Unavailable")}
   await new Promise(resolve=>window.pick=resolve);
   active=true;
   events.get("session")?.();
 },
 endCurrentSession(){
   active=false;
   events.get("session")?.();
   window.shutdown();
 }
};
window.cast={framework:{CastContext:{getInstance:()=>context},CastContextEventType:{CAST_STATE_CHANGED:"state",SESSION_STATE_CHANGED:"session"}}};
window.__onGCastApiAvailable(true);`;
const receiver = `
const context={
 addCustomMessageListener:(ns,fn)=>window.receive=(data,senderId="phone")=>fn({senderId,data}),
 addEventListener:(_,fn)=>window.end=fn,
 sendCustomMessage:(ns,id,data)=>id==="other"?window.other=data:window.respond(data),
 start:options=>window.ready=options.disableIdleTimeout,
 stop:()=>window.stopped=true
};
window.cast={framework:{CastReceiverContext:{getInstance:()=>context},system:{EventType:{SHUTDOWN:"shutdown"},MessageType:{JSON:"JSON"}}}};`;

const configured = !!process.env.VITE_DUO_CAST_STAGING;
test(
  configured
    ? "Cast replaces a TV, follows Chess and stops"
    : "No Cast SDK or button without a receiver ID",
  async ({ browser, page }) => {
    const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const guest = await browser.newPage();
    let scripts = 0;
    await page.route("https://www.gstatic.com/**", (route) => {
      scripts++;
      return route.fulfill({ contentType: "application/javascript", body: sender });
    });
    let receiverScripts = 0;
    await tv.route("https://www.gstatic.com/**", (route) => {
      receiverScripts++;
      return route.fulfill({ contentType: "application/javascript", body: receiver });
    });
    await page.exposeFunction("deliver", (data: object) =>
      tv.evaluate((v) => Reflect.get(window, "receive")(v), data),
    );
    await tv.exposeFunction("respond", (data: object) =>
      page.evaluate((v) => Reflect.get(window, "reply")(v), data),
    );
    await page.exposeFunction("shutdown", () => tv.evaluate(() => Reflect.get(window, "end")()));
    await enter(page, guest, await create(page));
    await button(page, "Room menu").click();
    expect(scripts).toBe(0);
    await button(page, "Show on TV").click();
    if (!configured) {
      await expect(button(page, "Scan QR code")).toBeVisible();
      await expect(button(page, "Cast")).toHaveCount(0);
      await tv.goto("/cast");
      expect(receiverScripts).toBe(0);
      expect(scripts).toBe(0);
      await Promise.all([tv.close(), guest.close()]);
      return;
    }
    await expect(button(page, "Cast")).toBeVisible();
    await capture(page, "idle");
    await button(page, "Cast").click();
    await expect(page.getByText(/Couldn’t cast/)).toBeVisible();
    await capture(page, "error");
    const old = await browser.newPage();
    await old.goto("/tv");
    await expect(old.locator(".tv-qr img")).toBeVisible();
    await page
      .getByLabel("TV code", { exact: true })
      .fill(await old.locator(".tv-qr b").innerText());
    await button(page, "Connect TV").click();
    await expect(old.locator(".tv-list")).toBeVisible();
    await button(page, "Cast").click();
    await expect(button(page, "Connecting…")).toBeDisabled();
    await capture(page, "connecting");
    const previous = await old.evaluate(() => localStorage.getItem("duo.tv"));
    expect(previous).toBeTruthy();
    await tv.addInitScript((credential) => {
      if (!sessionStorage.getItem("duo.tv") && credential)
        sessionStorage.setItem("duo.tv", credential);
    }, previous);
    await tv.goto("/cast");
    await expect.poll(() => tv.evaluate(() => Reflect.get(window, "ready"))).toBe(true);
    expect(await tv.evaluate(() => sessionStorage.getItem("duo.tv"))).toBeNull();
    expect(receiverScripts).toBe(1);
    expect(scripts).toBe(1);
    await page.evaluate(() => Reflect.get(window, "pick")());
    await expect(button(page, "Replace TV")).toBeVisible();
    await expect(old.locator(".tv-list")).toBeVisible();
    await button(page, "Cancel").click();
    await expect(button(page, "Cast")).toBeVisible();
    await expect(old.locator(".tv-list")).toBeVisible();
    await tv.goto("/cast");
    await expect.poll(() => tv.evaluate(() => Reflect.get(window, "ready"))).toBe(true);
    await button(page, "Cast").click();
    await page.evaluate(() => Reflect.get(window, "pick")());
    await button(page, "Replace TV").click();
    await expect(old.locator(".tv-qr img")).toBeVisible();
    await old.close();
    await expect(tv.locator(".tv-row")).toHaveCount(2);
    await expect(page.getByText("Showing on Living room")).toBeVisible();
    await expect(page.getByText("Show on TV · Connected", { exact: true })).toBeAttached();
    await capture(page, "casting");
    await button(page, "Done").last().click();
    await button(page, "Done").click();
    await tile(page, "chess").click();
    for (const p of [page, guest]) await button(p, "Ready").click();
    await expect(tv.locator(".public-board")).toBeVisible();
    await tv.reload();
    await expect(tv.locator(".public-board")).toBeVisible();
    await capture(tv, "receiver");
    const request = crypto.randomUUID();
    expect(
      await tv.evaluate((id) => {
        Reflect.get(window, "receive")({ request: id }, "other");
        return Reflect.get(window, "other");
      }, request),
    ).toEqual({ request });
    await expect(tv.locator(".public-board")).toBeVisible();
    await button(page, "Game menu").click();
    await button(page, "Room settings").click();
    await button(page, "Show on TV · Connected").click();
    await button(page, "Stop casting").click();
    await expect(button(page, "Cast")).toBeVisible();
    await expect(tv.locator(".public-board")).toHaveCount(0);
    await expect.poll(() => tv.evaluate(() => sessionStorage.getItem("duo.tv"))).toBeNull();
    await button(page, "Done").last().click();
    await expect(button(page, "Show on TV")).toBeVisible();
    await Promise.all([tv.close(), guest.close()]);
  },
);

if (configured) {
  test("Picker cancellation is quiet and closing during pairing stops the receiver", async ({
    page,
  }) => {
    let stops = 0;
    let requests = 0;
    await page.exposeFunction("shutdown", () => {
      stops++;
    });
    await page.exposeFunction("deliver", () => {
      requests++;
    });
    await page.route("https://www.gstatic.com/**", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: sender,
      }),
    );
    await create(page);
    await button(page, "Room menu").click();
    await button(page, "Show on TV").click();
    await page.evaluate(() => Reflect.set(window, "cancelPicker", true));
    await button(page, "Cast").click();
    await expect(button(page, "Cast")).toBeEnabled();
    await expect(page.getByText(/Couldn’t cast/)).toHaveCount(0);
    expect(stops).toBe(0);
    await button(page, "Cast").evaluate((el) => {
      if (el instanceof HTMLButtonElement) {
        el.click();
        el.click();
      }
    });
    await expect(button(page, "Connecting…")).toBeDisabled();
    await page.evaluate(() => Reflect.get(window, "pick")());
    await expect.poll(() => requests).toBeGreaterThan(0);
    await button(page, "Done").last().click();
    await expect.poll(() => stops).toBe(1);
    await expect(button(page, "Show on TV")).toBeVisible();
  });
  test("Older receivers keep a readable fallback without loading CAF", async ({ browser }) => {
    const tv = await browser.newPage({
      userAgent: "Chrome/93.0 CrKey",
      viewport: { width: 1280, height: 720 },
    });
    let scripts = 0;
    await tv.route("https://www.gstatic.com/**", (route) => {
      scripts++;
      return route.abort();
    });
    await tv.goto("/cast");
    await expect(tv.getByText(/newer Cast device/)).toBeInViewport();
    expect(scripts).toBe(0);
    await tv.close();
  });
  if (process.env.THEME_ROOMS === "1")
    test("Cast fits each appearance on small phones", async ({ page }) => {
      await page.route("https://www.gstatic.com/**", (route) =>
        route.fulfill({ contentType: "application/javascript", body: sender }),
      );
      for (const theme of ["pop", "rush", "club", "puff", "byte"]) {
        await page.goto("/settings/appearance");
        await page
          .locator(".samples button")
          .filter({ hasText: new RegExp(theme, "i") })
          .click();
        await button(page, "Apply").click();
        await expect(button(page, "Apply")).toBeEnabled();
        await create(page);
        await expect(page.locator("html")).toHaveAttribute("data-duo-theme", theme);
        await button(page, "Room menu").click();
        await button(page, "Show on TV").click();
        await button(page, "Cast").click();
        await expect(page.getByText(/Couldn’t cast/)).toBeVisible();
        const dialog = page.getByRole("dialog", { name: "Show on TV" });
        for (const width of [320, 390]) {
          await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
          expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          await button(page, "Connect TV").scrollIntoViewIfNeeded();
          await expect(button(page, "Connect TV")).toBeInViewport();
          await capture(page, `${theme}-${width}`);
        }
      }
    });
}
