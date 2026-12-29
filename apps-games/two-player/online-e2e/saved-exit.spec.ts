import { expect, type Page, test } from "@playwright/test";
import { button, create, enter } from "./group-helpers";

async function confirmExit(p: Page, label: string) {
  await button(p, "Room menu").click();
  p.once("dialog", (d) => d.accept());
  await button(p, label).click();
}
const hasKey = (p: Page) =>
  p.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("duo.saved.")));
for (const type of ["leaveRoom", "deleteRoom"]) {
  const label = type === "leaveRoom" ? "Leave room" : "Delete room";
  test(
    label + " reconnects and resends the same request after a dropped command",
    async ({ page: host, browser }) => {
      const guest = await browser.newPage();
      const p = type === "leaveRoom" ? guest : host;
      await p.addInitScript((type) => {
        const send = WebSocket.prototype.send;
        WebSocket.prototype.send = function (data) {
          if (typeof data === "string" && JSON.parse(data).type === type) {
            const attempts = JSON.parse(sessionStorage.getItem("exitAttempts") ?? "[]");
            attempts.push(JSON.parse(data).requestId);
            sessionStorage.setItem("exitAttempts", JSON.stringify(attempts));
            if (attempts.length === 1) {
              this.close();
              return;
            }
          }
          send.call(this, data);
        };
      }, type);
      await enter(host, guest, await create(host));
      await confirmExit(p, label);
      await expect.poll(() => hasKey(p), { timeout: 12000 }).toBe(false);
      const ids = await p.evaluate(() =>
        JSON.parse(sessionStorage.getItem("exitAttempts") ?? "[]"),
      );
      expect(ids).toHaveLength(2);
      expect(ids[1]).toBe(ids[0]);
      await guest.close();
    },
  );
  test(
    label + " keeps the key and offers Retry and Stay when no response arrives",
    async ({ page: host, browser }) => {
      const guest = await browser.newPage();
      const p = type === "leaveRoom" ? guest : host;
      await p.addInitScript((type) => {
        const send = WebSocket.prototype.send;
        WebSocket.prototype.send = function (data) {
          if (
            typeof data === "string" &&
            JSON.parse(data).type === type &&
            !sessionStorage.getItem("allowExit")
          )
            return;
          send.call(this, data);
        };
      }, type);
      await enter(host, guest, await create(host));
      await confirmExit(p, label);
      await expect(p.getByRole("alert")).toContainText("Couldn’t confirm", { timeout: 12000 });
      expect(await hasKey(p)).toBe(true);
      await expect(button(p, "Retry")).toBeVisible();
      await expect(button(p, "Stay")).toBeVisible();
      await p.evaluate(() => sessionStorage.setItem("allowExit", "true"));
      if (type === "leaveRoom") {
        await button(p, "Stay").click();
        await expect(p.locator(".room-lobby")).toBeVisible();
        expect(await hasKey(p)).toBe(true);
        await confirmExit(p, label);
      } else {
        const dialog = p.waitForEvent("dialog");
        await button(p, "Retry").click();
        const again = await dialog;
        expect(again.message()).toContain("Delete this room");
        await again.accept();
      }
      await expect.poll(() => hasKey(p)).toBe(false);
      await guest.close();
    },
  );
}
for (const action of ["Leave room", "Delete room"]) {
  test(
    action + " verifies lost acknowledgements with the server",
    async ({ page: host, browser }) => {
      const guest = await browser.newPage();
      const p = action === "Leave room" ? guest : host;
      await p.addInitScript(() => {
        window.WebSocket = class extends WebSocket {
          constructor(url: string | URL) {
            super(url);
            this.addEventListener("message", (e) => {
              if (["left", "deleted"].includes(JSON.parse(e.data).type)) {
                sessionStorage.setItem("lost", "true");
                e.stopImmediatePropagation();
              }
            });
          }
        };
      });
      await enter(host, guest, await create(host));
      await confirmExit(p, action);
      await expect.poll(() => hasKey(p), { timeout: 12000 }).toBe(false);
      expect(await p.evaluate(() => sessionStorage.getItem("lost"))).toBe("true");
      await guest.close();
    },
  );
}
for (const action of ["Leave room", "Delete room"]) {
  test(`${action} still works when the question stays open`, async ({ page: host, browser }) => {
    const guest = await browser.newPage();
    const p = action === "Leave room" ? guest : host;
    let questions = 0;
    await enter(host, guest, await create(host));
    p.on("dialog", async (d) => {
      questions++;
      await new Promise((resolve) => setTimeout(resolve, 9000));
      await d.accept();
    });
    await button(p, "Room menu").click();
    await button(p, action).click({ timeout: 60000 });
    await expect.poll(() => hasKey(p), { timeout: 12000 }).toBe(false);
    expect(questions).toBe(1);
    await guest.close();
  });
}
