import { type Browser, expect, type Page } from "@playwright/test";
import { button } from "./group-helpers";
import { capture } from "./tv-capture";
export async function tvSizes(tv: Page, stage: string) {
  for (const width of [1280, 1920, 3840]) {
    await tv.setViewportSize({ width, height: (width * 9) / 16 });
    await tv.evaluate(() => document.fonts.ready);
    expect(
      await tv
        .locator(".tv-standing,.tv button,.tv-play>svg,.tv-current,.tv-win,.tv-options,.tv header")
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
    if (width === 1280) await capture(tv, stage);
  }
  await tv.setViewportSize({ width: 1280, height: 720 });
}
export async function phonesAtSizes(p: Page, q: Page, game: string) {
  for (const [role, phone] of [
    ["acting", p],
    ["waiting", q],
  ] as const) {
    for (const size of [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
    ]) {
      await phone.setViewportSize(size);
      await expect(phone.locator(".contest")).toHaveAttribute(
        "data-acting",
        String(role === "acting"),
      );
      expect(
        await phone
          .locator(".contest")
          .evaluate(
            (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
          ),
      ).toBe(true);
      await capture(phone, game + "-" + role + "-" + size.width);
    }
  }
}
const looks = ["pop", "rush", "club", "puff", "byte"];
export async function selectLook(phone: Page, i: number) {
  const theme = looks[i]!;
  await phone.goto("/settings/appearance");
  await phone
    .locator(".samples button")
    .filter({ hasText: new RegExp(theme, "i") })
    .click();
  await button(phone, "Apply").click();
  await expect(button(phone, "Apply")).toBeEnabled();
  await expect(phone.locator("html")).toHaveAttribute("data-duo-theme", theme);
}
export async function inspectLooks(phones: Page[], game: string) {
  for (const [i, p] of phones.entries()) {
    await expect(p.locator("html")).toHaveAttribute("data-duo-theme", looks[i]!);
    for (const size of [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
    ]) {
      await p.setViewportSize(size);
      await p.evaluate(() => document.fonts.ready);
      await capture(p, game + "-" + looks[i] + "-" + size.width);
      const overflow = await p
        .locator(".contest,.contest-sheet button,.contest-totals")
        .evaluateAll((els) =>
          els
            .filter(
              (el) => el.clientWidth + 1 < el.scrollWidth || el.clientHeight + 1 < el.scrollHeight,
            )
            .map((el) => [el.className || el.textContent, el.scrollWidth, el.scrollHeight]),
        );
      expect(overflow, looks[i] + " at " + size.width).toEqual([]);
    }
  }
}
/** Joins during a match: the watcher's banner keeps both of its dashed sides on the screen. */
export async function watching(browser: Browser, host: Page, link: string, banner: string) {
  const late = await browser.newPage({ viewport: { width: 360, height: 740 } });
  await late.goto(link);
  await button(late, "Ask to join").click();
  await button(host, "Game menu").click();
  await button(host, "Let them in").click({ timeout: 15000 });
  const line = late.locator(banner);
  await expect(line).toBeVisible({ timeout: 15000 });
  const box = (await line.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  await late.close();
}
