import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOTS = join(tmpdir(), "chess-studio-design");
mkdirSync(SCREENSHOTS, { recursive: true });

const settleForScreenshot = async (page: import("@playwright/test").Page): Promise<void> => {
  await page.evaluate(async () => {
    await document.fonts.ready;
    return true;
  });
  await page.waitForTimeout(800);
};

test("Studio keeps its graphic home and flat board treatment on mobile", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await context.addInitScript(() => {
    localStorage.setItem(
      "chess.save",
      JSON.stringify({
        v: 2,
        data: {
          settings: {
            appDesign: "studio",
            appTheme: "midnight",
            boardTheme: "midnight-arena",
            pieceSet: "midnight-arena",
          },
          onboardingDone: true,
        },
      }),
    );
  });
  const page = await context.newPage();

  try {
    await page.goto("/?qa=onboarded:1");
    await expect(page.locator(".ch-studio-home")).toBeVisible();
    await expect(page.locator('[data-studio-artwork="knight"]')).toBeVisible();
    expect(await page.locator(".ch-app").getAttribute("data-app-design")).toBe("studio");
    expect(
      await page.locator(".studio-hero").evaluate((element) => getComputedStyle(element).display),
    ).toBe("grid");
    await settleForScreenshot(page);
    const homeColors = await page.locator(".ch-studio-home").evaluate((element) => {
      const styles = getComputedStyle(element);
      return { background: styles.backgroundColor, color: styles.color };
    });
    expect(homeColors.background).toBe("rgb(11, 13, 18)");
    expect(homeColors.color).toBe("rgb(232, 236, 243)");
    await page.screenshot({ path: join(SCREENSHOTS, "studio-home-mobile.png"), fullPage: true });

    await page.locator(".studio-play-button").click();
    await expect(page.locator('[data-screen="setup"]')).toBeVisible();
    await page.getByRole("button", { name: "Start game" }).click();
    await expect(page.locator('[data-screen="game"]')).toBeVisible();
    await expect(page.locator(".ch-board-frame")).toBeVisible();
    await settleForScreenshot(page);
    const gameColors = await page.locator(".ch-game").evaluate((element) => {
      const styles = getComputedStyle(element);
      return { background: styles.backgroundColor, color: styles.color };
    });
    expect(gameColors.background).toBe("rgb(11, 13, 18)");
    expect(gameColors.color).toBe("rgb(232, 236, 243)");
    await page.screenshot({ path: join(SCREENSHOTS, "studio-game-mobile.png"), fullPage: true });
  } finally {
    await context.close();
  }
});
