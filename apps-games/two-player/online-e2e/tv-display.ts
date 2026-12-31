import { expect, test } from "@playwright/test";
import { button } from "./group-helpers";
import { capture } from "./tv-capture";

test("long names and five players stay inside the TV safe edge at all target resolutions", async ({
  page,
}) => {
  const seats = [1, 2, 3, 4, 5];
  const members = seats.map((seat) => ({
    seat,
    name: "W".repeat(19) + seat,
    ready: seat <= 2,
    online: seat !== 5,
    wins: 123,
  }));
  const frame = {
    members,
    title: "W".repeat(24),
    game: "poker",
    live: false,
    paused: false,
    players: seats,
    waiting: [],
    turn: 1,
    scores: seats.map(() => 1234),
  };
  await page.routeWebSocket("**/parties/tv", (socket) => {
    socket.send(JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) }));
  });
  await page.routeWebSocket(/\/signal\?version=/, (socket) => {
    socket.onMessage(() => socket.send(JSON.stringify(frame)));
  });
  for (const mode of ["lobby", "live", "paused", "draw"]) {
    frame.live = mode === "live" || mode === "paused";
    frame.paused = mode === "paused";
    if (frame.paused)
      Object.assign(frame, { game: "snakes-ladders", turn: null, scores: undefined });
    if (mode === "draw")
      Object.assign(frame, {
        game: null,
        scores: undefined,
        turn: null,
        last: { game: "poker", players: seats, winner: null, remaining: 20000 },
      });
    await page.goto("/tv");
    await expect(page.locator(mode === "lobby" ? ".tv-row" : ".tv-who")).toHaveCount(5);
    if (frame.paused) await expect(page.getByText("Paused")).toBeVisible();
    if (mode === "draw") await expect(page.locator(".tv-win")).toHaveText("Draw");
    for (const width of [1280, 1920, 3840]) {
      await page.setViewportSize({ width, height: (width * 9) / 16 });
      const fits = await page
        .locator(".tv-card,.tv button,.tv-art,.tv-panel")
        .evaluateAll(async (elements) => {
          await document.fonts.ready;
          return elements.every((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.left >= innerWidth * 0.05 &&
              box.right <= innerWidth * 0.95 &&
              box.top >= innerHeight * 0.05 &&
              box.bottom <= innerHeight * 0.95
            );
          });
        });
      await capture(page, mode + width);
      expect(fits).toBe(true);
    }
  }
});

test("TV fills older screens without dynamic viewport units", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/tv");
  await expect(page.locator(".tv-qr img")).toBeVisible();
  const height = await page.locator(".tv").evaluate((el) => {
    for (const sheet of document.styleSheets)
      for (const rule of sheet.cssRules)
        if (
          rule instanceof CSSStyleRule &&
          rule.selectorText === ".tv" &&
          rule.style.height.includes("dvh")
        )
          rule.style.removeProperty("height");
    return el.getBoundingClientRect().height;
  });
  expect(height).toBe(720);
});

test("New code respects a pairing already accepted by the server", async ({ page }) => {
  let codes = 0;
  await page.routeWebSocket("**/parties/tv", (socket) => {
    codes++;
    socket.send(JSON.stringify({ code: "ABC234" }));
    socket.onMessage(() =>
      socket.send(JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) })),
    );
  });
  await page.routeWebSocket(/\/signal\?version=/, (socket) => {
    socket.onMessage(() =>
      socket.send(
        JSON.stringify({
          members: [{ seat: 1, name: "Moon", wins: 0, ready: false, online: true }],
          title: "Room",
          players: [1],
          waiting: [],
          live: false,
          paused: false,
          game: null,
          turn: null,
        }),
      ),
    );
  });
  await page.goto("/tv");
  await expect(page.locator(".tv-qr img")).toBeVisible();
  await button(page, "New code").click();
  await expect(page.locator(".tv-list")).toBeVisible();
  expect(codes).toBe(1);
});

test("the TV waits for the room to finish pairing and recovers from a refused write", async ({
  page,
}) => {
  let attempts = 0;
  let codes = 0;
  await page.routeWebSocket("**/parties/tv", (socket) => {
    codes++;
    socket.send(
      JSON.stringify(
        codes === 1 ? { room: "a".repeat(64), secret: "b".repeat(64) } : { code: "ABC234" },
      ),
    );
  });
  await page.route("**/tv", (route) =>
    route.request().method() === "POST" ? route.fulfill({ status: 403 }) : route.continue(),
  );
  await page.routeWebSocket(/\/signal\?version=/, (socket) => {
    socket.onMessage(() => {
      attempts++;
      void socket.close({ code: 4001 });
    });
  });
  await page.goto("/tv");
  await expect(page.locator(".tv-qr img")).toBeVisible({ timeout: 10000 });
  expect(attempts).toBeGreaterThan(2);
  expect(await page.evaluate(() => localStorage.getItem("duo.tv"))).toBeNull();
});

