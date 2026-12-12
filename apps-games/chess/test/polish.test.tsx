import { PUZZLES, START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { MUSIC_ID } from "../src/audio/sounds";
import { FEEDBACK_EVENTS } from "../src/feedback/feedback";
import type { ChessSave } from "../src/save/types";
import { createServices } from "../src/services";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  type TestEnv,
} from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";
import { clickSheetButton, clickTool, saveOf } from "./helpers/play";
import { solveBySolution, solved, withStars } from "./helpers/puzzles";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const scaled = (test: TestEnv): number =>
  test.animate.mock.calls.filter((call) => JSON.stringify(call[0]).includes("scale(1.04)")).length;

const celebrated = (test: TestEnv): number =>
  test.animate.mock.calls.filter((call) => JSON.stringify(call[0]).includes("translateY(10px)"))
    .length;

const withReduced =
  (reduced: boolean) =>
  (base: ChessSave): ChessSave => ({
    ...base,
    settings: { ...base.settings, reducedMotion: reduced },
  });

describe("win and puzzle flourishes", () => {
  const solveFirst = async (reduced: boolean) => {
    const puzzle = PUZZLES[0];
    if (puzzle === undefined) throw new Error("no puzzles");
    const test = await createTestEnv({
      save: withReduced(reduced),
      route: { name: "puzzle", params: { id: puzzle.id } },
    });
    mounted = await mountApp(test.env);
    await solveBySolution(mounted.container, puzzle);
    return { test, root: mounted.container };
  };

  it("plays the solved flourish and counts the stars up", async () => {
    const { test, root } = await solveFirst(false);
    expect(solved(root)).toBe(true);
    expect(scaled(test)).toBe(1);
    expect(root.querySelectorAll(".ch-solved .wg-star--on")).toHaveLength(3);
    expect(test.events).toContain("puzzle-solved");
    expect(test.events.filter((event) => event === "star")).toHaveLength(1);
  });

  it("shows the final stars at once and no flourish when motion is reduced", async () => {
    const { test, root } = await solveFirst(true);
    expect(solved(root)).toBe(true);
    expect(scaled(test)).toBe(0);
    expect(root.querySelectorAll(".ch-solved .wg-star--on")).toHaveLength(3);
  });

  const winPass = async (reduced: boolean) => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({
      save: (base) => withReduced(reduced)(withGame(game)(base)),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    await clickTool(mounted.container, "resign");
    await clickSheetButton("Resign");
    return test;
  };

  it("flourishes a win and respects reduced motion", async () => {
    const test = await winPass(false);
    expect(document.querySelector('[data-flourish="win"]')).not.toBeNull();
    expect(scaled(test)).toBe(1);
    expect(test.events).toContain("win");
    mounted?.unmount();
    document.body.replaceChildren();
    const quiet = await winPass(true);
    expect(document.querySelector('[data-flourish="win"]')).not.toBeNull();
    expect(scaled(quiet)).toBe(0);
  });

  it("does not flourish a loss and plays the lose sound", async () => {
    const test = await createTestEnv({
      route: {
        name: "game",
        params: { mode: "ai", opponent: "pip", side: "white", resume: false },
      },
    });
    mounted = await mountApp(test.env);
    await flush(8);
    await clickTool(mounted.container, "resign");
    await clickSheetButton("Resign");
    expect(document.querySelector('[data-flourish="none"]')).not.toBeNull();
    expect(scaled(test)).toBe(0);
    expect(test.events).toContain("lose");
  });

  it("plays the draw sound for an agreed draw", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    await clickTool(mounted.container, "draw");
    await flush();
    await clickSheetButton("Offer draw");
    expect(test.events).toContain("draw");
  });
});

describe("chapter unlock celebration", () => {
  const unlockChapter = async (reduced: boolean) => {
    const puzzle = PUZZLES[7];
    if (puzzle === undefined) throw new Error("missing puzzle");
    const test = await createTestEnv({
      save: (base) => withReduced(reduced)(withStars(21)(base)),
      route: { name: "puzzle", params: { id: puzzle.id } },
    });
    mounted = await mountApp(test.env);
    await solveBySolution(mounted.container, puzzle);
    return test;
  };

  it("staggers the unlock lines and emits one unlock event", async () => {
    const test = await unlockChapter(false);
    expect(document.querySelectorAll("[data-celebrate]").length).toBeGreaterThan(0);
    expect(celebrated(test)).toBe(document.querySelectorAll("[data-celebrate]").length);
    expect(test.events.filter((event) => event === "unlock")).toHaveLength(1);
  });

  it("shows the unlock without motion when reduced", async () => {
    const test = await unlockChapter(true);
    expect(document.querySelector("[data-unlock-list]")).not.toBeNull();
    expect(celebrated(test)).toBe(0);
  });
});

