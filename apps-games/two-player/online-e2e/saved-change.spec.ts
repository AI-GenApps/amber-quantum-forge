import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test.use({ viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });
test("a saved room without delivered tools still plays and resets", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: host.viewportSize() });
  const unexpected: string[] = [];
  for (const p of [host, guest]) {
    await p.addInitScript(() => {
      window.WebSocket = class extends WebSocket {
        constructor(url: string | URL, protocols?: string | string[]) {
          const target = new URL(url);
          if (target.searchParams.has("tools")) throw Error("Unexpected capability flag");
          super(target, protocols);
          this.addEventListener("message", (e) => {
            if (JSON.parse(e.data).type === "roomTools") e.stopImmediatePropagation();
          });
        }
      };
    });
    p.on("websocket", (socket) => {
      const inspect = ({ payload }: { payload: string | Buffer }) => {
        const type = JSON.parse(payload.toString()).type;
        if (["askChange", "keepPlaying", "gameScores"].includes(type)) unexpected.push(type);
      };
      socket.on("framereceived", inspect);
      socket.on("framesent", inspect);
    });
  }
  await enter(host, guest, await create(host));
  await tile(host, "chess").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  await button(guest, "Game menu").click();
  await expect(guest.getByText("Only the host can change the game")).toBeVisible();
  await button(host, "Game menu").click();
  await button(host, "Change game").click();
  await button(host, "Change game").click();
  for (const p of [host, guest]) await expect(p.locator(".room-lobby")).toBeVisible();
  expect(unexpected).toEqual([]);
  await guest.close();
});
test("an absent host is explained and a guest can recover the pending request", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: host.viewportSize() });
  await enter(host, guest, await create(host));
  await tile(host, "chess").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  await host.context().setOffline(true);
  await host.goto("about:blank");
  await button(guest, "Game menu").click();
  await expect(guest.getByText(/The host is away/)).toBeVisible();
  await expect(button(guest, "Ask to change game")).toHaveCount(0);
  await host.context().setOffline(false);
  await host.goBack();
  await button(guest, "Ask to change game").click();
  await expect(host.getByText(/asked to change/)).toBeVisible();
  await guest.reload();
  await button(guest, "Game menu").click();
  await expect(guest.getByText(/Request sent/)).toBeVisible();
  await button(host, "Change game").click();
  for (const p of [host, guest]) await expect(p.locator(".room-lobby")).toBeVisible();
  await guest.close();
});
test("browsing cached poker scores never drops the room", async ({ page: host, browser }) => {
  const guest = await browser.newPage({ viewport: host.viewportSize() });
  let reads = 0,
    connections = 0;
  host.on("websocket", (socket) => {
    connections++;
    socket.on("framesent", ({ payload }) => {
      if (["history", "gameScores"].includes(JSON.parse(payload.toString()).type)) reads++;
    });
  });
  await enter(host, guest, await create(host));
  await tile(host, "poker").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await button(host, "Start game").click();
  await button(host, "Fold").click();
  await button(host, "Choose another game").click();
  await button(host, "See history").click();
  const history = host.locator(".room-history:not(.game-scores)");
  await expect(history).toContainText("Midnight Hold’em");
  await host.getByLabel("Filter by game").selectOption("poker");
  const scores = host.locator(".game-scores");
  await expect(scores).toContainText("Midnight Hold’em");
  for (let i = 0; i < 6; i++) {
    await button(host, i % 2 ? "Whole room" : "Just us").click();
    await expect(history).toContainText("Midnight Hold’em");
    await expect(scores).toContainText("Midnight Hold’em");
    await expect(scores.getByText("0 draws")).toHaveCount(i % 2 ? 1 : 0);
  }
  expect(connections).toBe(1);
  expect(reads).toBeLessThanOrEqual(5);
  await guest.close();
});
test("whole room shows both former players after the original pair leaves", async ({
  page: host,
  browser,
}) => {
  const [guest, third, fourth] = (await Promise.all(
    [0, 1, 2].map(() => browser.newPage({ viewport: host.viewportSize() })),
  )) as [typeof host, typeof host, typeof host];
  const link = await create(host);
  await enter(host, guest, link);
  await tile(host, "poker").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await button(host, "Start game").click();
  await button(host, "Fold").click();
  await button(host, "Choose another game").click();
  await enter(host, third, link);
  await expect(third.locator(".room-lobby")).toBeVisible();
  await third.reload();
  await expect(third.locator(".room-lobby")).toBeVisible();
  for (const p of [guest, host]) {
    await button(p, "Room menu").click();
    p.once("dialog", (d) => d.accept());
    await button(p, "Leave room").click();
    await expect(p.locator(".room-lobby")).toHaveCount(0);
  }
  await button(third, "New code").click();
  await enter(third, fourth, await third.getByLabel("Invitation link").inputValue());
  await expect(third.locator(".room-pair")).toBeVisible();
  await button(third, "See history").click();
  await button(third, "Just us").click();
  await expect(third.locator(".room-history")).toContainText("Former player won");
  await button(third, "By game").click();
  const scores = third.locator(".game-scores");
  await expect(scores).toContainText("Midnight Hold’em");
  await expect(scores.getByText("Former player", { exact: true })).toHaveCount(2);
  await expect(scores.locator(".room-heading").filter({ hasText: "Former player" })).toHaveText([
    "Former player1 win",
    "Former player0 wins",
  ]);
  await Promise.all([guest, third, fourth].map((p) => p.close()));
});
