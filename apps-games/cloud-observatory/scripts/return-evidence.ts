import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect, type Page } from "@playwright/test";
import { preview } from "vite";
import { PROFILE_KEY } from "../src/save/profile-store";
import { START_MS, seedProfile } from "../test/session/harness";

const phase = process.argv[2];
if (phase !== "before" && phase !== "after") throw new Error("Specify before or after.");
const out = resolve("../../.agents/resources/emotional-design/cloud-observatory", phase);
await mkdir(out, { recursive: true });

async function capture(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].filter((img) => img.complete).map((img) => img.decode()),
    );
  });
  await page.screenshot({ path: resolve(out, `${name}.png`), animations: "disabled" });
}

const browser = await chromium.launch();
const server = await preview({
  build: { outDir: process.env.EVIDENCE_DIST ?? "dist" },
  preview: { host: "127.0.0.1", port: 4566, strictPort: true },
});
try {
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
    [320, 568],
  ] as const) {
    for (const hours of [0, 2, 12]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: width < 500,
        reducedMotion: hours === 12 ? "reduce" : "no-preference",
      });
      const thirdParty: string[] = [];
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin === "http://127.0.0.1:4566") return route.continue();
        thirdParty.push(url.hostname);
        return route.abort();
      });
      page.setDefaultTimeout(5000);
      await page.clock.setFixedTime(START_MS);
      if (hours > 0) {
        const profile = seedProfile({
          game: {
            owned: { telescope: 10 },
            starlight: 0,
            cycleStarlight: 900,
            lifetimeStarlight: 900,
            achievements: ["telescope-row"],
          },
          tutorial: { observe: true, build: true, atlas: true, chart: true },
          profile: { lastSeenMs: START_MS - hours * 3600000 },
        });
        await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
          PROFILE_KEY,
          JSON.stringify({ v: 1, data: profile }),
        ] as const);
      }
      await page.goto("http://127.0.0.1:4566", { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { name: "Cloud Observatory" })).toBeVisible();
      if (hours !== 12 && width !== 320)
        await capture(page, width + (hours ? "-returning" : "-title"));
      if (hours) {
        await page.getByRole("button", { name: "Continue", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Welcome back" });
        await expect(dialog).toBeVisible();
        await page.waitForTimeout(1100);
        await expect(dialog).toContainText(hours === 12 ? "8 hours" : "2h 00m");
        if (phase === "after")
          expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        if (width !== 320) await capture(page, width + (hours === 12 ? "-capped" : "-return"));
        if (width === 320 && phase === "after" && hours === 12) {
          await page.evaluate(() => {
            document.documentElement.style.fontSize = "150%";
          });
          expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          await dialog.getByRole("button", { name: "Continue" }).click();
          await expect(dialog).toHaveCount(0);
        }
        if (hours === 2) {
          if (phase === "before") {
            await dialog.getByRole("button", { name: "Continue" }).click();
            await page.getByRole("tab", { name: "Build" }).click();
          } else {
            await dialog.getByRole("button", { name: /Build/ }).click();
            await expect(page.locator("[data-suggested]")).toHaveCount(1);
          }
          await expect(page.locator('[data-tab="build"]')).toBeVisible();
          if (width !== 320) await capture(page, `${width}-build`);
          if (phase === "after") {
            await page.locator("[data-suggested] [data-buy]").click();
            await expect(page.locator("[data-suggested]")).toHaveCount(0);
          }
        }
      }
      expect(thirdParty).toEqual([]);
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
