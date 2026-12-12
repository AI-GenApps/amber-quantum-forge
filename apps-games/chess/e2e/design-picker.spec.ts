import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { MOBILE } from "./helpers";

const SCREENSHOTS = join(tmpdir(), "chess-design-picker");
mkdirSync(SCREENSHOTS, { recursive: true });

test("first-run design choice, Settings switching and reload persist on iPhone 12 size", async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: MOBILE });
  const page = await context.newPage();
  try {
    await page.goto("/");
    await expect(page.locator('[data-screen="designPicker"]')).toBeVisible();
    await expect(page.locator('[data-design-option="studio"]')).toBeVisible();
    await expect(page.locator('[data-design-option="classic"]')).toBeVisible();
    await page.addStyleTag({
      content: ".ch-design-screen { --ch-picker-safe-top: 47px; --ch-picker-safe-bottom: 34px; }",
    });
    const continueButton = page.getByRole("button", { name: "Continue", exact: true });
    const continueBox = await continueButton.boundingBox();
    expect(continueBox).not.toBeNull();
    expect(continueBox?.y).toBeGreaterThanOrEqual(47);
    expect((continueBox?.y ?? 0) + (continueBox?.height ?? 0)).toBeLessThanOrEqual(
      MOBILE.height - 34,
    );
    await page.screenshot({ path: join(SCREENSHOTS, "layout-picker-390x844.png"), fullPage: true });

    await page.getByRole("radio", { name: "Studio" }).click();
    await expect(page.locator('[data-app-design="classic"]')).toHaveCount(1);
    await page.screenshot({
      path: join(SCREENSHOTS, "layout-picker-studio-selected-390x844.png"),
      fullPage: true,
    });
    await continueButton.click();
    await expect(page.locator('[data-screen="onboarding"]')).toBeVisible();
    await page.getByRole("button", { name: "Skip", exact: true }).click();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect(page.locator(".ch-studio-home")).toBeVisible();
    await expect(page.locator('html[data-app-theme="midnight"]')).toHaveCount(1);

    await page.locator('.ch-app-nav [data-route="settings"]').click();
    await expect(page.locator('[data-screen="settings"]')).toBeVisible();
    await page.getByRole("radio", { name: "Classic" }).click();
    await expect(page.locator('[data-app-design="classic"]')).toHaveCount(1);
    await expect(page.locator('html[data-app-theme="midnight"]')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect(page.locator('[data-app-design="classic"]')).toHaveCount(1);
  } finally {
    await context.close();
  }
});
