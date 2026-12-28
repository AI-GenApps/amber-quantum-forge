import { join } from "node:path";
import type { CDPSession, Page } from "@playwright/test";

export const VIEWPORT = { width: 390, height: 844 } as const;

/** Evidence runs set E2E_SHOT_DIR to a committed folder; normal runs write nothing. */
export const shot = async (page: Page, name: string): Promise<void> => {
  const dir = process.env.E2E_SHOT_DIR;
  if (dir) await page.screenshot({ path: join(dir, name) });
};

export interface TouchPoint {
  x: number;
  y: number;
  id: number;
}

/** Real multi-touch through the Chrome DevTools Protocol: all points land in one event. */
export const touchDown = (cdp: CDPSession, points: readonly TouchPoint[]) =>
  cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [...points] });

export const touchUp = (cdp: CDPSession) =>
  cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

/** The centre of an element, with a small offset to keep two fingers apart. */
export const centre = async (page: Page, testId: string, dx = 0, dy = 0) => {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`no box for ${testId}`);
  return { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy };
};

/** Home, then the sandbox game, then the pre-game card start button. */
export const startSandbox = async (
  page: Page,
  slug: "sandbox-tap" | "sandbox-pile",
  mode: "friend" | "bot" = "friend",
  level?: 1 | 2 | 3,
): Promise<void> => {
  await page.goto("/");
  await page.locator(`[data-testid='sandbox'] [data-game='${slug}'] button.catalog__open`).click();
  if (mode === "bot") {
    await page.getByTestId("mode-bot").click();
    if (level) await page.getByTestId(`level-${level}`).click();
  }
  await page.getByTestId("start").click();
};
