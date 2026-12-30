import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";
import { inspectLooks, phonesAtSizes, selectLook, tvSizes } from "./tv-layout";

test("Ludo home and search open a room without local modes", async ({ page }) => {
  await page.goto("/");
  await tile(page, "ludo").click();
  await expect(page.getByTestId("start")).toHaveCount(0);
  await button(page, "Create room · 2–4 players").click();
  await expect(button(page, "Create invite")).toBeVisible();
  await page.goto("/");
  await button(page, "Search games").click();
  await page.getByRole("searchbox").fill("ludo");
  await page.getByRole("dialog").getByRole("button", { name: /Ludo/ }).first().click();
  await expect(button(page, "Create room · 2–4 players")).toBeVisible();
});
test("Ludo full match with four players, watcher, phone and TV reloads", async ({
  page,
  browser,
}) => {
  test.setTimeout(720000);
  const tv = await browser.newPage();
  const phones = [page, ...(await Promise.all(Array.from({ length: 4 }, () => browser.newPage())))];
  const themed = process.env.THEME_ROOMS === "1";
  if (themed) await Promise.all(phones.map(selectLook));
  const link = await create(page);
  for (const p of phones.slice(1)) await enter(page, p, link);
  await connect(tv, page);
  await tile(page, "ludo").click();
  for (const p of phones.slice(0, 4)) await button(p, "Ready").click({ timeout: 15000 });
  const watcher = phones[4]!;
  const screen = tv.locator(".tv-contest");
  await expect(screen.locator(".tv-standing")).toHaveCount(4);
  await expect(watcher.locator(".ludo-board")).toBeVisible();
  await expect(watcher.locator(".ludo-actions")).toHaveCount(0);
  await expect(button(page, "Roll dice")).toBeEnabled({ timeout: 15000 });
  const nextTap = new Map<number, number>();
  let photographed = false,
    captured = false;
  for (let seq = 0; seq < 3000; seq++) {
    await tv.waitForFunction(
      (n) => document.querySelector(".tv-contest")?.getAttribute("data-seq") === String(n),
      seq,
      { timeout: 15000 },
    );
    if (await tv.locator(".tv-win").count()) break;
    const seat = Number(await screen.getAttribute("data-turn"));
    const p = phones[seat - 1]!,
      q = phones[seat % 4]!;
    await p.waitForFunction(
      (n) => document.querySelector(".room-field")?.getAttribute("data-move") === String(n),
      seq,
      { timeout: 15000 },
    );
    const actions = p.locator(".ludo-actions button");
    if (!(await actions.count())) continue;
    const delay = (nextTap.get(seat) ?? 0) - Date.now();
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    nextTap.set(seat, Date.now() + 200);
    if (!photographed && (await actions.count()) > 1 && seq > 50) {
      photographed = true;
      await phonesAtSizes(p, q, "ludo");
      if (themed) {
        await inspectLooks(phones, "ludo");
        for (const phone of phones) {
          await phone.setViewportSize({ width: 360, height: 740 });
          await capture(
            phone,
            "ludo-" + (await phone.locator("html").getAttribute("data-duo-theme")) + "-360",
          );
        }
      }
      await tvSizes(tv, "ludo-playing");
      await p.setViewportSize({ width: 568, height: 320 });
      expect(
        await p
          .locator(".contest")
          .evaluate(
            (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
          ),
      ).toBe(true);
      await p.setViewportSize({ width: 390, height: 844 });
      const position = await tv.locator(".ludo-board").innerHTML();
      await Promise.all([p.reload(), tv.reload()]);
      await expect(screen).toHaveAttribute("data-seq", String(seq));
      await expect(actions.first()).toBeVisible();
      expect(await tv.locator(".ludo-board").innerHTML()).toBe(position);
      for (const phone of [...phones, tv]) await phone.emulateMedia({ reducedMotion: "reduce" });
      await p.locator(".ludo-hit").first().click();
      continue;
    }
    if (!captured && Number(await tv.locator(".ludo-board").getAttribute("data-capture"))) {
      captured = true;
      await expect(screen).toContainText("Captured");
      await tvSizes(tv, "ludo-capture");
    }
    const launch = actions.filter({ hasText: "Start" });
    await ((await launch.count()) ? launch : actions).first().dispatchEvent("click");
  }
  expect(photographed).toBe(true);
  await expect(tv.locator(".tv-win")).toHaveText(/wins/);
  await tvSizes(tv, "ludo-result");
  for (const p of phones.slice(0, 4)) await expect(button(p, "Play again")).toBeVisible();
  await expect(button(watcher, "Play again")).toHaveCount(0);
  const next = tv.locator(".tv-next");
  await expect(next).toContainText("0 of 4 ready", { timeout: 25000 });
  await expect(next).toContainText("Ludo");
  await expect(next).toContainText("In line · Gem");
  await capture(tv, "ludo-rematch");
  await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
});

test("Ludo shows every stack count and owner inside the piece", async ({ page }) => {
  const seats = [1, 2, 3, 4];
  const members = seats.map((seat, i) => ({
    seat,
    name: ["Sun", "Star", "Moon", "Heart"][i],
    online: true,
    ready: true,
    wins: 0,
  }));
  let show: (n: number) => void;
  await page.routeWebSocket("**/parties/tv", (socket) =>
    socket.send(JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) })),
  );
  await page.routeWebSocket(/\/signal\?version=/, (socket) =>
    socket.onMessage(() => {
      show = (n) => {
        const view = {
          game: "ludo",
          seats,
          turn: 1,
          winner: null,
          attempt: 1,
          order: seats,
          pending: false,
          last: { seat: 1, die: 6, piece: 1, from: -1, captured: [], triple: false },
          rows: seats.map((seat, corner) => ({
            seat,
            corner,
            pieces: Array.from({ length: 4 }, (_, i) => (i < n ? corner * 2 : i === 3 ? -1 : 12)),
          })),
        };
        socket.send(
          JSON.stringify({
            members,
            title: "Ludo",
            game: view.game,
            live: true,
            paused: false,
            players: seats,
            waiting: [],
            turn: 1,
            contest: { seq: n * 2, view },
          }),
        );
      };
      show(2);
    }),
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/tv");
  const stacks = page.locator(".ludo-stack");
  await expect(stacks).toHaveCount(4);
  for (const count of [2, 3, 4]) {
    show!(count);
    await expect(stacks).toHaveText(["A", "B", "C", "D"].map((letter) => letter + "×" + count));
    for (const width of [1280, 1920]) {
      await page.setViewportSize({ width, height: (width * 9) / 16 });
      await page.evaluate(() => document.fonts.ready);
      expect(
        await stacks.locator("text").evaluateAll((els) =>
          els.every((el) => {
            const box = el.getBoundingClientRect(),
              rim = el.parentElement!.previousElementSibling!.getBoundingClientRect();
            return box.left > rim.left && box.right < rim.right && box.height > 14;
          }),
        ),
      ).toBe(true);
      if (width === 1280 && count === 2) await capture(page, "ludo-stack");
    }
  }
});
