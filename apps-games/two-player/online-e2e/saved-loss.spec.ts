import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test("the approved guest can reload without ever receiving the first roster", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await guest.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(url: string | URL) {
        super(url);
        this.addEventListener("message", (e) => {
          if (JSON.parse(e.data).type === "roster" && !sessionStorage.getItem("lostRoster")) {
            e.stopImmediatePropagation();
            sessionStorage.setItem("lostRoster", "true");
            location.reload();
          }
        });
      }
    };
  });
  await enter(host, guest, await create(host));
  await expect(guest.locator(".room-pair")).toBeVisible({ timeout: 15000 });
  expect(await guest.evaluate(() => sessionStorage.getItem("lostRoster"))).toBe("true");
  await button(host, "Room menu").click();
  host.once("dialog", (d) => d.accept());
  await button(host, "Leave room").click();
  await button(guest, "Room menu").click();
  await expect(button(guest, "Delete room")).toBeVisible();
  await guest.close();
});
test("Stay cannot succeed offline or resend the delayed deletion on reload", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await host.addInitScript(() => {
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (typeof data === "string" && JSON.parse(data).type === "deleteRoom") {
        sessionStorage.setItem("deletes", String(1 + Number(sessionStorage.getItem("deletes"))));
        return;
      }
      send.call(this, data);
    };
  });
  await enter(host, guest, await create(host));
  await expect(host.locator(".room-pair")).toBeVisible();
  await button(host, "Room menu").click();
  host.once("dialog", (d) => d.accept());
  await button(host, "Delete room").click();
  await button(host, "Stay").waitFor({ timeout: 12000 });
  await host.context().setOffline(true);
  await button(host, "Stay").click();
  await expect(host.getByRole("alert")).toContainText("still in the room", { timeout: 12000 });
  await expect(host.locator(".room-lobby")).toHaveCount(0);
  await host.context().setOffline(false);
  await host.reload();
  await expect(host.locator(".room-pair")).toBeVisible({ timeout: 15000 });
  expect(await host.evaluate(() => sessionStorage.getItem("deletes"))).toBe("1");
  await guest.close();
});
test("a declined request disappears and reopening the site never asks again", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await guest.goto(await create(host));
  await button(guest, "Ask to join").click();
  await button(host, "Decline").click();
  await expect
    .poll(() =>
      guest.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("duo.saved."))),
    )
    .toEqual([]);
  await guest.reload();
  await expect(button(host, "Let them in")).toHaveCount(0);
  expect(await guest.evaluate(() => sessionStorage.getItem("duo.party.resume"))).toBeNull();
  await guest.close();
});
test("Your rooms discovers an approved key when the first tab closed before the roster", async ({
  page: host,
  browser,
}) => {
  const context = await browser.newContext(),
    guest = await context.newPage();
  await guest.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(url: string | URL) {
        super(url);
        this.addEventListener("message", (e) => {
          if (JSON.parse(e.data).type === "roster") {
            e.stopImmediatePropagation();
            document.title = "Roster dropped";
          }
        });
      }
    };
  });
  await enter(host, guest, await create(host));
  await expect(guest).toHaveTitle("Roster dropped");
  await guest.close();
  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: /One Phone/ }).click();
  await other.locator(".your-open").click({ timeout: 10000 });
  await expect(other.locator(".room-pair")).toBeVisible();
  await context.close();
});
for (const n of [8, 30])
  test(
    "a running Chess game resumes with " + n + " pending results",
    async ({ page: host, browser }) => {
      const guest = await browser.newPage();
      await enter(host, guest, await create(host));
      await tile(host, "chess").click();
      for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
      await expect(guest.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
      await guest.evaluate((n) => {
        const room = sessionStorage.getItem("duo.party.resume")!.split(".")[0];
        const key = Object.keys(localStorage).find((k) =>
          k.startsWith("duo.saved.v1." + room + "."),
        );
        if (!key) throw Error("Missing saved seat");
        const { member } = JSON.parse(localStorage.getItem(key)!);
        for (let i = 1; i <= n; i++) {
          const matchId = i.toString(16).padStart(64, "0");
          localStorage.setItem(
            "duo.finish.v1." + room + "." + member + "." + matchId,
            JSON.stringify({
              finish: { type: "finish", game: "tic-tac-toe", matchId, winnerId: null },
              until: Date.now() + 86400000,
            }),
          );
        }
      }, n);
      await guest.reload();
      await expect(guest.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
      await host.getByTestId("chs-key-p1-e2").dispatchEvent("click");
      await host.getByTestId("chs-key-p1-e4").dispatchEvent("click");
      await expect(guest.getByTestId("chs-p2")).toHaveAttribute("data-plies", "2");
      expect(
        await guest.evaluate(
          () => Object.keys(localStorage).filter((k) => k.startsWith("duo.finish.")).length,
        ),
      ).toBe(n - 1);
      await guest.close();
    },
  );
