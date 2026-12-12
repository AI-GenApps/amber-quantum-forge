import {
  buildHistoryRecord,
  createGame,
  type HistoryRecord,
  PUZZLES,
  parseDate,
  WHITE,
} from "@web-games/chess-core";
import { assertNoPlatformFontFallback } from "@web-games/kit";
import { afterEach, describe, expect, it } from "vitest";
import type { ChessSave } from "../src/save/types";
import { FONT_FAMILIES } from "../src/theme/fonts";
import { pieceAt, pieceCount } from "./helpers/board";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
} from "./helpers/env";
import { saveOf } from "./helpers/play";
import { withStars } from "./helpers/puzzles";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const mate = (): HistoryRecord => {
  const game = createGame();
  for (const san of ["f3", "e5", "g4", "Qh4#"]) game.play(san);
  return buildHistoryRecord(game, {
    id: "g1",
    date: parseDate("2026-12-09") ?? { year: 2026, month: 12, day: 9 },
    opponent: "pip",
    playerColor: WHITE,
    rated: true,
    ratingChange: -12,
  });
};

const seeded = (base: ChessSave): ChessSave => ({
  ...withStars(30)(base),
  history: [mate()],
  onboardingDone: true,
});

const open = async (route: RouteSpec, save: (base: ChessSave) => ChessSave = seeded) => {
  const test = await createTestEnv({ route, save });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const screenName = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

const ROUTES: ReadonlyArray<readonly [RouteSpec, string, boolean]> = [
  [{ name: "boot" }, "boot", false],
  [{ name: "onboarding" }, "onboarding", false],
  [{ name: "designPicker" }, "designPicker", false],
  [{ name: "home" }, "home", false],
  [{ name: "setup", params: { mode: "ai" } }, "setup", true],
  [
    { name: "game", params: { mode: "ai", opponent: "pip", side: "white", resume: false } },
    "game",
    true,
  ],
  [{ name: "chapters" }, "chapters", true],
  [{ name: "puzzleList", params: { chapter: 1 } }, "puzzleList", true],
  [{ name: "puzzle", params: { id: PUZZLES[0]?.id ?? "" } }, "puzzle", true],
  [{ name: "daily" }, "daily", true],
  [{ name: "dailyPlay", params: { date: "2026-12-10" } }, "dailyPlay", true],
  [{ name: "archive" }, "archive", true],
  [{ name: "stats" }, "stats", true],
  [{ name: "history" }, "history", true],
  [{ name: "replay", params: { id: "g1" } }, "replay", true],
  [{ name: "settings" }, "settings", true],
  [{ name: "settingsSection", params: { section: "appearance" } }, "settingsSection", true],
  [{ name: "settingsSection", params: { section: "board" } }, "settingsSection", true],
  [{ name: "settingsSection", params: { section: "sound" } }, "settingsSection", true],
  [{ name: "settingsSection", params: { section: "profile" } }, "settingsSection", true],
  [{ name: "settingsSection", params: { section: "help" } }, "settingsSection", true],
  [{ name: "howto", params: { page: "board" } }, "howto", true],
  [{ name: "about" }, "about", true],
];

describe("every screen mounts", () => {
  for (const [route, name, hasBack] of ROUTES) {
    it(`mounts ${name} with a way back and bundled fonts only`, async () => {
      const test = await createTestEnv({ route, save: seeded });
      const never = (): Promise<void> => new Promise(() => undefined);
      mounted = await mountApp({ ...test.env, boot: name === "boot" ? never : test.env.boot });
      await flush();
      const root = mounted.container;
      expect(screenName(root)).toBe(name);
      if (hasBack) {
        const back = root.querySelector('button[aria-label="Back"]');
        expect(back, `${name} back button`).not.toBeNull();
      }
      expect(() =>
        assertNoPlatformFontFallback(root, { families: [...FONT_FAMILIES] }),
      ).not.toThrow();
    });
  }

  it("shows the missing puzzle, replay and date fallbacks with a back button", async () => {
    for (const route of [
      { name: "puzzle", params: { id: "nope" } },
      { name: "replay", params: { id: "nope" } },
      { name: "dailyPlay", params: { date: "x" } },
    ] as const) {
      const { root } = await open(route);
      expect(byText(root, "button", "Back")).not.toBeNull();
      mounted?.unmount();
    }
  });
});

describe("boot and onboarding", () => {
  it("goes to design selection on first run and home for configured saves", async () => {
    const fresh = await createTestEnv({ route: { name: "boot" } });
    mounted = await mountApp(fresh.env);
    await flush();
    expect(screenName(mounted.container)).toBe("designPicker");
    mounted.unmount();
    const returning = await createTestEnv({
      route: { name: "boot" },
      save: (base) => ({
        ...base,
        settings: { ...base.settings, appDesign: "classic" },
        onboardingDone: true,
      }),
    });
    mounted = await mountApp(returning.env);
    await flush();
    expect(screenName(mounted.container)).toBe("home");
  });

  it("reports boot progress and survives a failing boot", async () => {
    const test = await createTestEnv({ route: { name: "boot" } });
    mounted = await mountApp({
      ...test.env,
      boot: async () => {
        throw new Error("fonts failed");
      },
    });
    await flush();
    expect(screenName(mounted.container)).toBe("designPicker");
  });

  it("completes onboarding and opens home", async () => {
    const { test, root } = await open({ name: "onboarding" }, (base) => base);
    await click(byText(root, "button", "Skip"));
    expect(screenName(root)).toBe("home");
    expect(saveOf(test).onboardingDone).toBe(true);
  });
});

describe("home navigation", () => {
  const goes = async (label: string, expected: string, within = "button") => {
    const { root } = await open({ name: "home" });
    await click(byText(root, within, label));
    expect(screenName(root)).toBe(expected);
  };

  const goesTo = async (route: string, expected: string) => {
    const { root } = await open({ name: "home" });
    await click(root.querySelector(`.ch-app-nav [data-route="${route}"]`));
    expect(screenName(root)).toBe(expected);
  };

  it("shows the five shared destinations on Home", async () => {
    const { root } = await open({ name: "home" });
    expect(
      Array.from(root.querySelectorAll(".ch-app-nav [data-route]"), (item) =>
        item.getAttribute("data-route"),
      ),
    ).toEqual(["home", "stats", "history", "howto", "settings"]);
  });

  it("opens each main entry", async () => {
    await goes("Play the computer", "setup");
    mounted?.unmount();
    await goes("Pass and play", "setup");
    mounted?.unmount();
    await goes("Puzzles", "chapters");
    mounted?.unmount();
    await goesTo("stats", "stats");
    mounted?.unmount();
    await goesTo("history", "history");
    mounted?.unmount();
    await goesTo("settings", "settings");
    mounted?.unmount();
    await goesTo("howto", "howto");
  });

  it("opens About from Settings", async () => {
    const { root } = await open({ name: "home" });
    await click(root.querySelector('.ch-app-nav [data-route="settings"]'));
    expect(screenName(root)).toBe("settings");
    await click(root.querySelector('[data-settings-row="help"]'));
    await click(byText(root, "button", "About"));
    expect(screenName(root)).toBe("about");
  });

  it("opens the daily card and shows the streak", async () => {
    const { root } = await open({ name: "home" });
    expect(root.querySelector("[data-streak]")?.textContent).toMatch(/No streak/);
    await click(root.querySelector("[data-daily-card]"));
    expect(screenName(root)).toBe("daily");
  });

  it("offers to continue a saved game", async () => {
    const { root } = await open({ name: "home" }, (base) => ({
      ...seeded(base),
      game: {
        mode: "ai",
        opponent: "ravi",
        playerColor: WHITE,
        initialFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        moves: ["e4", "e5"],
        hintsUsed: 0,
        takebacks: 0,
        seed: 3,
        startedOn: "2026-12-10",
        clock: null,
        faceToFace: false,
      },
    }));
    await click(byText(root, "button", "Continue game"));
    expect(screenName(root)).toBe("game");
    expect(pieceAt(root, "e4")).toBe("wp");
    expect(pieceAt(root, "e5")).toBe("bp");
    expect(pieceCount(root)).toBe(32);
  });
});

describe("setup", () => {
  it("starts a game against the chosen opponent and side", async () => {
    const { test, root } = await open({ name: "setup", params: { mode: "ai" } });
    expect(root.querySelectorAll("[data-persona]")).toHaveLength(5);
    await click(root.querySelector('[data-persona="ravi"]'));
    expect(root.querySelector('[data-persona="ravi"]')?.getAttribute("aria-checked")).toBe("true");
    await click(root.querySelector('[data-side="black"]'));
    await click(byText(root, "button", "Start game"));
    await flush(8);
    expect(screenName(root)).toBe("game");
    expect(saveOf(test).game?.opponent).toBe("ravi");
    expect(saveOf(test).game?.playerColor).toBe(1);
  });
});
