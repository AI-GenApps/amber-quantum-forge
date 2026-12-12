import { expect, test } from "@playwright/test";
import {
  createRoom,
  DESKTOP,
  dropSockets,
  inGame,
  joinRoom,
  MOBILE,
  newPlayer,
  openLobby,
  playMove,
  shot,
} from "./helpers";

/** 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6 4.Qxf7# */
const SCHOLARS_MATE = ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"];

test("two guests meet through a room code and play Scholar's mate", async ({ browser }) => {
  const host = await newPlayer(browser, "Alice", MOBILE);
  const guest = await newPlayer(browser, "Bruno", DESKTOP);
  try {
    await host.page.getByRole("button", { name: "Play online" }).click();
    await host.page.locator("[data-nickname-input]").fill("Alice");
    await shot(host, "01-username-sheet");
    await host.page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(host.page.locator('[data-online-profile="guest_Alice"]')).toBeVisible();
    await shot(host, "02-lobby");
    await openLobby(guest);

    const code = await createRoom(host, "5+0", true);
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    await shot(host, "03-room-waiting");

    await joinRoom(guest, code);
    await inGame(host, guest);
    await shot(host, "04-game-start-mobile");
    await shot(guest, "05-game-start-desktop");

    for (const uci of SCHOLARS_MATE) await playMove([host, guest], uci);

    for (const player of [host, guest]) {
      await expect(player.page.locator('[data-result-reason="checkmate"]')).toBeVisible();
      await expect(player.page.locator("[data-result-rating]")).toBeVisible();
    }
    const deltas = await Promise.all(
      [host, guest].map((player) =>
        player.page.locator("[data-result-rating]").getAttribute("data-result-delta"),
      ),
    );
    const [loss = 0, win = 0] = deltas.map(Number).sort((a, b) => a - b);
    expect(loss).toBeLessThan(0);
    expect(win).toBeGreaterThan(0);
    expect(loss + win).toBe(0);
    await shot(host, "06-checkmate-result-mobile");
    await shot(guest, "07-checkmate-result-desktop");
  } finally {
    await host.context.close();
    await guest.context.close();
  }
});

test("a 1+0 game ends when the clock of the player to move runs out", async ({ browser }) => {
  test.setTimeout(150_000);
  const host = await newPlayer(browser, "Clara");
  const guest = await newPlayer(browser, "Dmitri");
  try {
    await openLobby(host);
    await openLobby(guest);
    const code = await createRoom(host, "1+0", false);
    await joinRoom(guest, code);
    await inGame(host, guest);
    await playMove([host, guest], "e2e4");
    await playMove([host, guest], "e7e5");
    await shot(host, "08-clock-running");
    // White to move and never does: the server flags white after a minute.
    for (const player of [host, guest]) {
      await expect(player.page.locator('[data-result-reason="timeout"]')).toBeVisible({
        timeout: 90_000,
      });
      await expect(player.page.locator("[data-result-casual]")).toBeVisible();
    }
    await shot(host, "09-timeout-result-host");
    await shot(guest, "10-timeout-result-guest");
  } finally {
    await host.context.close();
    await guest.context.close();
  }
});

test("a dropped connection recovers and the game goes on", async ({ browser }) => {
  const host = await newPlayer(browser, "Elena");
  const guest = await newPlayer(browser, "Farid");
  try {
    await openLobby(host);
    await openLobby(guest);
    const code = await createRoom(host, "10+0", false);
    await joinRoom(guest, code);
    await inGame(host, guest);
    await playMove([host, guest], "e2e4");
    await playMove([host, guest], "e7e5");

    await dropSockets();
    await expect(host.page.locator("[data-conn]")).toBeVisible();
    await shot(host, "11-reconnecting-banner");
    // A move made while the link is down still arrives.
    await playMove([host, guest], "g1f3");
    for (const player of [host, guest]) {
      await expect(player.page.locator("[data-conn]")).toHaveCount(0, { timeout: 40_000 });
    }
    await playMove([host, guest], "b8c6");
    await shot(guest, "12-after-recovery");
  } finally {
    await host.context.close();
    await guest.context.close();
  }
});
