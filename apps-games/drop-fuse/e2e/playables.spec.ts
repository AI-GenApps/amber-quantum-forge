import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";

const SDK_URL = "https://www.youtube.com/game_api/v1";
const BUNDLE_DIR = resolve(
  import.meta.dirname,
  "../../../node_modules/.cache/youtube-playables/drop-fuse/site",
);

async function readBundleSource(directory: string): Promise<string> {
  const entries = await readdir(directory, { withFileTypes: true });
  const sources = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return readBundleSource(path);
      if (/\.(?:css|html|js)$/.test(entry.name)) return readFile(path, "utf8");
      return "";
    }),
  );
  return sources.join("\n");
}

const SDK_STUB = `(() => {
  const calls = [];
  const pauses = new Set();
  const resumes = new Set();
  const audio = new Set();
  window.__ytCalls = calls;
  window.__ytSaved = [];
  window.__ytHoldSaves = false;
  window.__ytPendingSaveResolvers = [];
  window.__ytCompletedSaveCalls = 0;
  window.__ytAudioSubscriptions = 0;
  window.__ytAudioUpdates = [];
  window.__ytLastAudioEnabled = null;
  window.__ytTriggerPause = () => [...pauses].forEach((callback) => callback());
  window.__ytTriggerResume = () => [...resumes].forEach((callback) => callback());
  window.__ytTriggerAudio = (enabled) => {
    window.__ytLastAudioEnabled = enabled;
    [...audio].forEach((callback) => {
      callback(enabled);
      window.__ytAudioUpdates.push(enabled);
    });
  };
  window.__ytReleaseSaves = () => {
    window.__ytHoldSaves = false;
    [...window.__ytPendingSaveResolvers].forEach((resolve) => resolve());
    window.__ytPendingSaveResolvers = [];
  };
  window.ytgame = {
    IN_PLAYABLES_ENV: true,
    game: {
      firstFrameReady() { calls.push("firstFrameReady"); },
      gameReady() { calls.push("gameReady"); },
      async loadData() { calls.push("loadData"); return ""; },
      async saveData(value) {
        calls.push("saveData");
        window.__ytSaved.push(value);
        if (window.__ytHoldSaves) {
          await new Promise((resolve) => window.__ytPendingSaveResolvers.push(resolve));
        }
        window.__ytCompletedSaveCalls += 1;
      },
    },
    system: {
      isAudioEnabled() { return true; },
      onAudioEnabledChange(callback) {
        audio.add(callback);
        window.__ytAudioSubscriptions = audio.size;
        return () => audio.delete(callback);
      },
      onPause(callback) { pauses.add(callback); return () => pauses.delete(callback); },
      onResume(callback) { resumes.add(callback); return () => resumes.delete(callback); },
    },
  };
})();`;

test("YouTube build boots under a nested path and follows SDK lifecycle and save callbacks", async ({
  page,
}) => {
  expect(await readBundleSource(BUNDLE_DIR)).not.toContain("https://must-not-be-baked.example");
  const externalRequests: string[] = [];
  const pageErrors: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:4179" && request.url() !== SDK_URL)
      externalRequests.push(request.url());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route(SDK_URL, (route) =>
    route.fulfill({ body: SDK_STUB, contentType: "application/javascript; charset=utf-8" }),
  );

  await page.goto("./");
  await expect(page.locator('.df-app[data-ready="true"]')).toBeVisible();
  await expect(page.locator('[data-screen="onboarding"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__ytCalls)).toContain("gameReady");

  const lifecycleCalls = await page.evaluate(() => window.__ytCalls);
  expect(lifecycleCalls.filter((call) => call === "firstFrameReady")).toHaveLength(1);
  expect(lifecycleCalls.filter((call) => call === "gameReady")).toHaveLength(1);
  expect(lifecycleCalls.indexOf("firstFrameReady")).toBeLessThan(
    lifecycleCalls.indexOf("gameReady"),
  );
  expect(lifecycleCalls.indexOf("loadData")).toBeLessThan(lifecycleCalls.indexOf("gameReady"));
  await expect.poll(() => page.evaluate(() => window.__ytAudioSubscriptions)).toBe(1);

  await page.evaluate(() => window.__ytTriggerAudio(false));
  await page.evaluate(() => window.__ytTriggerAudio(true));
  await expect.poll(() => page.evaluate(() => window.__ytAudioUpdates)).toEqual([false, true]);
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__ytCompletedSaveCalls)).toBeGreaterThan(0);
  const completedSavesBeforeGame = await page.evaluate(() => window.__ytCompletedSaveCalls);
  await page.evaluate(() => {
    window.__ytHoldSaves = true;
  });
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.locator('[data-screen="game"]')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__ytPendingSaveResolvers.length))
    .toBeGreaterThan(0);
  await page.evaluate(() => window.__ytTriggerPause());
  await expect(page.locator('.df-app[data-playables-paused="true"]')).toHaveAttribute("inert", "");
  await page.evaluate(() => window.__ytReleaseSaves());
  await expect
    .poll(() => page.evaluate(() => window.__ytCompletedSaveCalls))
    .toBeGreaterThan(completedSavesBeforeGame);

  const saved = await page.evaluate(() => window.__ytSaved.at(-1));
  expect(saved).toContain('"gameId":"drop-fuse"');
  expect(saved).toContain('"drop-fuse.app"');
  expect(saved).toContain('"drop-fuse.save"');

  await page.evaluate(() => window.__ytTriggerResume());
  await expect(page.locator('.df-app[data-playables-paused="false"]')).toBeVisible();
  await expect(page.locator(".df-app")).not.toHaveAttribute("inert");
  await expect.poll(() => externalRequests).toEqual([]);
  expect(pageErrors).toEqual([]);
});

declare global {
  interface Window {
    __ytAudioSubscriptions: number;
    __ytAudioUpdates: boolean[];
    __ytCalls: string[];
    __ytCompletedSaveCalls: number;
    __ytHoldSaves: boolean;
    __ytLastAudioEnabled: boolean | null;
    __ytPendingSaveResolvers: Array<() => void>;
    __ytSaved: string[];
    __ytTriggerAudio(enabled: boolean): void;
    __ytTriggerPause(): void;
    __ytTriggerResume(): void;
    __ytReleaseSaves(): void;
  }
}
