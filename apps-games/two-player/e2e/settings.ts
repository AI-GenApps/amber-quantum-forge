import { expect, type Page } from "@playwright/test";
import { shot } from "./helpers";
export async function settingsPersist(page: Page) {
  await page.goto("/");
  await page.getByTestId("open-settings").click();
  const sound = page.getByRole("switch", { name: "Sound" });
  const motion = page.getByRole("switch", { name: "Reduced motion" });
  await expect(sound).toHaveAttribute("aria-checked", "true");
  await sound.click();
  await motion.click();
  await page.getByTestId("settings-performance").click();
  await page.getByTestId("fps-30").click();
  await page.getByTestId("settings-back").click();
  await expect(page.getByTestId("settings-performance")).toContainText("30 fps");
  await shot(page, "settings.png");

  const stored = await page.evaluate(() => localStorage.getItem("duo-arcade.settings"));
  expect(JSON.parse(stored ?? "{}").data).toEqual({
    sound: false,
    haptics: true,
    reducedMotion: true,
    fpsCap: 30,
    theme: "pop",
  });

  await page.reload();
  await page.getByTestId("open-settings").click();
  await expect(page.getByRole("switch", { name: "Sound" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(page.getByRole("switch", { name: "Haptics" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByRole("switch", { name: "Reduced motion" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByTestId("settings-performance").click();
  await expect(page.getByTestId("fps-30")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".duo-app")).toHaveClass(/duo-reduced/);
}
