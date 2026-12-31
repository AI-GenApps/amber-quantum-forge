import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { connect } from "./tv-capture";

async function stale(page: Page, chunk: string, persistent = false) {
  let documents = 0;
  let misses = 0;
  page.on("request", (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) documents++;
  });
  await page.route(new RegExp("/assets/" + chunk + "-[^/]+\\.js$"), (route) => {
    if (!persistent && documents > 1) return route.continue();
    misses++;
    return route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Old page</title>",
    });
  });
  return () => {
    expect(misses).toBeGreaterThan(0);
    expect(documents).toBe(2);
  };
}

test("a stale lobby returns to the same saved room", async ({ page }) => {
  await create(page);
  const key = await page.evaluate(() => sessionStorage.getItem("duo.party.resume"));
  expect(key).toBeTruthy();
  const recovered = await stale(page, "RoomLobby");
  await page.reload();
  await expect(page.locator(".room-lobby")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("duo.party.resume"))).toBe(key);
  recovered();
});

test("a stale TV startup returns to the paired room", async ({ page, browser }) => {
  const tv = await browser.newPage();
  await create(page);
  await connect(tv, page);
  const key = await tv.evaluate(() => localStorage.getItem("duo.tv"));
  const recovered = await stale(tv, "start");
  await tv.reload();
  await expect(tv.locator(".tv-list")).toBeVisible();
  expect(await tv.evaluate(() => localStorage.getItem("duo.tv"))).toBe(key);
  recovered();
  await tv.close();
});

test("a missing preloaded game returns to the selected game", async ({ page, browser }) => {
  const guest = await browser.newPage();
  const recovered = await stale(page, "74-chess");
  await enter(page, guest, await create(page));
  const reload = page.waitForEvent("request", (r) => r.isNavigationRequest());
  await tile(page, "chess").click();
  await reload;
  await expect(button(page, "Ready")).toBeEnabled();
  recovered();
  await guest.close();
});

test("a failed refresh stops and offers a manual retry", async ({ page }) => {
  const recovered = await stale(page, "start", true);
  await page.goto("/tv");
  await expect(button(page, "Try again")).toBeVisible();
  recovered();
  await page.unrouteAll();
  await button(page, "Try again").click();
  await expect(page.locator(".tv-qr img")).toBeVisible();
});

test("an offline page waits for a retry", async ({ page }) => {
  await page.route(/\/assets\/Options-[^/]+\.js$/, async (route) => {
    await page.context().setOffline(true);
    await route.abort("internetdisconnected");
  });
  await page.goto("/");
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await page.unrouteAll();
  await page.context().setOffline(false);
  await button(page, "Try again").click();
  await page.getByRole("button", { name: /One Phone/ }).click();
  await expect(button(page, "Create room · 2–5 players")).toBeVisible();
});

for (const mode of ["local", "bot"]) {
  test("background load failure keeps the " + mode + " match", async ({ page }) => {
    await page.goto("/games/chess/play/" + mode);
    await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing");
    await page.getByTestId("chs-key-p1-e2").dispatchEvent("click");
    await page.getByTestId("chs-key-p1-e4").dispatchEvent("click");
    await expect(page.getByTestId("chs-p1")).not.toHaveAttribute("data-plies", "1");
    const board = await page.getByTestId("match").elementHandle();
    await page.evaluate(() => window.dispatchEvent(new Event("vite:preloadError")));
    await expect(page.getByText(/Reloading may interrupt/)).toBeVisible();
    await button(page, "Keep playing").click();
    expect(await board?.isVisible()).toBe(true);
    await expect(page.getByTestId("chs-p1")).not.toHaveAttribute("data-plies", "1");
    await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing");
  });
}

test("missing JS returns 404 while deep links still open", async ({ request }) => {
  expect((await request.get("/assets/obsolete.js")).status()).toBe(404);
  expect((await request.get("/multiplayer/lobby")).status()).toBe(200);
});

test("a stale watcher result restores the finished board", async ({ page, browser }) => {
  const guest = await browser.newPage();
  const watcher = await browser.newPage();
  const recovered = await stale(watcher, "Final");
  const link = await create(page);
  for (const p of [guest, watcher]) await enter(page, p, link);
  await tile(page, "chess").click();
  for (const p of [page, guest]) await button(p, "Ready").click();
  await expect(watcher.locator(".room-watch .public-board")).toBeVisible();
  for (const p of [page, guest]) await expect(p.locator("[data-live=true]")).toBeVisible();
  for (const [i, move] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
    const p = i % 2 ? guest : page;
    const seat = i % 2 ? "p2" : "p1";
    await expect(p.getByTestId("chs-" + seat)).toHaveAttribute("data-enabled", "true");
    const key = (square: string) => p.getByTestId("chs-key-" + seat + "-" + square);
    await key(move.slice(0, 2)).dispatchEvent("click");
    await expect(p.getByTestId("chs-" + seat)).toHaveAttribute("data-selected", move.slice(0, 2));
    await key(move.slice(2)).dispatchEvent("click");
  }
  await expect(watcher.locator(".room-finish h1")).toHaveText("Star wins");
  await expect(watcher.locator(".room-field .public-board")).toBeVisible();
  recovered();
  await Promise.all([guest.close(), watcher.close()]);
});

for (const tv of [true, false]) {
  test(
    "a newer " + (tv ? "TV" : "room") + " frame recovers without losing access",
    async ({ page, browser }) => {
      await create(page);
      const target = tv ? await browser.newPage() : page;
      if (tv) await connect(target, page);
      await target.addInitScript(() => {
        window.WebSocket = class extends WebSocket {
          constructor(url: string | URL) {
            super(url);
            this.addEventListener("message", (e) => {
              if (sessionStorage.getItem("changed")) return;
              const data = JSON.parse(e.data);
              if (!data.members) return;
              sessionStorage.setItem("changed", "1");
              Object.defineProperty(e, "data", {
                value: JSON.stringify({ ...data, newField: true }),
              });
            });
          }
        };
      });
      let count = 0;
      target.on("request", (r) => {
        if (r.isNavigationRequest()) count++;
      });
      await target.reload();
      await expect(target.locator(tv ? ".tv-list" : ".room-lobby")).toBeVisible();
      expect(count).toBe(2);
      if (tv) await target.close();
    },
  );
}
