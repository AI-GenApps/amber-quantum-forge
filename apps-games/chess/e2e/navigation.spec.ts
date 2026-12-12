import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { appNav, appNavItem, MOBILE, openDesignHome } from "./helpers";

const SCREENSHOTS = join(tmpdir(), "chess-shared-nav");
mkdirSync(SCREENSHOTS, { recursive: true });

for (const design of ["classic", "studio"] as const) {
  test(`${design} shared navigation stays reachable while Settings scrolls`, async ({
    browser,
  }) => {
    const player = await openDesignHome(browser, design);
    const { page } = player;
    try {
      await page.locator(".ch-app").evaluate((app) => {
        app.style.setProperty("--ch-safe-area-bottom", "34px");
      });
      await page.screenshot({ path: join(SCREENSHOTS, `${design}-home-390x844.png`) });

      const nav = appNav(page);
      await expect(nav).toBeVisible();
      await expect(nav.locator("[data-route]")).toHaveCount(5);
      expect(
        await nav
          .locator("[data-route]")
          .evaluateAll((items) => items.map((item) => item.getAttribute("data-route"))),
      ).toEqual(["home", "stats", "history", "howto", "settings"]);
      await expect(nav.locator(".ch-outlet")).toHaveCount(0);

      const homeTab = appNavItem(page, "home");
      await expect(homeTab).toHaveAttribute("aria-current", "page");
      const homeTabBox = await homeTab.boundingBox();
      if (homeTabBox === null) throw new Error("Home tab has no layout box");
      expect(homeTabBox.y + homeTabBox.height).toBeLessThanOrEqual(MOBILE.height - 34);
      const safeAreaPadding = await nav.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).paddingBottom),
      );
      expect(safeAreaPadding).toBeGreaterThanOrEqual(34);

      await appNavItem(page, "settings").click();
      await expect(page.locator('[data-screen="settings"]')).toBeVisible();
      await page.waitForTimeout(250);
      const settingsTab = appNavItem(page, "settings");
      await expect(settingsTab).toHaveAttribute("aria-current", "page");
      const beforeScroll = await nav.boundingBox();
      if (beforeScroll === null) throw new Error("Settings navigation has no layout box");

      await page.locator(".ch-outlet").evaluate((outlet) => {
        outlet.scrollTop = outlet.scrollHeight;
      });
      await expect(page.getByRole("button", { name: "Reset all progress" })).toBeVisible();
      await page.waitForTimeout(250);
      await page.screenshot({ path: join(SCREENSHOTS, `${design}-settings-bottom-390x844.png`) });

      const afterScroll = await nav.boundingBox();
      if (afterScroll === null) throw new Error("Scrolled navigation has no layout box");
      expect(afterScroll.y).toBeCloseTo(beforeScroll.y, 0);
      expect(afterScroll.height).toBeCloseTo(beforeScroll.height, 0);
      const reset = page.getByRole("button", { name: "Reset all progress" });
      const resetBox = await reset.boundingBox();
      if (resetBox === null) throw new Error("Reset all progress has no layout box");
      expect(resetBox.y + resetBox.height).toBeLessThanOrEqual(afterScroll.y);
      await reset.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.getByRole("button", { name: "Cancel" }).click();

      await page.locator('[data-settings-row="help"]').click();
      await expect(page.locator('[data-settings-section="help"]')).toBeVisible();
      await expect(settingsTab).toHaveAttribute("aria-current", "page");
      await page.getByRole("button", { name: "About", exact: true }).click();
      await expect(page.locator('[data-screen="about"]')).toBeVisible();
      await expect(settingsTab).toHaveAttribute("aria-current", "page");
      await page.getByRole("button", { name: "Back" }).click();
      await expect(page.locator('[data-settings-section="help"]')).toBeVisible();
      await page.getByRole("button", { name: "Back" }).click();
      await expect(page.locator('[data-screen="settings"]')).toBeVisible();
      await expect(settingsTab).toHaveAttribute("aria-current", "page");
      await page.getByRole("button", { name: "Back" }).click();
      await expect(page.locator('[data-screen="home"]')).toBeVisible();
      await expect(homeTab).toHaveAttribute("aria-current", "page");

      await appNavItem(page, "howto").click();
      await expect(page.locator('[data-screen="howto"]')).toBeVisible();
      await page.locator('[data-howto-tab="special"]').click();
      await expect(page.locator('[data-howto-page="special"]')).toBeVisible();
      await page.getByRole("button", { name: "Back" }).click();
      await expect(page.locator('[data-screen="home"]')).toBeVisible();
      await expect(homeTab).toHaveAttribute("aria-current", "page");

      await appNavItem(page, "howto").click();
      await page.locator('[data-howto-tab="special"]').click();
      await expect(page.locator('[data-howto-page="special"]')).toBeVisible();
      await appNavItem(page, "stats").click();
      await expect(page.locator('[data-screen="stats"]')).toBeVisible();
      await expect(appNavItem(page, "stats")).toHaveAttribute("aria-current", "page");
      await page.getByRole("button", { name: "Back" }).click();
      await expect(page.locator('[data-screen="home"]')).toBeVisible();
      await expect(homeTab).toHaveAttribute("aria-current", "page");

      await page.locator(".ch-home-play, .studio-play-button").first().click();
      await expect(page.locator('[data-screen="setup"]')).toBeVisible();
      await page.getByRole("button", { name: "Start game" }).click();
      await expect(page.locator('[data-screen="game"]')).toBeVisible();
      await expect(nav).toBeHidden();
    } finally {
      await player.context.close();
    }
  });
}
