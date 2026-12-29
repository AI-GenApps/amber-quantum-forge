import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

async function center(page: Page, seat: string, square: string) {
  const box = await page.getByTestId(`chs-sq-${seat}-${square}`).boundingBox();
  if (!box) throw Error(`Missing square ${square}`);
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
}

test.use({ hasTouch: true });

for (const kingSide of [true, false]) {
  test(`both seats castle via the ${kingSide ? "king" : "queen"}side rook`, async ({
    page: host,
    browser,
  }) => {
    const guest = await browser.newPage({ hasTouch: true, viewport: host.viewportSize() });
    await enter(host, guest, await create(host));
    await tile(host, "chess").click();
    for (const page of [host, guest]) await button(page, "Ready").click();
    for (const page of [host, guest])
      await expect(page.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
    const moves = kingSide
      ? "e2e4 e7e5 g1f3 g8f6 f1e2 f8e7"
      : "d2d4 d7d5 b1c3 b8c6 c1f4 c8f5 d1d2 d8d7";
    const players = [
      [host, "p1", "1"],
      [guest, "p2", "8"],
    ] as const;
    for (const [i, move] of moves.split(" ").entries()) {
      const [page, seat] = i % 2 ? players[1] : players[0];
      await expect(page.getByTestId(`chs-${seat}`)).toHaveAttribute("data-enabled", "true", {
        timeout: 15000,
      });
      for (const square of [move.slice(0, 2), move.slice(2)])
        await page.touchscreen.tap(...(await center(page, seat, square)));
    }
    for (const [page, seat, rank] of players) {
      await expect(page.getByTestId(`chs-${seat}`)).toHaveAttribute("data-enabled", "true");
      await page.reload();
      for (const phone of [host, guest])
        await expect(phone.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
      const king = (kingSide ? "g" : "c") + rank;
      const rook = (kingSide ? "f" : "d") + rank;
      const start = await center(page, seat, `e${rank}`);
      const end = await center(page, seat, (kingSide ? "h" : "a") + rank);
      const drag = kingSide === (page === guest);
      if (drag) {
        await page.mouse.move(...start);
        await page.mouse.down();
      } else await page.touchscreen.tap(...start);
      await expect(page.getByTestId(`chs-hint-${seat}-${king}`)).toBeVisible();
      if (drag) {
        await page.mouse.move(...end, { steps: 5 });
        await page.mouse.up();
      } else await page.touchscreen.tap(...end);
      for (const [phone, side] of players) {
        await expect(phone.getByTestId(`chs-piece-${side}-${king}`)).toHaveAttribute(
          "data-kind",
          "king",
        );
        await expect(phone.getByTestId(`chs-piece-${side}-${rook}`)).toHaveAttribute(
          "data-kind",
          "rook",
        );
      }
    }
    await guest.close();
  });
}
