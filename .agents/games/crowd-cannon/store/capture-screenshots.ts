/**
 * Store screenshots of Glimmerhorn from REAL gameplay (milestone R3).
 *
 * Drives the dev build (`window.__cc` exists only in dev) with the e2e helpers: a seeded mid-game
 * profile, the scripted sweeping player or a held aim, and `advance` to fast-forward to a moment.
 * Nothing is composited or edited; every PNG is a browser screenshot, flattened onto the page
 * background with no alpha channel (App Store and Play reject transparent screenshots).
 *
 * Run from the repository root:
 *   bun .agents/games/crowd-cannon/store/capture-screenshots.ts            # every target
 *   bun .agents/games/crowd-cannon/store/capture-screenshots.ts appstore-6.9 crazygames
 *
 * The script starts `vite` itself on port 4036 when nothing answers there (and stops it again).
 */
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "../../../../apps-games/crowd-cannon/node_modules/sharp";
import {
  type Browser,
  chromium,
  type Page,
} from "../../../../apps-games/crowd-cannon/node_modules/@playwright/test";
import { emptySave } from "../../../../apps-games/crowd-cannon-core/src/index";
import {
  driveBot,
  playToEnd,
  seedProfile,
  seedStorage,
  summary,
  waitArena,
} from "../../../../apps-games/crowd-cannon/e2e/helpers";

const ROOT = join(import.meta.dirname, "../../../..");
const GAME = join(ROOT, "apps-games/crowd-cannon");
const OUT = join(import.meta.dirname, "screenshots");
const PORT = 4036;
const URL = `http://127.0.0.1:${PORT}/`;
/** Page background (`#0F1230`), used only to flatten the screenshot's alpha channel. */
const BACKGROUND = "#0F1230";

interface Target {
  readonly name: string;
  /** CSS pixels; the PNG is `width * scale` by `height * scale`. */
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly touch: boolean;
  /** Scenes to take (file names are `NN-scene.png` in this order). */
  readonly scenes: readonly SceneName[];
}

type SceneName =
  | "glim-stream"
  | "champion"
  | "murk-barrier"
  | "victory"
  | "lantern-isle"
  | "daily-challenge"
  | "campaign-map"
  | "home";

const PHONE_SCENES: readonly SceneName[] = [
  "glim-stream",
  "champion",
  "murk-barrier",
  "victory",
  "lantern-isle",
  "daily-challenge",
  "campaign-map",
  "home",
];

const TARGETS: readonly Target[] = [
  // App Store iPhone 6.9": 1320x2868. 6.5": 1284x2778. Play phone: 1080x1920.
  { name: "appstore-6.9", width: 440, height: 956, scale: 3, touch: true, scenes: PHONE_SCENES },
  { name: "appstore-6.5", width: 428, height: 926, scale: 3, touch: true, scenes: PHONE_SCENES },
  { name: "google-play-phone", width: 360, height: 640, scale: 3, touch: true, scenes: PHONE_SCENES },
  // CrazyGames: gameplay only, 1920x1080 desktop. itch.io: 1280x720.
  {
    name: "crazygames",
    width: 1920,
    height: 1080,
    scale: 1,
    touch: false,
    scenes: ["glim-stream", "champion", "murk-barrier", "victory"],
  },
  {
    name: "itch",
    width: 1280,
    height: 720,
    scale: 1,
    touch: false,
    scenes: ["glim-stream", "champion", "murk-barrier", "victory", "campaign-map"],
  },
];

const today = (): string => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number): string => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const yesterday = (): string => daysAgo(1);

/** A believable mid-game profile: 27 levels cleared, some upgrades, three champions, a daily streak. */
const profile = (cleared: number, equipped: number): string => {
  const base = emptySave();
  return seedProfile({
    cleared,
    progress: {
      coins: 1240,
      gems: 18,
      dailyStreak: 4,
      lastDailyDate: yesterday(),
      dailyBestByDate: {
        [daysAgo(1)]: 14_820,
        [daysAgo(2)]: 12_260,
        [daysAgo(3)]: 15_940,
        [daysAgo(4)]: 11_030,
      },
      tracks: { fire: 4, hp: 3, crowd: 4, charge: 4 },
      buildings: { ...base.buildings, forge: 2, muster: 2, spire: 1, wall: 2, mint: 1, greenhouse: 1 },
      champions: [true, true, true, false, false],
      equippedChampion: equipped,
      skins: [true, true, false],
    },
  });
};

interface Hook {
  advance(n: number): void;
  aim(x: number): void;
  bot(kind: string): void;
  champion(): void;
}
const hook = <T>(page: Page, fn: (cc: Hook) => T): Promise<T> =>
  page.evaluate(`(${fn.toString()})(window.__cc)`) as Promise<T>;

/** Home, Play, the level node and Start: the real menu path of a player. */
const startLevel = async (page: Page, level: number): Promise<void> => {
  await page.goto(URL);
  await page.locator("[data-screen='home']").waitFor();
  await page.getByRole("button", { name: /^Play/ }).click();
  await page.locator(`[data-level='${level}']`).click();
  await page.getByRole("button", { name: "Start" }).click();
  await waitArena(page);
};

/** Fast-forwards in small strides until `done` holds (or `max` ticks pass). */
const advanceUntil = async (
  page: Page,
  done: (s: NonNullable<Awaited<ReturnType<typeof summary>>>) => boolean,
  max = 3000,
  stride = 10,
): Promise<void> => {
  for (let ran = 0; ran < max; ran += stride) {
    await hook(page, (cc) => cc.advance(10));
    const s = await summary(page);
    if (!s || s.status !== "playing") throw new Error("the battle ended before the moment");
    if (done(s)) return;
  }
  throw new Error("the moment never came");
};

