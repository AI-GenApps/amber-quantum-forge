import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";

async function sizes(tv: Page, stage: string) {
  for (const width of [1280, 1920, 3840]) {
    await tv.setViewportSize({ width, height: (width * 9) / 16 });
    const fits = await tv
      .locator(".tv-card,.tv button,.tv-middle,.tv-race>svg,.tv header")
      .evaluateAll(async (elements) => {
        await document.fonts.ready;
        return elements.every((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.left >= innerWidth * 0.05 &&
            r.right <= innerWidth * 0.95 &&
            r.top >= innerHeight * 0.05 &&
            r.bottom <= innerHeight * 0.95
          );
        });
      });
    if (width !== 3840) await capture(tv, stage + "-" + width);
    expect(fits).toBe(true);
  }
  await tv.setViewportSize({ width: 1280, height: 720 });
}
async function begin(tv: Page, phones: Page[], game: string) {
  const host = phones[0]!;
  const link = await create(host);
  for (const p of phones.slice(1)) await enter(host, p, link);
  await connect(tv, host);
  await tile(host, game).click();
  for (const p of phones) await button(p, "Ready").click({ timeout: 15000 });
  await button(host, "Start game").click({ timeout: 15000 });
  await expect(host.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
}
for (const size of [3, 5]) {
  test(
    "Poker TV follows " + size + " players to showdown and result",
    async ({ page, browser }) => {
      const tv = await browser.newPage();
      const phones = [
        page,
        ...(await Promise.all(Array.from({ length: size - 1 }, () => browser.newPage()))),
      ];
      await begin(tv, phones, "poker");
      await expect(tv.locator(".tv-pocket i")).toHaveCount(size * 2);
      if (size === 5) await sizes(tv, "poker-preflop");
      for (const [street, count] of [0, 3, 4, 5].entries()) {
        await expect(tv.locator(".tv-middle .tv-face")).toHaveCount(count);
        if (count === 5 && size === 5) await sizes(tv, "poker-river");
        for (let j = 0; j < size; j++) {
          const i = ((street ? 1 : 3) + j) % size;
          await expect(tv.locator(".tv-seat[data-turn=true] .tv-avatar")).toHaveAttribute(
            "data-seat",
            String(i + 1),
          );
          await phones[i]!.getByRole("button", { name: /^(Check|Call \d+)$/ }).click();
        }
      }
      await expect(tv.locator(".tv-pocket .tv-face")).toHaveCount(size * 2);
      await expect(
        tv
          .locator(".tv-seat")
          .filter({ hasText: /Won \d+/ })
          .first(),
      ).toBeVisible();
      if (size === 5) await sizes(tv, "poker-showdown");
      await expect(tv.locator(".tv-win")).toHaveText(/wins|Draw/, { timeout: 10000 });
      if (size === 5) await sizes(tv, "poker-result");
      if (size === 3) {
        for (const p of phones) await button(p, "Play again").click();
        await button(page, "Start game").click();
        await expect(tv.locator(".tv-seat .tv-avatar [title=Dealer]")).toHaveCount(1);
        await expect(tv.locator('.tv-avatar[data-seat="2"] [title=Dealer]')).toBeVisible();
        await expect(tv.locator(".tv-pocket i")).toHaveCount(6);
        await expect(tv.locator(".tv-middle .tv-face")).toHaveCount(0);
      }
      await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
    },
  );
}
test("Snakes TV follows five phones through reload and the finish", async ({ page, browser }) => {
  test.setTimeout(180000);
  const tv = await browser.newPage();
  const phones = [page, ...(await Promise.all(Array.from({ length: 4 }, () => browser.newPage())))];
  await begin(tv, phones, "snakes-ladders");
  const grid = tv.locator(".tv-race>svg");
  await expect(grid).toHaveAttribute("data-move", "0");
  for (let i = 0; i < 2000; i++) {
    const phone = phones[i % 5]!;
    if (i === 7) {
      const positions = await grid
        .locator("[data-square]")
        .evaluateAll((els) => els.map((el) => el.getAttribute("data-square")));
      await tv.reload();
      await expect(grid).toHaveAttribute("data-move", String(i));
      expect(
        await grid
          .locator("[data-square]")
          .evaluateAll((els) => els.map((el) => el.getAttribute("data-square"))),
      ).toEqual(positions);
    }
    if (i === 15) {
      await grid.evaluate(async (el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
      );
      await sizes(tv, "snakes-mid");
      await tv.emulateMedia({ reducedMotion: "reduce" });
    }
    await button(phone, "Roll").click({ delay: 110 });
    await expect(grid).toHaveAttribute("data-move", String(i + 1));
    if (i >= 15)
      expect(await grid.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    if (await grid.locator('[data-square="100"]').count()) break;
  }
  await expect(tv.locator(".tv-win")).toContainText("wins");
  await sizes(tv, "snakes-result");
  await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
});

test("TV traces a ladder and a snake, keeps a paused board and respects reduced motion", async ({
  page,
}) => {
  const players = [1, 4];
  const base = {
    game: "snakes-ladders",
    title: "Room",
    players,
    waiting: [],
    live: true,
    members: players.map((seat) => ({
      seat,
      name: "W".repeat(20),
      online: true,
      ready: true,
      wins: 0,
    })),
  };
  let display: (
    turn: number,
    positions: number[],
    move: number,
    die: number,
    paused?: boolean,
  ) => void;
  await page.routeWebSocket("**/parties/tv", (socket) =>
    socket.send(JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) })),
  );
  await page.routeWebSocket(/\/signal\?version=/, (socket) =>
    socket.onMessage(() => {
      display = (turn, positions, move, die, paused = false) =>
        socket.send(
          JSON.stringify({
            ...base,
            turn,
            paused,
            race: { seats: players, turn, positions, move, die, winner: null },
          }),
        );
      display(1, [0, 38], 20, 1);
    }),
  );
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this.hasAttribute("data-square") && Array.isArray(frames))
        this.setAttribute("data-steps", String(frames.length));
      return animate.call(this, frames, options);
    };
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/tv");
  const piece = (seat: number) => page.locator(`[data-square][data-seat="${seat}"]`);
  await expect(piece(1)).toHaveAttribute("data-square", "0");
  display!(4, [24, 38], 21, 3);
  await expect(piece(1)).toHaveAttribute("data-steps", "5");
  display!(1, [24, 15], 22, 3);
  await expect(piece(4)).toHaveAttribute("data-steps", "36");
  display!(1, [24, 15], 22, 3, true);
  await expect(page.getByText("Paused").first()).toBeVisible();
  await expect(piece(4)).toHaveAttribute("data-square", "15");
  await page.emulateMedia({ reducedMotion: "reduce" });
  display!(4, [25, 15], 23, 1);
  await expect(piece(1)).toHaveAttribute("data-square", "25");
  await expect(piece(1)).toHaveAttribute("data-steps", "5");
  await button(page, "Leave TV").click();
  await expect(button(page, "Confirm leave")).toBeVisible();
  await sizes(page, "snakes-long");
});
