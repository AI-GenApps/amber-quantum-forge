import type { Page } from "@playwright/test";
export async function capture(p: Page, name: string) {
  if (process.env.TV_SHOTS)
    await p.screenshot({ path: process.env.TV_SHOTS + "/" + name + ".png" });
}
