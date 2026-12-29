import { expect, type Page, test } from "@playwright/test";
import { version } from "@repo/duo-protocol";
import { button, create, enter, tile, watch } from "./group-helpers";

async function visibility(p: Page, hidden: boolean) {
  await p.evaluate((value) => {
    Object.defineProperty(document, "hidden", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}
async function resumed(p: Page) {
  await expect(p.locator(".resume-count")).toBeVisible({ timeout: 15000 });
  await expect(p.locator(".resume-count")).toHaveCount(0, { timeout: 10000 });
  await expect(p.locator("[data-live=true]")).toBeVisible({ timeout: 10000 });
}
for (const slug of ["chess", "poker", "snakes-ladders", "tic-tac-toe", "air-hockey"]) {
  test(
    slug + " keeps the same board across drops, hidden tabs and reload",
    async ({ page: host, browser }) => {
      const guest = await browser.newPage();
      const table = slug === "chess" || slug === "poker";
      const board =
        slug === "poker" ? ".holdem" : slug === "snakes-ladders" ? ".party-grid" : ".online-board";
      await guest.addInitScript(() => {
        window.WebSocket = class extends WebSocket {
          constructor(url: string | URL, protocols?: string | string[]) {
            super(url, protocols);
            window.addEventListener("drop", () => this.close(), { once: true });
          }
        };
      });
      await host.addInitScript(() => {
        for (const event of ["pagehide", "visibilitychange"])
          window.addEventListener(event, (e) => e.stopImmediatePropagation(), true);
      });
      await enter(host, guest, await create(host));
      await tile(host, slug).click();
      for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
      if (slug === "poker" || slug === "snakes-ladders") await button(host, "Start game").click();
      await expect(host.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
      if (slug === "air-hockey")
        await expect(guest.locator(board)).toHaveAttribute("data-phase", "playing");
      const hostBoard = await watch(host, board),
        guestBoard = await watch(guest, board);
      if (slug === "tic-tac-toe") {
        await host.getByTestId("board-p1-tap-0-0").click();
        await expect(guest.getByText("Your turn")).toBeVisible();
      }
      const field = host.locator(".room-field");
      const bounds = await field.boundingBox();
      if (table || slug === "tic-tac-toe" || slug === "snakes-ladders")
        await expect(host.locator(".stage-turn")).toHaveCount(1);
      if (table) {
        await button(host, "Game menu").click();
        await expect(guest.locator("[data-live=true]")).toBeVisible();
        await button(host, "Back to game").click();
      }
      let loads = 0;
      host.on("request", (r) => {
        if (r.url().endsWith("/ice")) loads++;
      });
      if (slug === "tic-tac-toe")
        await host.evaluate(() => {
          const now = Date.now;
          Date.now = () => now() + 250000;
        });
      await guest.evaluate(() => window.dispatchEvent(new Event("drop")));
      await expect(host.locator(".stage-player[data-away=true] small")).toBeVisible();
      await hostBoard();
      expect(await field.boundingBox()).toEqual(bounds);
      if (slug === "chess") {
        await host.getByTestId("chs-key-p1-e2").dispatchEvent("click");
        await host.getByTestId("chs-key-p1-e4").dispatchEvent("click");
        await expect(host.getByTestId("chs-p1")).toHaveAttribute("data-plies", "2");
        await expect(host.locator(".stage-player[data-away=true] small")).toBeVisible();
      }
      if (!table) await resumed(host);
      await expect(host.locator(".stage-player[data-away=true] small")).toHaveCount(0);
      if (slug === "tic-tac-toe") expect(loads).toBeGreaterThan(0);
      if (slug === "chess")
        await expect(guest.getByTestId("chs-p2")).toHaveAttribute("data-plies", "2");
      await hostBoard();
      expect(await field.boundingBox()).toEqual(bounds);
      await guestBoard();
      await visibility(guest, true);
      if (table) {
        await expect(host.locator(".stage-player[data-away=true] small")).toHaveCount(0);
        await expect(host.locator("[data-live=true]")).toBeVisible();
      } else {
        await expect(host.locator(".stage-player[data-away=true] small")).toBeVisible();
        await expect(host.locator("[data-live=true]")).toHaveCount(0);
      }
      await hostBoard();
      expect(await field.boundingBox()).toEqual(bounds);
      await guestBoard();
      await visibility(guest, false);
      if (!table) await resumed(host);
      await hostBoard();
      expect(await field.boundingBox()).toEqual(bounds);
      await guestBoard();
      if (slug === "chess")
        await host.evaluate(() => sessionStorage.removeItem("duo.party.resume.state"));
      await host.reload();
      const restored = await watch(host, board);
      if (!table) await resumed(host);
      await expect(host.locator(".stage-player[data-away=true] small")).toHaveCount(0);
      await guestBoard();
      await restored();
      if (slug === "chess")
        await expect(host.getByTestId("chs-p1")).toHaveAttribute("data-plies", "2");
      if (slug === "tic-tac-toe") {
        await expect(host.locator(".ttt-mark--p1").first()).toBeVisible();
        await button(guest, "Game menu").click();
        await expect(host.getByText(/Star paused/)).toBeVisible();
        await button(host, "Resume").click();
        await resumed(guest);
        await restored();
      }
      await guest.close();
    },
  );
}

for (const slug of ["poker", "snakes-ladders"]) {
  test(
    slug + " keeps actions within a five-player landscape stage",
    async ({ page: host, browser }) => {
      const pages = [host];
      const link = await create(host);
      for (let i = 1; i < 5; i++) {
        const guest = await browser.newPage();
        pages.push(guest);
        await enter(host, guest, link);
      }
      await tile(host, slug).click();
      for (const p of pages) {
        await p.setViewportSize({ width: 844, height: 390 });
        await button(p, "Ready").click({ timeout: 15000 });
      }
      await button(host, "Start game").click();
      await expect(host.locator("[data-live=true]")).toBeVisible();
      const seat = Number(
        await host.locator(".stage-player:has(.stage-turn)").getAttribute("data-seat"),
      );
      const player = pages[seat - 1];
      if (!player) throw Error("Missing active seat");
      await expect(player.locator(".stage-bar")).toHaveCount(1);
      await expect(player.locator("[data-me=true] .stage-turn")).toHaveText("Your turn");
      for (const size of [
        { width: 320, height: 568 },
        { width: 844, height: 390 },
      ]) {
        await player.setViewportSize(size);
        if (slug === "poker") {
          await expect(player.locator(".hand b")).toHaveCount(2);
          const overflow = await player.locator(".hand b").evaluateAll(async (cards) => {
            await document.fonts.ready;
            const failures: string[] = [];
            function check(card: Element) {
              if (
                getComputedStyle(card).whiteSpace !== "nowrap" ||
                card.scrollWidth > card.clientWidth
              )
                failures.push(card.textContent + " " + card.scrollWidth + "/" + card.clientWidth);
            }
            for (const card of cards) check(card);
            const original = cards[0]!;
            const probe = original.cloneNode(false) as HTMLElement;
            original.replaceWith(probe);
            try {
              for (const suit of "♠♥♦♣") {
                probe.dataset.red = String(suit === "♥" || suit === "♦");
                for (const rank of "2 3 4 5 6 7 8 9 10 J Q K A".split(" ")) {
                  probe.textContent = rank + suit;
                  check(probe);
                }
              }
            } finally {
              probe.replaceWith(original);
            }
            return failures;
          });
          expect(overflow, "Card overflow at " + size.width + "×" + size.height).toEqual([]);
        }
        for (const action of await player.locator(".room-field button,.room-field input").all())
          await expect(action).toBeInViewport({ ratio: 1 });
      }
      if (slug === "poker") {
        await player.getByRole("button", { name: /^Raise to/ }).click();
        await expect(host.locator("[data-table]")).toHaveAttribute("data-move", "1");
      } else {
        await button(player, "Roll").click();
        await expect(host.locator(".party-grid")).toHaveAttribute("data-move", "1");
      }
      for (const p of pages.slice(1)) await p.close();
    },
  );
}

test("join approvals stay reachable after Escape and four copies", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  const late = await browser.newPage();
  const link = await create(host);
  await enter(host, guest, link);
  await tile(host, "snakes-ladders").click();
  await late.goto(link);
  await button(late, "Ask to join").click();
  await expect(host.getByRole("dialog").getByRole("button", { name: "Let them in" })).toBeVisible();
  await host.keyboard.press("Escape");
  await button(host, "Game menu").click();
  await host.getByText("Invite players", { exact: true }).click();
  await host.context().grantPermissions(["clipboard-write"]);
  for (let i = 0; i < 4; i++) {
    await button(host, i ? "Copied" : "Copy link").click();
    await expect(host.getByText("Invitation link copied")).toBeAttached();
  }
  await button(host, "Back to game").click();
  await host.getByRole("dialog").getByRole("button", { name: "Let them in" }).click();
  await expect(late.locator(".stage-player")).toHaveCount(3);
  await guest.close();
  await late.close();
});

test("a legacy pair invite retains its match through the menu and resume", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await host.goto("/multiplayer/lobby");
  await host.evaluate(async (version) => {
    const response = await fetch("/api/duo/v1/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version, game: "tic-tac-toe" }),
    });
    if (!response.ok) throw Error("Unable to create a legacy room");
    sessionStorage.setItem("duo.phone.guest", await response.text());
    history.replaceState(history.state, "", "/multiplayer/lobby");
  }, version);
  await host.reload({ waitUntil: "domcontentloaded" });
  await expect(host.getByLabel("Invitation link", { exact: true })).toHaveValue(/#join=/, {
    timeout: 15000,
  });
  const invite = await host
    .getByLabel("Invitation link", { exact: true })
    .inputValue({ timeout: 15000 });
  expect(new URL(invite).hash.startsWith("#join=")).toBe(true);
  await guest.goto(invite);
  await button(guest, "Join").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  await expect(host.getByText("Your turn")).toBeVisible({ timeout: 10000 });
  const check = await watch(host, ".online-board");
  await button(host, "Game menu").click();
  await expect(guest.getByText(/Sun paused/)).toBeVisible();
  await button(host, "Back to game").click();
  await button(guest, "Resume").click();
  await expect(host.getByText("Your turn")).toBeVisible();
  await check();
  await guest.close();
});
