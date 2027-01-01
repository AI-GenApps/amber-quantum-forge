import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test.skip(process.env.DUO_PARTY_TEST !== "1", "Requires multi-phone rooms");
// The local Worker sometimes never answers an asset request, so read the same build from disk.
async function localAssets(...pages: Page[]) {
  for (const p of pages)
    await p.route("**/assets/*.{js,css}", (route) =>
      route.fulfill({ path: `dist${new URL(route.request().url()).pathname}` }),
    );
}
async function capture(page: Page, name: string) {
  const dir = process.env.GOMOKU_CAPTURES;
  if (!dir) return;
  const size = page.viewportSize()!;
  await page.screenshot({ path: `${dir}/${name}.png`, animations: "disabled" });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.screenshot({ path: `${dir}/${name}-360.png`, animations: "disabled" });
  await page.setViewportSize(size);
}
const fits = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(0);

/** A tap picks the point and Place plays it. */
async function play(page: Page, seat: "p1" | "p2", x: number, y: number) {
  // Tapping the picked point again would already place the stone.
  const picked = page.locator(`[data-testid="gomoku-aim"][data-cell="${y * 15 + x}"]`);
  if (!(await picked.count())) await page.getByTestId(`gomoku-tap-${x}-${y}`).click();
  await page.getByTestId(`gomoku-place-${seat}`).click();
}
// The first mover fills row 8 to five; the other stays on row 6.
const line = Array.from({ length: 9 }, (_, i) => [3 + (i >> 1), i % 2 ? 6 : 8] as const);

test("two phones play Gomoku to a result", async ({ page: host, browser }) => {
  test.setTimeout(180000);
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.setViewportSize({ width: 390, height: 844 });
  await localAssets(host, guest);
  await enter(host, guest, await create(host));
  await tile(host, "gomoku").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  const board = (p: Page) => p.locator(".gmk--online");
  for (const p of [host, guest]) await expect(board(p)).toBeVisible({ timeout: 15000 });
  await expect(host.locator("[data-live=true]")).toBeVisible();

  const enabled = '.gmk--online[data-enabled="true"]';
  for (const [i, [x, y]] of line.entries()) {
    let active: Page | undefined;
    await expect
      .poll(
        async () => {
          for (const p of [host, guest])
            if (
              (await p.locator(enabled).isVisible()) &&
              (await board(p).getAttribute("data-moves")) === String(i)
            )
              active = p;
          return !!active;
        },
        { timeout: 20000 },
      )
      .toBe(true);
    const page = active!;
    const seat = (await board(page).getAttribute("data-testid"))!.slice(-2) as "p1" | "p2";
    if (i === 0) await capture(page, "room-start");
    if (i === 6) {
      // A taken point cannot be played.
      await page.getByTestId(`gomoku-tap-${3}-${8}`).click();
      await expect(page.getByTestId(`gomoku-place-${seat}`)).toBeDisabled();
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator(enabled)).toBeVisible({ timeout: 20000 });
      await expect(page.locator("[data-stone]")).toHaveCount(6);
      await page.getByTestId(`gomoku-tap-${x}-${y}`).click();
      await capture(page, "room-play");
    }
    await play(page, seat, x, y);
    for (const p of [host, guest]) await expect(p.locator("[data-stone]")).toHaveCount(i + 1);
  }
  for (const p of [host, guest]) {
    await expect(p.locator(".match-overlay")).toContainText(/You win!|wins/, { timeout: 15000 });
    await expect(p.getByTestId("gomoku-win")).toHaveCount(1);
    await fits(p);
  }
  await capture(host, "room-result");
  await capture(guest, "room-result-guest");
  await guest.close();
});

test("one phone: two friends play Gomoku to a result across the table", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await localAssets(page);
  await page.goto("/games/gomoku/play/local");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
    timeout: 12000,
  });
  const table = page.getByTestId("gomoku-table");
  await expect(page.locator(".gmk-over .duo-banner")).toHaveCount(0);
  await capture(page, "start");
  for (const [i, [x, y]] of line.entries()) {
    await expect(table).toHaveAttribute("data-moves", String(i));
    const seat = (await table.getAttribute("data-turn")) as "p1" | "p2";
    if (i === 6) {
      await page.getByTestId(`gomoku-tap-${x}-${y}`).click();
      await capture(page, "play");
    }
    await play(page, seat, x, y);
  }
  await expect(page.locator(".gmk-over .duo-banner").first()).toContainText(/wins/, {
    timeout: 10000,
  });
  await expect(page.getByTestId("gomoku-win")).toHaveCount(1);
  await fits(page);
  await capture(page, "result");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "match-end", {
    timeout: 10000,
  });
  await capture(page, "match-end");
});

for (const [locale, name] of [
  ["es-ES", "es"],
  ["pt-BR", "pt"],
] as const)
  test.describe(`on a ${locale} phone`, () => {
    test.use({ locale, viewport: { width: 390, height: 844 } });
    test("one phone plays Gomoku against the bot without widening the page", async ({ page }) => {
      await localAssets(page);
      await page.goto("/games/gomoku/play/bot");
      await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
        timeout: 12000,
      });
      const table = page.getByTestId("gomoku-table");
      for (let i = 0; i < 4; i++) {
        await expect(table).toHaveAttribute("data-turn", "p1", { timeout: 20000 });
        const moved = Number(await table.getAttribute("data-moves"));
        // Any free point near the centre; the bot may have taken some.
        for (const x of [7, 6, 8, 5, 9, 4, 10]) {
          await page.getByTestId(`gomoku-tap-${x}-7`).click();
          if (await page.getByTestId("gomoku-place-p1").isEnabled()) break;
        }
        await page.getByTestId("gomoku-place-p1").click();
        await expect
          .poll(async () => Number(await table.getAttribute("data-moves")))
          .toBeGreaterThan(moved);
      }
      await expect(table).toHaveAttribute("data-turn", "p1", { timeout: 20000 });
      await fits(page);
      await capture(page, `play-${name}`);
    });
  });
