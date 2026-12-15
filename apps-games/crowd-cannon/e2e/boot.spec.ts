import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/// Set SCREENSHOT_DIR to save the evidence screenshot (committed under .agents/resources/).
test("the boot screen shows the game name over a live Pixi canvas", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Glimmerhorn");
  await expect(page.locator("[data-arena='ready']")).toBeVisible();
  const canvas = page.locator("[data-arena='ready'] canvas");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(100);
  expect(box?.height ?? 0).toBeGreaterThan(100);
  const dir = process.env.SCREENSHOT_DIR;
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: join(dir, `boot-${info.project.name}.png`) });
  }
});
