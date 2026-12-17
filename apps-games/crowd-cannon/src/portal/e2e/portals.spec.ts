import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, type Frame, type FrameLocator, type Page, test } from "@playwright/test";
import { PORTAL_IDS, PORTALS, type PortalId } from "../../../../../scripts/portals/portals";
import { startEmbed } from "./host";
import { mockSdk } from "./mocks";
import { EXTRACTED, SENTINEL_API } from "./setup";

const EVIDENCE = join(
  import.meta.dirname,
  "../../../../../.agents/resources/2026-12-16/crowd-cannon/portals",
);

const filesOf = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? filesOf(path) : [path];
  });

/** Loads the unpacked ZIP of `portal` in an iframe and records every request the page makes. */
const open = async (page: Page, portal: PortalId, blockStorage: boolean) => {
  const embed = await startEmbed(join(EXTRACTED, portal), portal, { blockStorage });
  const allowedSdk = PORTALS[portal].sdkUrl;
  const outside: string[] = [];
  const requested: string[] = [];
  const isOurs = (url: string): boolean =>
    url.startsWith("data:") ||
    url.startsWith("blob:") ||
    embed.origins.some((origin) => url.startsWith(origin));
  page.on("request", (request) => requested.push(request.url()));
  // Nothing leaves the machine: anything that is not the page, the CDN or the SDK script is refused and noted.
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (isOurs(url)) return route.continue();
    outside.push(url);
    return route.abort();
  });
  const mock = mockSdk(portal);
  if (allowedSdk && mock) {
    await page.route(allowedSdk, (route) =>
      route.fulfill({ status: 200, contentType: "text/javascript", body: mock }),
    );
  }
  await page.addInitScript(() => {
    (window as unknown as { __opened: unknown[] }).__opened = [];
    window.open = (...args: unknown[]) => {
      (window as unknown as { __opened: unknown[] }).__opened.push(args);
      return null;
    };
  });
  await page.goto(embed.pageUrl);
  const frame = page.frameLocator("#game");
  const log = (): Promise<string[]> =>
    page.evaluate(() => (window as unknown as { __log: string[] }).__log);
  const gameFrame = (): Frame => {
    const found = page.frames().find((candidate) => candidate !== page.mainFrame());
    if (!found) throw new Error("the game iframe is missing");
    return found;
  };
  return { embed, frame, log, gameFrame, outside, requested, allowedSdk };
};

const finishOnboarding = async (frame: FrameLocator): Promise<void> => {
  await expect(frame.locator("[data-screen='onboarding']")).toBeVisible();
  await frame.getByRole("button", { name: "Next" }).click();
  await frame.getByRole("button", { name: "Next" }).click();
  await frame.getByRole("button", { name: "Start level 1" }).click();
  await expect(frame.locator("[data-screen='battle']")).toBeVisible();
  await expect(frame.locator("[data-arena='ready']")).toBeVisible();
};

/** Sweeps the pointer across the arena like a player until the result sheet shows (or `ms` pass). */
const sweepUntilResult = async (page: Page, frame: FrameLocator, ms: number): Promise<boolean> => {
  const arena = frame.locator(".cc-arena");
  const box = await arena.boundingBox();
  if (!box) throw new Error("no arena");
  const result = frame.getByTestId("result");
  const deadline = Date.now() + ms;
  for (let step = 0; Date.now() < deadline; step += 1) {
    if (await result.isVisible()) return true;
    const x = box.x + box.width * (0.15 + 0.7 * Math.abs(Math.sin(step / 6)));
    await page.mouse.move(x, box.y + box.height * 0.6);
    await page.waitForTimeout(120);
  }
  return result.isVisible();
};

const expectNothingOutside = async (
  page: Page,
  view: Awaited<ReturnType<typeof open>>,
): Promise<void> => {
  expect(view.outside).toEqual([]);
  // The SDK script is the only request that is not to the page or the CDN, and only portals with an SDK make it.
  const sdkRequests = view.requested.filter(
    (url) => !view.embed.origins.some((o) => url.startsWith(o)),
  );
  expect(sdkRequests).toEqual(view.allowedSdk ? [view.allowedSdk] : []);
  expect(view.requested.some((url) => /sw\.js|sentinel/.test(url))).toBe(false);
  const links = await view
    .gameFrame()
    .evaluate(() =>
      [...document.querySelectorAll("a[href]")]
        .map((a) => (a as HTMLAnchorElement).href)
        .filter((href) => /^https?:/.test(href) && !href.startsWith(location.origin)),
    );
  expect(links).toEqual([]);
  expect(
    await view.gameFrame().evaluate(() => (window as unknown as { __opened: unknown[] }).__opened),
  ).toEqual([]);
  expect(page.context().serviceWorkers()).toEqual([]);
};

