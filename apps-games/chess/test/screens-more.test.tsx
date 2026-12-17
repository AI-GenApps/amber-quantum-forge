import {
  buildHistoryRecord,
  createGame,
  type HistoryRecord,
  parseDate,
  WHITE,
} from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import pkg from "../package.json";
import { HOWTO_PAGES } from "../src/app/routes";
import type { ChessSave } from "../src/save/types";
import { FONT_FAMILIES } from "../src/theme/fonts";
import { pieceAt } from "./helpers/board";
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

describe("statistics, history and replay", () => {
  it("shows the rating and puzzle progress", async () => {
    const { root } = await open({ name: "stats" });
    expect(root.querySelector("[data-rating]")).not.toBeNull();
    expect(root.querySelector("[data-total-stars]")?.getAttribute("data-total-stars")).toBe("30");
    expect(root.querySelectorAll("[data-opponent]")).toHaveLength(5);
  });

  it("lists finished games and replays them move by move", async () => {
    const { root } = await open({ name: "history" });
    expect(root.querySelectorAll("[data-history-id]")).toHaveLength(1);
    await click(root.querySelector('[data-history-id="g1"]'));
    expect(screenName(root)).toBe("replay");
    expect(pieceAt(root, "h4")).toBeNull();
    await click(root.querySelector('[data-step="last"]'));
    expect(pieceAt(root, "h4")).toBe("bq");
    await click(root.querySelector('[data-step="prev"]'));
    expect(pieceAt(root, "h4")).toBeNull();
    await click(root.querySelector('[data-step="first"]'));
    expect(pieceAt(root, "f2")).toBe("wp");
    await click(root.querySelector('[data-step="flip"]'));
    expect(root.querySelector('[data-board][data-flipped="true"]')).not.toBeNull();
  });

  it("shows an empty history message", async () => {
    const { root } = await open({ name: "history" }, (base) => base);
    expect(root.querySelector("[data-history-empty]")).not.toBeNull();
  });

  it("shares the replayed game", async () => {
    const { test, root } = await open({ name: "replay", params: { id: "g1" } });
    await click(root.querySelector('button[aria-label="Share game"]'));
    expect(test.shares[0]?.text).toContain("Qh4#");
  });
});

describe("settings", () => {
  const toggle = (root: ParentNode, label: string): HTMLElement => {
    const found = Array.from(root.querySelectorAll<HTMLElement>('[role="switch"]')).find((el) =>
      (el.getAttribute("aria-label") ?? el.textContent ?? "").includes(label),
    );
    if (!found) throw new Error(`toggle ${label} missing`);
    return found;
  };

  it("writes the sound and accessibility toggles through to the save", async () => {
    const { test, root } = await open({ name: "settingsSection", params: { section: "sound" } });
    await click(toggle(root, "Sound effects"));
    expect(saveOf(test).settings.sound).toBe(false);
    await click(toggle(root, "High contrast"));
    expect(saveOf(test).settings.highContrast).toBe(true);
    expect(document.documentElement.dataset.contrast).toBe("high");
    await click(toggle(root, "Reduce motion"));
    expect(document.documentElement.dataset.reducedMotion).toBe("true");
  });

  it("writes the board toggles through to the save", async () => {
    const { test, root } = await open({ name: "settingsSection", params: { section: "board" } });
    await click(toggle(root, "Show coordinates"));
    expect(saveOf(test).settings.showCoordinates).toBe(false);
    await click(toggle(root, "Confirm each move"));
    expect(saveOf(test).settings.confirmMoves).toBe(true);
  });

  it("only lets unlocked boards and piece sets be chosen", async () => {
    const { test, root } = await open({ name: "settingsSection", params: { section: "board" } });
    const board = (id: string): HTMLElement | null => root.querySelector(`[data-choice="${id}"]`);
    expect(board("midnight-study")?.getAttribute("data-locked")).toBe("true");
    expect(board("felt-parchment")?.getAttribute("data-locked")).toBe("false");
    await click(board("felt-parchment"));
    expect(saveOf(test).settings.boardTheme).toBe("felt-parchment");
    await click(board("midnight-study"));
    expect(saveOf(test).settings.boardTheme).toBe("felt-parchment");
    await click(board("boxwood-rosewood"));
    expect(saveOf(test).settings.pieceSet).toBe("boxwood-rosewood");
  });

  it("resets progress only after two confirmations", async () => {
    const { test, root } = await open({ name: "settings" });
    await click(byText(root, "button", "Reset all progress"));
    await click(byText(document, ".wg-sheet button", "Cancel"));
    expect(saveOf(test).history).toHaveLength(1);
    await click(byText(root, "button", "Reset all progress"));
    await click(byText(document, ".wg-sheet button", "Continue"));
    expect(saveOf(test).history).toHaveLength(1);
    await click(byText(document, ".wg-sheet button", "Erase everything"));
    await flush(8);
    expect(saveOf(test).history).toHaveLength(0);
    expect(screenName(root)).toBe("designPicker");
    expect(saveOf(test).settings.appDesign).toBeUndefined();
  });
});

describe("how to play, about and chapters", () => {
  it("pages through all six how to play pages", async () => {
    const { root } = await open({ name: "howto", params: { page: "board" } });
    for (const page of HOWTO_PAGES) {
      expect(root.querySelector(`[data-howto-page="${page}"]`)).not.toBeNull();
      if (page !== "daily") await click(byText(root, "button", "Next"));
    }
    await click(byText(root, "button", "Previous"));
    expect(root.querySelector('[data-howto-page="puzzles"]')).not.toBeNull();
  });

  it("shows the version, privacy line and font credits", async () => {
    const { root } = await open({ name: "about" });
    expect(root.querySelector("[data-version]")?.getAttribute("data-version")).toBe(pkg.version);
    expect(root.querySelector('[data-font="Cinzel"]')).not.toBeNull();
    expect(root.querySelector('[data-font="Inter"]')).not.toBeNull();
    for (const family of FONT_FAMILIES) {
      expect(root.querySelector(`[data-font="${family}"]`), family).not.toBeNull();
    }
    expect(root.querySelector('[data-font="Space Grotesk"]')?.textContent).toContain(
      "SIL Open Font License 1.1",
    );
    expect(root.querySelector('[data-privacy="offline"]')?.textContent).toMatch(
      /make no network requests/,
    );
    expect(root.querySelector('[data-privacy="online"]')?.textContent).toMatch(
      /nickname, your moves and your rating/,
    );
    expect(root.querySelector('[data-privacy="opponents"]')?.textContent).toBe(
      "Online matches may include AI opponents when no other player is available.",
    );
  });

  it("lists puzzles of a chapter and opens one", async () => {
    const { root } = await open({ name: "puzzleList", params: { chapter: 1 } });
    expect(root.querySelectorAll("[data-puzzle]").length).toBeGreaterThan(0);
    await click(root.querySelector("[data-puzzle]"));
    expect(screenName(root)).toBe("puzzle");
  });
});