type Scene = (page: Page) => Promise<void>;

const SCENES: Readonly<Record<SceneName, { seed: () => string; run: Scene }>> = {
  // Level 3: two x2 gates in a row; the horn parked under both makes a dense golden stream.
  "glim-stream": {
    seed: () => profile(2, 0),
    run: async (page) => {
      await startLevel(page, 3);
      await hook(page, (cc) => cc.bot("human"));
      await hook(page, (cc) => cc.aim(372));
      await advanceUntil(page, (s) => s.tick > 100 && s.glims >= 85);
    },
  },
  // Level 30 with the Kiln Golem: wait for the meter to fill, let the bot release it, show the quake.
  champion: {
    seed: () => profile(29, 1),
    run: async (page) => {
      await startLevel(page, 30);
      await driveBot(page, "sweep");
      // The meter falls from (nearly) full to zero when the bot releases the champion.
      let previous = 0;
      let released = false;
      let after = 0;
      await advanceUntil(
        page,
        (s) => {
          if (previous - s.charge > 50_000) released = true;
          previous = s.charge;
          if (released) after += 10;
          return after >= 130;
        },
        4000,
      );
    },
  },
  // Level 46: the horn parked under the dark Murk barrier, glims piling onto it between the x3 gates.
  "murk-barrier": {
    seed: () => profile(45, 0),
    run: async (page) => {
      await startLevel(page, 46);
      await hook(page, (cc) => cc.bot("human"));
      await hook(page, (cc) => cc.aim(511));
      // The horn is parked, so Murk may leak: only a moment with the cannon still healthy counts.
      await advanceUntil(page, (s) => s.tick > 300 && s.glims >= 22 && s.integrity >= 12, 700);
    },
  },
  // Level 6 played to the end by the sweeping bot: the result sheet with its stars.
  victory: {
    seed: () => profile(5, 0),
    run: async (page) => {
      await startLevel(page, 6);
      await driveBot(page, "sweep");
      const end = await playToEnd(page);
      if (end.status !== "won") throw new Error("the victory scene was lost");
      await page.getByTestId("result").waitFor();
      await page.waitForTimeout(900);
    },
  },
  "lantern-isle": {
    seed: () => profile(27, 1),
    run: async (page) => {
      await page.goto(URL);
      await page.getByRole("button", { name: "Lantern Isle" }).click();
      await page.locator("[data-screen='base']").waitFor();
      await page.waitForTimeout(900);
    },
  },
  "daily-challenge": {
    seed: () => profile(27, 1),
    run: async (page) => {
      await page.goto(URL);
      await page.getByRole("button", { name: "Daily challenge" }).click();
      await page.locator("[data-screen='daily']").waitFor();
      await page.waitForTimeout(900);
    },
  },
  "campaign-map": {
    seed: () => profile(27, 1),
    run: async (page) => {
      await page.goto(URL);
      await page.getByRole("button", { name: /^Play/ }).click();
      await page.locator("[data-screen='map']").waitFor();
      await page.waitForTimeout(900);
    },
  },
  home: {
    seed: () => profile(27, 1),
    run: async (page) => {
      await page.goto(URL);
      await page.locator("[data-screen='home']").waitFor();
      await page.waitForTimeout(1200);
    },
  },
};

const serverUp = async (): Promise<boolean> => {
  try {
    return (await fetch(URL)).ok;
  } catch {
    return false;
  }
};

const startServer = async (): Promise<ChildProcess | null> => {
  if (await serverUp()) return null;
  const child = spawn("bunx", ["vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
    cwd: GAME,
    stdio: "ignore",
  });
  for (let i = 0; i < 90 && !(await serverUp()); i++) await Bun.sleep(1000);
  if (!(await serverUp())) throw new Error("the dev server did not start");
  return child;
};

const capture = async (browser: Browser, target: Target): Promise<void> => {
  const dir = join(OUT, target.name);
  mkdirSync(dir, { recursive: true });
  for (const [i, name] of target.scenes.entries()) {
    const scene = SCENES[name];
    const context = await browser.newContext({
      viewport: { width: target.width, height: target.height },
      deviceScaleFactor: target.scale,
      isMobile: target.touch,
      hasTouch: target.touch,
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await seedStorage(page, scene.seed());
    // The simulation also advances in real time, so a moment can be missed: try the scene again.
    for (let attempt = 1; ; attempt++) {
      try {
        await scene.run(page);
        break;
      } catch (error) {
        if (attempt === 4) throw error;
        console.log(`  retry ${name} (${String(error).slice(0, 60)})`);
        await page.evaluate("localStorage.clear()");
      }
    }
    await page.waitForTimeout(150);
    const raw = await page.screenshot({ type: "png" });
    const file = join(dir, `${String(i + 1).padStart(2, "0")}-${name}.png`);
    mkdirSync(dirname(file), { recursive: true });
    // Flatten onto the page colour and drop the alpha channel.
    await sharp(raw).flatten({ background: BACKGROUND }).removeAlpha().png().toFile(file);
    if (errors.length > 0) throw new Error(`${target.name}/${name}: ${errors.join("; ")}`);
    console.log(`${target.name}/${String(i + 1).padStart(2, "0")}-${name}.png`);
    await context.close();
  }
};

const wanted = process.argv.slice(2);
const targets = wanted.length > 0 ? TARGETS.filter((t) => wanted.includes(t.name)) : TARGETS;
const server = await startServer();
const browser = await chromium.launch();
try {
  for (const target of targets) await capture(browser, target);
} finally {
  await browser.close();
  server?.kill();
}
console.log(`done: ${today()}`);
