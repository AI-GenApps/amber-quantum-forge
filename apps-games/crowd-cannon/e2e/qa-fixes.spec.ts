import { expect, type Page, test } from "@playwright/test";
import { seedProfile, seedStorage } from "./helpers";

/** Regression checks for the Codex browser QA findings that are about what the screen looks like. */

const openSettings = async (page: Page): Promise<void> => {
  await seedStorage(page, seedProfile({ cleared: 6, onboarded: true, progress: { gems: 100 } }));
  await page.goto("/");
  await page.getByRole("button", { name: "Settings" }).click();
};

test.describe("high contrast keeps the off-state switch visible", () => {
  test("an off switch shows a thumb that differs from its track, on a small phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    // No colour transitions, so the colours read here are the settled ones.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openSettings(page);
    for (const name of ["Sound effects", "Music", "Haptics (vibration)"]) {
      await page.getByRole("switch", { name }).click();
    }
    await page.getByRole("switch", { name: "High contrast" }).click();
    await expect(page.locator(":root")).toHaveAttribute("data-contrast", "true");

    const result = await page.evaluate(() => {
      const channel = (v: number): number => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (css: string): number => {
        const [r = 0, g = 0, b = 0] = (css.match(/[\d.]+/g) ?? []).map(Number);
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const ratio = (a: string, b: string): number => {
        const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
        return (hi + 0.05) / (lo + 0.05);
      };
      return [...document.querySelectorAll<HTMLElement>(".wg-toggle")].map((toggle) => {
        const track = toggle.querySelector<HTMLElement>(".wg-toggle__track");
        const thumb = toggle.querySelector<HTMLElement>(".wg-toggle__thumb");
        const trackBg = track ? getComputedStyle(track).backgroundColor : "";
        const thumbBg = thumb ? getComputedStyle(thumb).backgroundColor : "";
        return {
          label: toggle.querySelector(".wg-toggle__label")?.textContent ?? "",
          on: toggle.getAttribute("aria-checked") === "true",
          ratio: ratio(trackBg, thumbBg),
        };
      });
    });
    expect(result).toHaveLength(6);
    expect(result.filter((r) => !r.on).length).toBeGreaterThanOrEqual(4);
    for (const row of result) {
      // WCAG 1.4.11: a control state needs 3:1 against what it sits on.
      expect(row.ratio, `${row.label} (${row.on ? "on" : "off"})`).toBeGreaterThanOrEqual(3);
    }
  });
});

test.describe("the Equipped label stays inside its button", () => {
  for (const [width, height] of [
    [360, 640],
    [390, 844],
  ] as const) {
    test(`at ${width}px wide every skin button fits its text`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await seedStorage(page, seedProfile({ cleared: 6, onboarded: true }));
      await page.goto("/");
      await page.getByRole("button", { name: "Upgrades" }).click();
      const equipped = page.getByRole("button", { name: "Equipped" });
      await equipped.scrollIntoViewIfNeeded();
      await expect(equipped).toBeVisible();
      const fits = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".cc-skin .wg-btn")].map((button) => {
          const range = document.createRange();
          range.selectNodeContents(button);
          const text = range.getBoundingClientRect();
          const box = button.getBoundingClientRect();
          return {
            label: button.textContent ?? "",
            overflow: button.scrollWidth - button.clientWidth,
            left: text.left - box.left,
            right: box.right - text.right,
          };
        }),
      );
      expect(fits.length).toBe(3);
      for (const fit of fits) {
        expect(fit.overflow, fit.label).toBeLessThanOrEqual(0);
        expect(fit.left, fit.label).toBeGreaterThanOrEqual(0);
        expect(fit.right, fit.label).toBeGreaterThanOrEqual(0);
      }
    });
  }
});

test("the page has a favicon, so the browser never asks for /favicon.ico and gets a 404", async ({
  page,
  request,
}) => {
  const bad: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400) bad.push(`${response.status()} ${response.url()}`);
  });
  await seedStorage(page, seedProfile({ cleared: 1, onboarded: true }));
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  const href = await page.locator("link[rel='icon']").getAttribute("href");
  expect(href).toBe("/favicon.png");
  const icon = await request.get(href ?? "/missing");
  expect(icon.status()).toBe(200);
  expect(icon.headers()["content-type"]).toContain("image/png");
  expect(bad).toEqual([]);
});