test("board colors follow the playing pair after rotation", async ({ page }) => {
  const frame = {
    members: [1, 2, 3].map((seat) => ({
      seat,
      name: "Player " + seat,
      wins: 0,
      ready: false,
      online: true,
    })),
    title: "Room",
    players: [2, 3],
    waiting: [1],
    live: true,
    paused: false,
    game: "checkers",
    turn: 2,
    board: {
      you: "p1",
      turn: "p1",
      winner: null,
      squares: Array.from({ length: 32 }, (_, i) => (i < 12 ? 3 : i >= 20 ? 1 : 0)),
      chain: null,
      quiet: 0,
      plies: 0,
      last: null,
    },
  };
  await page.routeWebSocket("**/parties/tv", (socket) =>
    socket.send(JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) })),
  );
  await page.routeWebSocket(/\/signal\?version=/, (socket) =>
    socket.onMessage(() => socket.send(JSON.stringify(frame))),
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/tv");
  await expect(page.locator(".tv-who small")).toHaveText([/^Red/, /^Blue/]);
  await button(page, "Leave TV").click();
  await capture(page, "rotated");
  const heading = page.locator(".tv-panel header b");
  expect(await heading.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(page.locator(".tv-who .tv-avatar").first()).toHaveAttribute("data-seat", "1");
  await expect(page.locator(".tv-who .tv-avatar").last()).toHaveAttribute("data-seat", "2");
});

test("TV keeps its backdrop, passes the turn and clears the celebration", async ({ page }) => {
  let send: (frame: object) => void;
  await page.routeWebSocket(/.*/, (socket) => {
    send = (frame) => socket.send(JSON.stringify(frame));
    send({ code: "ABCDEF" });
  });
  const room = {
    title: "Game night",
    game: "checkers",
    members: ["Sunny", "Jules"].map((name, i) => ({
      name,
      seat: i + 1,
      online: true,
      ready: i === 0,
      wins: 0,
    })),
    players: [1, 2],
    waiting: [],
    paused: false,
    live: false,
    turn: null,
  };
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/tv");
  await expect(page.locator(".tv-qr img")).toBeVisible();
  const sky = await page.locator(".tv-sky svg").first().elementHandle();
  expect(await sky.evaluate((el) => el.getAnimations()[0]?.playState)).toBe("running");
  send!(room);
  await expect(page.locator(".tv-row")).toHaveCount(2);
  await expect(page.locator(".tv-row .tv-avatar").first()).toHaveCSS("animation-name", "tv-bob");
  const board = {
    you: "p1",
    turn: "p1",
    winner: null,
    chain: null,
    quiet: 0,
    plies: 0,
    last: null,
    squares: Array.from({ length: 32 }, (_, i) => (i < 12 ? 3 : i >= 20 ? 1 : 0)),
  };
  send!({ ...room, live: true, turn: 1, board });
  const active = page.locator(".tv-who[data-turn=true]");
  await expect(active).toContainText("Sunny");
  await button(page, "Leave TV").focus();
  const squares = board.squares.slice();
  squares[20] = 0;
  squares[16] = 1;
  const moved = {
    ...board,
    squares,
    turn: "p2",
    plies: 1,
    last: { from: 20, to: 16, captured: -1 },
  };
  send!({ ...room, live: true, turn: 2, board: moved });
  await expect(page.locator(".ck-trail").last()).toHaveCSS("animation-name", "tv-pulse");
  await expect(active).toContainText("Jules");
  await expect(active).toHaveCSS("animation-name", /tv-breathe/);
  await expect(active.locator(".tv-avatar")).toHaveCSS("animation-name", /tv-bob/);
  await expect(button(page, "Leave TV")).toBeFocused();
  expect(await sky.evaluate((el) => el === document.querySelector(".tv-sky svg"))).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  send!({
    ...room,
    last: {
      board: moved,
      game: "checkers",
      players: room.players,
      winner: "Jules",
      remaining: 2500,
    },
  });
  await expect(page.locator(".tv-confetti i")).toHaveCount(36);
  await expect(page.locator(".tv-winner .tv-avatar")).toHaveAttribute("data-initial", "J");
  for (const width of [1280, 1920]) {
    await page.setViewportSize({ width, height: (width * 9) / 16 });
    expect(
      await page
        .locator(".tv,.tv-panel,.tv-win")
        .evaluateAll((els) =>
          els.every(
            (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
          ),
        ),
    ).toBe(true);
  }
  await expect(page.locator(".tv-list")).toBeVisible();
  await expect(page.locator(".tv-confetti")).toHaveCount(0);
});
