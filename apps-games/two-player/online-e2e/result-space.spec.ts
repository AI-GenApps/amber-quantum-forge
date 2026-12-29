import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test.use({ hasTouch: true, viewport: { width: 320, height: 568 } });

test("room results leave the full checkmate position visible on both phones", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ hasTouch: true, viewport: host.viewportSize() });
  await enter(host, guest, await create(host));
  await tile(host, "chess").tap();
  for (const p of [host, guest]) await button(p, "Ready").tap();
  await expect(guest.locator(".chs-board")).toBeVisible();
  await expect(host.getByText("Your turn")).toBeVisible();
  for (const [player, move] of [
    [host, "f2f3"],
    [guest, "e7e5"],
    [host, "g2g4"],
    [guest, "d8h4"],
  ] as const) {
    await expect(player.locator(".chs")).toHaveAttribute("data-enabled", "true");
    for (const square of [move.slice(0, 2), move.slice(2)]) {
      const tile = await player.locator(`.chs-sq[data-testid$="-${square}"]`).boundingBox();
      if (!tile) throw Error("Missing chess square");
      await player.touchscreen.tap(tile.x + tile.width / 2, tile.y + tile.height / 2);
      if (square === move.slice(0, 2))
        await expect(player.locator(".chs")).toHaveAttribute("data-selected", square);
    }
  }
  for (const p of [host, guest]) {
    await expect(button(p, "Play again")).toBeVisible();
    for (const [width, height] of [
      [320, 568],
      [844, 390],
    ] as const) {
      await p.setViewportSize({ width, height });
      await expect
        .poll(() =>
          p.evaluate(() => {
            const board = document.querySelector(".room-field")?.getBoundingClientRect();
            const sheet = document.querySelector(".match-overlay")?.getBoundingClientRect();
            return board && sheet && (board.bottom <= sheet.top || board.right <= sheet.left);
          }),
        )
        .toBe(true);
      for (const control of await p.locator(".match-overlay :is(button,summary)").all()) {
        expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
    }
  }
  await guest.close();
});

test("Mystery Faces addresses the player whose face was found", async ({ page: host, browser }) => {
  const guest = await browser.newPage({ hasTouch: true, viewport: host.viewportSize() });
  await enter(host, guest, await create(host));
  await tile(host, "mystery-faces").tap();
  for (const p of [host, guest]) await button(p, "Ready").tap();
  for (const [p, index] of [
    [host, 0],
    [guest, 1],
  ] as const) {
    await p.locator('[data-testid^="mf-card-"]').nth(index).tap();
    await button(p, "Confirm").tap();
  }
  await button(host, "Guess").tap();
  await host.locator('[data-testid^="mf-card-"]').nth(1).tap();
  await button(host, "Yes, guess").tap();
  await expect(guest.getByTestId("mf-status-p2")).toHaveText("Sun found your face!");
  await guest.close();
});
