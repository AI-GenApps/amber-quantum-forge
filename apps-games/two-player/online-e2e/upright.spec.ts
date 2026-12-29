import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile, watch } from "./group-helpers";

async function theme(page: Page, name: string) {
  if (process.env.THEME_ROOMS !== "1") return;
  await page.goto("/settings/appearance");
  await page
    .locator(".samples button")
    .filter({ hasText: new RegExp(name, "i") })
    .click();
  await button(page, "Apply").click();
  await expect(page.locator("html")).toHaveAttribute("data-duo-theme", name);
  await expect(button(page, "Apply")).toBeEnabled();
}

for (const game of ["tug-of-war", "air-hockey", "pool-8", "chess"]) {
  test(`landscape guidance in ${game}`, async ({ browser, page: guest }) => {
    const host = await browser.newPage({
      hasTouch: true,
      viewport: { width: 844, height: 390 },
      reducedMotion: "reduce",
    });
    try {
      await guest.setViewportSize({ width: 667, height: 375 });
      await theme(host, "pop");
      await enter(host, guest, await create(host));
      await tile(host, game).click();
      for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
      const hint = host.locator(".upright-hint");
      const board = host.locator(".online-board");
      const check = await watch(host, ".online-board");
      await expect(board).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
      await expect(guest.locator('.online-board[data-phase="playing"]')).toBeVisible();
      await expect(guest.locator(".upright-hint")).toHaveCount(0);
      if (game === "chess") {
        await expect(hint).toHaveCount(0);
        return;
      }
      for (const [width, height] of [
        [844, 390],
        [667, 375],
      ] as const) {
        await host.setViewportSize({ width, height });
        await expect(hint).toBeVisible();
        await expect(hint).toHaveText("Turn your phone upright");
        await expect(hint).toHaveCSS("pointer-events", "none");
        const box = await hint.boundingBox();
        if (!box) throw Error("Missing orientation hint");
        const field = host.locator(".room-field");
        const bounds = await field.boundingBox();
        if (!bounds) throw Error("Missing room field");
        expect(box.y).toBeGreaterThan(bounds.y);
        expect(box.y + box.height).toBeLessThan(bounds.y + bounds.height);
        const area = await board.boundingBox();
        await hint.evaluate((el) => (el.style.display = "none"));
        expect(await board.boundingBox()).toEqual(area);
        await hint.evaluate((el) => el.style.removeProperty("display"));
        if (game === "tug-of-war") {
          const flag = await host.getByTestId("tug-flag-p1").boundingBox();
          expect(flag?.x).toBeGreaterThan(box.x + box.width);
          const pull = await host.getByTestId("tug-p1").getAttribute("data-pull");
          await host.touchscreen.tap(box.x + 20, box.y + 20);
          await expect(host.getByTestId("tug-p1")).not.toHaveAttribute("data-pull", String(pull));
        }
        await host.setViewportSize({ width: 390, height: 844 });
        await expect(hint).toHaveCount(0);
        await check();
      }
      await host.setViewportSize({ width: 1024, height: 768 });
      await expect(hint).toHaveCount(0);
      await host.setViewportSize({ width: 844, height: 390 });
      await expect(hint).toBeVisible();
      await button(host, "Game menu").tap();
      await expect(hint).toBeHidden();
      await check();
    } finally {
      await host.close();
    }
  });
}
