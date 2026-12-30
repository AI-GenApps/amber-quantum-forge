import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture } from "./tv-capture";

const sender = `
let active = false, first = true;
const events = new Map();
const session = {
 getCastDevice:()=>({friendlyName:"Living room"}),
 addMessageListener:(ns,fn)=>window.reply=data=>fn(ns,JSON.stringify(data)),
 removeMessageListener:()=>delete window.reply,
 sendMessage:(_,data)=>window.deliver(JSON.parse(data))
};
const context = {
 setOptions:()=>{},
 addEventListener:(name,fn)=>events.set(name,fn),
 removeEventListener:name=>events.delete(name),
 getCastState:()=>active?"CONNECTED":"NOT_CONNECTED",
 getCurrentSession:()=>active?session:null,
 async requestSession(){
   if(first){first=false;throw Error("Unavailable")}
   await new Promise(resolve=>window.pick=resolve);
   active=true;
   events.get("session")();
 },
 endCurrentSession(){
   active=false;
   events.get("session")();
   window.shutdown();
 }
};
window.cast={framework:{CastContext:{getInstance:()=>context},CastContextEventType:{CAST_STATE_CHANGED:"state",SESSION_STATE_CHANGED:"session"}}};
window.__onGCastApiAvailable(true);`;
const receiver = `
const context={
 addCustomMessageListener:(ns,fn)=>window.receive=data=>fn({senderId:"phone",data}),
 addEventListener:(_,fn)=>window.end=fn,
 sendCustomMessage:(ns,id,data)=>window.respond(data),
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
    await tv.goto("/cast");
    await expect.poll(() => tv.evaluate(() => Reflect.get(window, "ready"))).toBe(true);
    expect(receiverScripts).toBe(1);
    expect(scripts).toBe(1);
    await page.evaluate(() => Reflect.get(window, "pick")());
    await expect(button(page, "Replace TV")).toBeVisible();
    await expect(old.locator(".tv-list")).toBeVisible();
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
