import { expect, type Page } from "@playwright/test";
import { button } from "./group-helpers";
export async function capture(p: Page, name: string) {
  if (process.env.TV_SHOTS)
    await p.screenshot({ path: process.env.TV_SHOTS + "/" + name + ".png" });
}

export async function connect(tv: Page, p: Page) {
  await tv.setViewportSize({ width: 1280, height: 720 });
  await tv.goto("/tv");
  await expect(tv.locator(".tv-qr img")).toBeVisible();
  await capture(tv, "connect");
  await button(p, "Room menu").click();
  await button(p, "Show on TV").click();
  await expect(p.getByLabel("TV code", { exact: true })).toBeVisible();
  await capture(p, "sheet");
  await p
    .getByLabel("TV code", { exact: true })
    .fill((await tv.locator(".tv-qr b").innerText()).toLowerCase());
  await button(p, "Connect TV").click();
  await expect(tv.locator(".tv-list")).toBeVisible();
  await button(p, "Done").last().click();
  await button(p, "Done").click();
}

export async function picture(tv: Page, slug: string) {
  for (const width of [1920, 1280]) {
    await tv.setViewportSize({ width, height: (width * 9) / 16 });
    await tv.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      );
    });
    expect(
      await tv
        .locator(".tv-phone>svg,.public-board>svg,.tv-panel,.tv-who,.tv button")
        .evaluateAll((els) =>
          els.every((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left >= innerWidth * 0.05 &&
              r.right <= innerWidth * 0.95 &&
              r.top >= innerHeight * 0.05 &&
              r.bottom <= innerHeight * 0.95
            );
          }),
        ),
    ).toBe(true);
    if (width === 1280) await capture(tv, slug);
  }
}
