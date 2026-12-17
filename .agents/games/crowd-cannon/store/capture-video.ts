/**
 * Gameplay video for CrazyGames (milestone R3): 1920x1080, real time, no audio.
 *
 * Records the dev build with Playwright `recordVideo` while a scripted player takes the real menu
 * path (home, Play, a level, Start) and the sweeping bot plays the battle at normal speed; nothing
 * is fast-forwarded and nothing is edited in. ffmpeg then trims the lead-in and encodes H.264.
 *
 * Run from the repository root:  bun .agents/games/crowd-cannon/store/capture-video.ts
 * Output: .agents/games/crowd-cannon/store/video/crazygames-gameplay-1080p.mp4 (needs ffmpeg).
 */
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  chromium,
} from "../../../../apps-games/crowd-cannon/node_modules/@playwright/test";
import { emptySave } from "../../../../apps-games/crowd-cannon-core/src/index";
import {
  driveBot,
  seedProfile,
  seedStorage,
  waitArena,
} from "../../../../apps-games/crowd-cannon/e2e/helpers";

const ROOT = join(import.meta.dirname, "../../../..");
const PORT = 4036;
const URL = `http://127.0.0.1:${PORT}/`;
const OUT_DIR = join(import.meta.dirname, "video");
const TMP = join(ROOT, "node_modules/.cache/crowd-cannon-video");
const FINAL = join(OUT_DIR, "crazygames-gameplay-1080p.mp4");
const LEVEL = 30;
/** Seconds of battle kept after the Start tap. The whole clip is 15 to 20 s. */
const BATTLE_SECONDS = 15;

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
    cwd: join(ROOT, "apps-games/crowd-cannon"),
    stdio: "ignore",
  });
  for (let i = 0; i < 90 && !(await serverUp()); i++) await Bun.sleep(1000);
  if (!(await serverUp())) throw new Error("the dev server did not start");
  return child;
};

const base = emptySave();
const save = seedProfile({
  cleared: LEVEL - 1,
  progress: {
    coins: 1240,
    gems: 18,
    // A head start on the champion meter (Beacon Tower) so the Kiln Golem arrives within the clip.
    tracks: { fire: 4, hp: 3, crowd: 4, charge: 8 },
    buildings: { ...base.buildings, forge: 2, muster: 2, spire: 1, wall: 2, beacon: 5 },
    champions: [true, true, true, false, false],
    equippedChampion: 1,
    skins: [true, true, false],
  },
});

rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });
const server = await startServer();
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: TMP, size: { width: 1920, height: 1080 } },
});
const page = await context.newPage();
await seedStorage(page, save);
const started = Date.now();
await page.goto(URL);
await page.locator("[data-screen='home']").waitFor();
await page.waitForTimeout(1200);
await page.getByRole("button", { name: /^Play/ }).click();
await page.waitForTimeout(900);
await page.locator(`[data-level='${LEVEL}']`).click();
await page.waitForTimeout(900);
await page.getByRole("button", { name: "Start" }).click();
await waitArena(page);
const battleAt = (Date.now() - started) / 1000;
await driveBot(page, "sweep");
await page.waitForTimeout(BATTLE_SECONDS * 1000);
const video = page.video();
await context.close();
await browser.close();
server?.kill();

const webm = await video?.path();
if (!webm || !existsSync(webm)) throw new Error("no video was recorded");
const raw = join(OUT_DIR, "crazygames-gameplay-1080p.webm");
renameSync(webm, raw);
// Keep the whole menu lead-in (a second before the Play tap) and the battle.
const total = battleAt + BATTLE_SECONDS;
console.log(`recorded ${total.toFixed(1)} s, battle starts at ${battleAt.toFixed(1)} s`);
const ffmpeg = spawnSync("which", ["ffmpeg"]);
if (ffmpeg.status !== 0) {
  console.log("ffmpeg is not installed: kept the webm only");
  process.exit(0);
}
const run = spawnSync(
  "ffmpeg",
  [
    "-y",
    "-i", raw,
    "-t", "19",
    "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p",
    "-c:v", "libx264",
    "-preset", "slow",
    "-crf", "18",
    "-movflags", "+faststart",
    "-an",
    FINAL,
  ],
  { stdio: "inherit" },
);
if (run.status !== 0) throw new Error("ffmpeg failed");
rmSync(raw);
console.log(`wrote ${FINAL}`);
