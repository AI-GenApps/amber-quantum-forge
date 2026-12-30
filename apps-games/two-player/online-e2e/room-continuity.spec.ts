import { expect, test } from "@playwright/test";
import { button, create, enter, tile, watch } from "./group-helpers";

for (const slug of ["snakes-ladders", "tic-tac-toe"]) {
  test(`${slug} ends with the guest board intact if an older host takes over`, async ({
    page: host,
    browser,
  }) => {
    const guest = await browser.newPage();
    await enter(host, guest, await create(host));
    await tile(host, slug).click();
    for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
    const race = slug === "snakes-ladders";
    if (race) {
      await button(host, "Start game").click();
      await button(host, "Roll").click();
      await expect(button(guest, "Roll")).toBeEnabled();
    } else {
      await host.getByTestId("board-p1-tap-0-0").click();
      await expect(guest.getByText("Your turn")).toBeVisible();
    }
    const check = await watch(guest, race ? ".party-grid" : ".online-board");
    const stale = await host.evaluate(() => sessionStorage.getItem("duo.party.resume.state"));
    if (!stale) throw Error("Missing host checkpoint");
    if (race) {
      await button(guest, "Roll").click();
      await expect(guest.locator(".party-grid")).toHaveAttribute("data-move", "2");
    } else {
      await guest.getByTestId("board-p2-tap-1-0").click();
      await expect(host.getByText("Your turn")).toBeVisible();
    }
    await host.addInitScript(
      (value) => sessionStorage.setItem("duo.party.resume.state", value),
      stale,
    );
    await host.reload();
    for (const p of [host, guest])
      await expect(p.getByRole("alert")).toContainText("Match ended", { timeout: 12000 });
    await check();
    if (race) await expect(guest.locator(".party-grid")).toHaveAttribute("data-move", "2");
    await button(host, "Choose another game").click();
    await expect(guest.getByText("104 games for 2")).toBeVisible();
    await guest.close();
  });
}
test("a rollback pause keeps the chess position and lets each player resume", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await host.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(url: string | URL) {
        super(url);
        this.addEventListener("message", (e) => {
          const msg = JSON.parse(e.data);
          if (msg.type !== "roster" || msg.phase !== "playing") return;
          window.addEventListener(
            "legacy",
            () => {
              const data = {
                ...msg,
                phase: "paused",
                members: msg.members.map((m: object) => ({ ...m, ready: false })),
                coordinated: undefined,
                table: undefined,
              };
              this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(data) }));
            },
            { once: true },
          );
        });
      }
    };
  });
  await enter(host, guest, await create(host));
  await tile(host, "chess").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  const check = await watch(host, ".online-board");
  await host.evaluate(() => window.dispatchEvent(new Event("legacy")));
  await expect(button(host, "Resume")).toBeEnabled();
  await check();
  await button(host, "Resume").click();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  await check();
  await guest.close();
});

import type { Page } from "@playwright/test";

