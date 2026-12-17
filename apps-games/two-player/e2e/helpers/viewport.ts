import { join } from "node:path";
import type { Page } from "@playwright/test";

/** The portrait phone every per-game smoke test runs in. */
export const VIEWPORT = { width: 390, height: 844 } as const;

/** Evidence runs set E2E_SHOT_DIR to a committed folder; normal runs write nothing. */
export const shot = async (page: Page, name: string): Promise<void> => {
  const dir = process.env.E2E_SHOT_DIR;
  if (dir) await page.screenshot({ path: join(dir, name) });
};
