import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { appNavItem, DESKTOP, openDesignHome } from "./helpers";

const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/chess-play-modes/M11/settings",
);
mkdirSync(SHOTS, { recursive: true });

const ROWS = ["appearance", "board", "sound", "profile", "help"] as const;

for (const design of ["classic", "studio"] as const) {
  test(`${design} settings list opens grouped pages and returns`, async ({ browser }) => {
    const player = await openDesignHome(browser, design);
    const { page } = player;
    try {
      await appNavItem(page, "settings").click();
      await expect(page.locator('[data-screen="settings"]')).toBeVisible();
      await expect(page.locator("[data-settings-row]")).toHaveCount(ROWS.length);
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(SHOTS, `${design}-list-390x844.png`) });
      for (const row of ROWS) {
        await page.locator(`[data-settings-row="${row}"]`).click();
        await expect(page.locator(`[data-settings-section="${row}"]`)).toBeVisible();
        await expect(appNavItem(page, "settings")).toHaveAttribute("aria-current", "page");
        await page.waitForTimeout(300);
        await page.screenshot({ path: join(SHOTS, `${design}-${row}-390x844.png`) });
        await page.getByRole("button", { name: "Back" }).click();
        await expect(page.locator('[data-screen="settings"]')).toBeVisible();
      }
      await page.setViewportSize(DESKTOP);
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(SHOTS, `${design}-list-1280x800.png`) });
      await page.locator('[data-settings-row="board"]').click();
      await expect(page.locator('[data-settings-section="board"]')).toBeVisible();
      // Turning the board lives in the Pass and Play setup, not in Settings.
      await expect(page.getByText(/turn board to face player/i)).toHaveCount(0);
      await expect(page.getByRole("switch", { name: /flip board/i })).toHaveCount(0);
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(SHOTS, `${design}-board-1280x800.png`) });
    } finally {
      await player.context.close();
    }
  });
}