describe("sound, music and haptics settings", () => {
  const toggle = (root: ParentNode, label: string): HTMLElement => {
    const found = Array.from(root.querySelectorAll<HTMLElement>('[role="switch"]')).find((el) =>
      (el.getAttribute("aria-label") ?? el.textContent ?? "").includes(label),
    );
    if (!found) throw new Error(`toggle ${label} missing`);
    return found;
  };

  const ready = async (section: "sound" | "help" = "sound") => {
    const test = await createTestEnv({
      route: { name: "settingsSection", params: { section } },
      save: (base) => ({ ...base, onboardingDone: true }),
    });
    for (const id of [...FEEDBACK_EVENTS, MUSIC_ID]) test.env.audio.addBuffer(id, {});
    mounted = await mountApp(test.env);
    await test.env.audio.unlock();
    await flush();
    return { test, root: mounted.container };
  };

  it("starts the music after the first gesture and stops it when switched off", async () => {
    const { test, root } = await ready();
    test.env.audio.playMusic(MUSIC_ID);
    expect(test.env.audio.currentMusic).toBe(MUSIC_ID);
    await click(toggle(root, "Music"));
    expect(saveOf(test).settings.music).toBe(false);
    expect(test.env.audio.currentMusic).toBeNull();
    await click(toggle(root, "Music"));
    expect(saveOf(test).settings.music).toBe(true);
    expect(test.env.audio.currentMusic).toBe(MUSIC_ID);
  });

  it("silences effects and haptics when their switches are off", async () => {
    const { test, root } = await ready();
    const voices = (): number => test.context.sources.length;
    test.env.feedback.emit("capture");
    const base = voices();
    expect(base).toBeGreaterThan(0);
    expect(test.buzzes).toContain("impact:medium");
    await click(toggle(root, "Sound effects"));
    await click(toggle(root, "Haptics"));
    const buzzes = test.buzzes.length;
    const before = voices();
    test.env.feedback.emit("capture");
    test.env.feedback.emit("check");
    expect(voices()).toBe(before);
    expect(test.buzzes.length).toBe(buzzes);
    await click(toggle(root, "Sound effects"));
    await click(toggle(root, "Haptics"));
    test.env.feedback.emit("capture");
    expect(voices()).toBeGreaterThan(before);
    expect(test.buzzes.length).toBeGreaterThan(buzzes);
  });

  it("plays the button click for a real button press", async () => {
    const { test, root } = await ready("help");
    await click(byText(root, "button", "Show the welcome screen again"));
    expect(test.events).toContain("button");
  });

  it("keeps the three switches across a reload of the save", async () => {
    const { test, root } = await ready();
    await click(toggle(root, "Sound effects"));
    await click(toggle(root, "Music"));
    await click(toggle(root, "Haptics"));
    await test.env.services.store.flush();
    const reloaded = createServices({ adapter: test.adapter, delayMs: 0 });
    await reloaded.start();
    const { settings } = reloaded.store.get();
    expect([settings.sound, settings.music, settings.haptics]).toEqual([false, false, false]);
    expect(reloaded.settings.get()).toMatchObject({ sound: false, music: false, haptics: false });
  });

  it("suspends audio when the app is paused and resumes it", async () => {
    const { test } = await ready();
    test.lifecycle.pause();
    await flush();
    expect(test.context.suspendCalls).toBe(1);
    test.lifecycle.resume();
    await flush();
    expect(test.context.state).toBe("running");
  });

  it("unlocks audio on the first gesture", async () => {
    const test = await createTestEnv({ route: { name: "home" } });
    test.env.audio.addBuffer(MUSIC_ID, {});
    test.env.audio.playMusic(MUSIC_ID);
    mounted = await mountApp(test.env);
    expect(test.env.audio.unlocked).toBe(false);
    document.dispatchEvent(new Event("pointerdown"));
    await flush();
    expect(test.env.audio.unlocked).toBe(true);
    expect(test.env.audio.currentMusic).toBe(MUSIC_ID);
  });
});