test.describe("the ZIP contents", () => {
  for (const portal of PORTAL_IDS) {
    test(`${portal}: no sentinel backend or Firebase value reached the bundle, and no service worker ships`, () => {
      const files = filesOf(join(EXTRACTED, portal));
      expect(files.some((file) => /sw\.js$/.test(file))).toBe(false);
      for (const file of files) {
        if (!/\.(?:js|html|json|css)$/.test(file)) continue;
        const text = readFileSync(file, "utf8");
        expect(text, file).not.toContain(SENTINEL_API);
        expect(text, file).not.toContain("sentinel-key");
      }
      const index = readFileSync(join(EXTRACTED, portal, "index.html"), "utf8");
      expect(index).not.toMatch(/(?:src|href)="\//);
    });
  }
});

test.describe("each portal ZIP in an iframe", () => {
  for (const portal of PORTAL_IDS) {
    test(`${portal}: reaches the game, plays a level, sends its lifecycle events in order, makes no outside request`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const view = await open(page, portal, false);
      const { frame } = view;
      try {
        await finishOnboarding(frame);
        mkdirSync(EVIDENCE, { recursive: true });

        // Play: pause with P, resume, then Escape (it pauses and closes the sheet, except on Playgama, where
        // it does nothing), then play out the level.
        await frame.locator(".cc-arena").click({ position: { x: 100, y: 200 } });
        await page.keyboard.press("p");
        await expect(frame.getByRole("button", { name: "Resume" })).toBeVisible();
        await page.screenshot({ path: join(EVIDENCE, `${portal}-battle-paused.png`) });
        // YouTube rejects a "Quit" button: the way out of a level is called "Leave level".
        await expect(frame.getByRole("button", { name: "Leave level" })).toBeVisible();
        await expect(frame.getByRole("button", { name: "Quit" })).toHaveCount(0);
        await frame.getByRole("button", { name: "Resume" }).click();
        await page.keyboard.press("Escape");
        if (portal === "playgama") {
          await expect(frame.getByRole("button", { name: "Resume" })).toHaveCount(0);
          await page.waitForTimeout(300);
          await expect(frame.getByRole("button", { name: "Resume" })).toHaveCount(0);
        } else {
          await expect(frame.getByRole("button", { name: "Resume" })).toBeVisible();
          await page.keyboard.press("Escape");
          await expect(frame.getByRole("button", { name: "Resume" })).toHaveCount(0);
        }
        if (portal === "youtube") {
          // The portal pauses the game: the loop stops and the pause sheet shows.
          await view
            .gameFrame()
            .evaluate(() =>
              (window as unknown as { __sdk: { emit(n: string): void } }).__sdk.emit("pause"),
            );
          await expect(frame.getByRole("button", { name: "Resume" })).toBeVisible();
          await view
            .gameFrame()
            .evaluate(() =>
              (window as unknown as { __sdk: { emit(n: string): void } }).__sdk.emit("resume"),
            );
          await frame.getByRole("button", { name: "Resume" }).click();
        }
        const finished = await sweepUntilResult(page, frame, 150_000);
        expect(finished).toBe(true);
        const won = (await frame.getByTestId("result").getAttribute("data-won")) === "true";
        await page.screenshot({ path: join(EVIDENCE, `${portal}-result.png`) });

        // Leave the result and reach home.
        await frame.getByRole("button", { name: won ? "Map" : "Home" }).click();
        if (won) {
          await expect(frame.locator("[data-screen='map']")).toBeVisible();
          await frame.getByRole("button", { name: "Back" }).click();
        }
        await expect(frame.locator("[data-screen='home']")).toBeVisible();
        await page.screenshot({ path: join(EVIDENCE, `${portal}-home.png`) });
        // A long press must not select text or open a magnifier (Playgama and CrazyGames mobile rules).
        expect(
          await view.gameFrame().evaluate(() => getComputedStyle(document.body).userSelect),
        ).toBe("none");

        const events = await view.log();
        const named = (prefixes: readonly string[]): string[] =>
          events
            .filter((event) => prefixes.some((prefix) => event.startsWith(prefix)))
            .map((event) => event.split(" ")[0] ?? event);
        if (portal === "playgama") {
          expect(named(["initialize", "game_ready", "level_"])).toEqual([
            "initialize",
            "game_ready",
            "level_started",
            "level_paused",
            "level_resumed",
            won ? "level_completed" : "level_failed",
          ]);
          expect(events.find((e) => e.startsWith("level_started"))).toContain(
            '"world":"campaign","level":"1"',
          );
          expect(events.indexOf("storage.get")).toBeLessThan(events.indexOf("game_ready"));
        } else if (portal === "crazygames") {
          expect(named(["init", "loading", "gameplay"])).toEqual([
            "init",
            "loadingStart",
            "loadingStop",
            // Play, pause with P, resume, pause with Escape, resume with Escape, result.
            "gameplayStart",
            "gameplayStop",
            "gameplayStart",
            "gameplayStop",
            "gameplayStart",
            "gameplayStop",
          ]);
          expect(events).toContain("data.getItem");
          expect(events).toContain("data.setItem");
        } else if (portal === "youtube") {
          expect(named(["firstFrameReady", "loadData", "gameReady"])).toEqual([
            "firstFrameReady",
            "loadData",
            "gameReady",
          ]);
          expect(events.indexOf("saveData")).toBeGreaterThan(events.indexOf("gameReady"));
        } else {
          expect(events).toEqual([]);
        }
        await expectNothingOutside(page, view);
        expect(errors).toEqual([]);
      } finally {
        await view.embed.close();
      }
    });

    test(`${portal}: starts and plays when localStorage is blocked in the iframe`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const view = await open(page, portal, true);
      try {
        await finishOnboarding(view.frame);
        const storage = await view.gameFrame().evaluate(() => {
          try {
            localStorage.getItem("probe");
            return "available";
          } catch {
            return "blocked";
          }
        });
        expect(storage).toBe("blocked");
        await view.frame.locator(".cc-arena").click({ position: { x: 100, y: 200 } });
        await page.waitForTimeout(2500);
        await expect(view.frame.locator("[data-screen='battle']")).toBeVisible();
        await expectNothingOutside(page, view);
        expect(errors).toEqual([]);
      } finally {
        await view.embed.close();
      }
    });
  }
});