async function protect(page: Page) {
  await page.evaluate(() => {
    const observer = new MutationObserver((records) => {
      for (const record of records)
        for (const el of record.addedNodes) {
          if (
            el instanceof Element &&
            (el.matches(".ready-panel,.party-games") ||
              el.querySelector(".ready-panel,.party-games"))
          )
            document.documentElement.dataset.lost = "true";
        }
    });
    observer.observe(document.body, { subtree: true, childList: true });
  });
}
async function finish(host: Page, guest: Page, slug: string) {
  if (slug === "poker") return button(host, "Fold").click();
  if (slug === "snakes-ladders") {
    for (let i = 0; i < 2000; i++) {
      const p = i % 2 ? guest : host;
      await expect(p.locator(".party-grid")).toHaveAttribute("data-move", String(i));
      const result = p.locator(".match-overlay > strong").filter({ hasText: /wins?!/ });
      const roll = button(p, "Roll");
      await expect(result.or(roll)).toBeVisible();
      if (await result.isVisible()) return;
      await roll.click();
    }
    throw Error("No Snakes winner");
  }
  for (let round = 1; round <= 3; round++) {
    for (const cell of round === 2 ? [3, 0, 4, 1, 6, 2] : [0, 3, 1, 4, 2]) {
      const [p, seat] = cell < 3 ? ([host, "p1"] as const) : ([guest, "p2"] as const);
      await expect(p.getByText("Your turn")).toBeVisible({ timeout: 10000 });
      await p
        .getByTestId(`board-${seat}-tap-${cell % 3}-${Math.floor(cell / 3)}`)
        .dispatchEvent("click");
    }
  }
}
for (const [slug, board] of [
  ["poker", ".holdem"],
  ["snakes-ladders", ".party-grid"],
  ["tic-tac-toe", ".online-board"],
] as const) {
  test(`${slug} keeps the stage across a late return, host takeover, missed result and rematch`, async ({
    page: original,
    browser,
  }) => {
    test.setTimeout(120000);
    const guest = await browser.newPage();
    if (slug !== "tic-tac-toe")
      await guest.addInitScript(() => {
        let missed = false;
        window.WebSocket = class extends WebSocket {
          constructor(url: string | URL) {
            super(url);
            this.addEventListener("message", (e) => {
              const msg = JSON.parse(e.data);
              if (!missed && msg.type === "roster" && msg.phase === "result") {
                missed = true;
                e.stopImmediatePropagation();
                document.documentElement.dataset.missed = "true";
                this.close();
              }
            });
          }
        };
      });
    await enter(original, guest, await create(original));
    await tile(original, slug).click();
    const pair = slug === "tic-tac-toe";
    for (const p of [original, guest]) await button(p, "Ready").click({ timeout: 15000 });
    if (!pair) await button(original, "Start game").click();
    await expect(original.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
    const first = await watch(original, board);
    await protect(original);
    await guest.reload();
    const guestBoard = await watch(guest, board);
    await protect(guest);
    await expect(original.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
    await expect(guest.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
    await first();
    await expect(original.locator("html")).not.toHaveAttribute("data-lost", "true");
    if (pair) await expect(original.locator(board)).toHaveAttribute("data-phase", "playing");
    const copy = await original.evaluate(() =>
      Object.fromEntries(
        Object.entries(sessionStorage).filter(([k]) => k.startsWith("duo.party.resume")),
      ),
    );
    if (pair) await expect(guest.locator(board)).toHaveAttribute("data-phase", "playing");
    const host = await browser.newPage();
    await host.addInitScript((storage) => {
      for (const [key, value] of Object.entries(storage)) sessionStorage.setItem(key, value);
    }, copy);
    const roomUrl = original.url();
    await host.route(roomUrl, (route) => route.fulfill({ contentType: "text/html", body: "" }), {
      times: 1,
    });
    await host.goto(roomUrl);
    await host.reload();
    const hostBoard = await watch(host, board);
    await protect(host);
    await expect(host.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
    await guestBoard();
    if (pair) {
      await host.evaluate(() => {
        const send = RTCDataChannel.prototype.send;
        RTCDataChannel.prototype.send = function (data: unknown) {
          if (typeof data === "string" && JSON.parse(data).frame?.state?.phase === "match-end") {
            RTCDataChannel.prototype.send = send;
            return;
          }
          Reflect.apply(send, this, [data]);
        };
      });
    }
    await finish(host, guest, slug);
    const rematch = pair ? "Rematch" : "Play again";
    await expect(button(host, rematch)).toBeVisible({ timeout: 12000 });
    if (pair) {
      await expect(button(guest, rematch)).toHaveCount(0);
      await guest.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, value: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await expect(host.locator("[data-away=true]")).toBeVisible();
      await guest.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, value: false });
        document.dispatchEvent(new Event("visibilitychange"));
      });
    }
    if (!pair) await expect(guest.locator("html")).toHaveAttribute("data-missed", "true");
    for (const p of [host, guest]) await expect(button(p, rematch)).toBeEnabled({ timeout: 15000 });
    await hostBoard();
    await guestBoard();
    for (const p of [host, guest]) await button(p, rematch).click();
    if (!pair) await button(host, "Start game").click();
    for (const p of [host, guest]) {
      await expect(p.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
      await expect(p.locator("html")).not.toHaveAttribute("data-lost", "true");
    }
    await hostBoard();
    await guestBoard();
    await guest.close();
    await host.close();
  });
}
