import { START_FEN, timeControl } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import type { AppDesign } from "../../src/design/types";
import type { LastGameConfig } from "../../src/save/config-types";
import type { ChessSave, GameInProgress } from "../../src/save/types";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  type TestEnv,
} from "../helpers/env";
import { gameFrom } from "../helpers/games";
import { saveOf } from "../helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const RAVI: LastGameConfig = {
  mode: "ai",
  opponent: "ravi",
  side: "white",
  time: timeControl(5, 0),
};

const PASS: LastGameConfig = {
  mode: "pass",
  opponent: null,
  side: "white",
  time: { white: timeControl(10, 2), black: timeControl(3, 5) },
  pass: {
    names: ["Asha", "Ben"],
    flipAfterTurn: false,
    startMode: "chess960",
    chess960Id: "random",
  },
};

const aiGame = (moves: string[]): GameInProgress =>
  gameFrom(START_FEN, { mode: "ai", opponent: "ingrid", moves, timeSetting: timeControl(10, 0) });

interface Seed {
  readonly config?: LastGameConfig | null;
  readonly game?: GameInProgress | null;
}

const openHome = async (
  design: AppDesign,
  seed: Seed = {},
): Promise<{ test: TestEnv; root: HTMLElement }> => {
  const test = await createTestEnv({
    route: { name: "home" },
    save: (base): ChessSave => ({
      ...base,
      onboardingDone: true,
      settings: { ...base.settings, appDesign: design },
      lastGameConfig: seed.config ?? null,
      game: seed.game ?? null,
    }),
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const screenName = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;
const part = (root: ParentNode, selector: string): string =>
  root.querySelector(selector)?.textContent?.trim() ?? "";
const dialog = (): HTMLElement | null => document.querySelector(".wg-sheet");
const modeCards = (root: ParentNode): string[] =>
  ["Play the computer", "Play online", "Pass and play"].filter(
    (label) => byText(root, "button", label) !== null,
  );

describe.each(["classic", "studio"] as const)("Home quick start (%s design)", (design) => {
  it("keeps the existing primary action when there is no game and no saved setup", async () => {
    const { root } = await openHome(design);
    expect(root.querySelector("[data-quick-start]")).toBeNull();
    const primary = root.querySelector(".ch-home-play, .studio-play-button");
    expect(primary?.textContent).toContain("Play the computer");
    expect(modeCards(root)).toHaveLength(3);
    await click(primary);
    expect(screenName(root)).toBe("setup");
  });

  it("offers Quick Play with the saved setup and a Change setup gear", async () => {
    const { root } = await openHome(design, { config: RAVI });
    const quick = root.querySelector("[data-quick-start]");
    expect(quick?.getAttribute("data-quick-start")).toBe("play");
    expect(part(root, "[data-quick-main] .ch-quick-title")).toBe("Quick play");
    expect(part(root, "[data-quick-subtitle]")).toBe("vs Ravi (1350) · 5 min");
    expect(root.querySelector("[data-quick-setup]")?.getAttribute("aria-label")).toBe(
      "Change setup",
    );
    expect(root.querySelector("[data-quick-new]")).toBeNull();
    expect(byText(root, "button", "Continue game")).toBeNull();
    expect(modeCards(root)).toHaveLength(3);
  });

  it("describes a Pass and Play setup", async () => {
    const { root } = await openHome(design, { config: PASS });
    expect(part(root, "[data-quick-subtitle]")).toBe("Pass and Play · 10+2 / 3+5 · Chess960");
  });

  it("starts a game from the saved setup with one tap and leaves the setup as it was", async () => {
    const { test, root } = await openHome(design, { config: RAVI });
    await click(root.querySelector("[data-quick-main]"));
    expect(screenName(root)).toBe("game");
    const game = saveOf(test).game;
    expect(game?.opponent).toBe("ravi");
    expect(game?.mode).toBe("ai");
    expect(game?.moves).toEqual([]);
    expect(game?.clock?.control).toEqual(timeControl(5, 0));
    expect(saveOf(test).lastGameConfig).toEqual(RAVI);
  });

  it("starts a Pass and Play game with the names, clocks and a Chess960 position", async () => {
    const { test, root } = await openHome(design, { config: PASS });
    await click(root.querySelector("[data-quick-main]"));
    const game = saveOf(test).game;
    expect(game?.playerNames).toEqual(["Asha", "Ben"]);
    expect(game?.startMode).toBe("chess960");
    expect(game?.flipAfterTurn).toBe(false);
    expect(game?.clock?.control).toEqual(timeControl(10, 2));
    expect(game?.clock?.blackControl).toEqual(timeControl(3, 5));
    expect(saveOf(test).lastGameConfig).toEqual(PASS);
  });

  it("opens the setup prefilled with the saved setup from the gear", async () => {
    const { root } = await openHome(design, { config: { ...RAVI, side: "black" } });
    await click(root.querySelector("[data-quick-setup]"));
    expect(screenName(root)).toBe("setup");
    expect(root.querySelector('[data-persona="ravi"]')?.getAttribute("aria-checked")).toBe("true");
    expect(root.querySelector('[data-persona="pip"]')?.getAttribute("aria-checked")).toBe("false");
    expect(root.querySelector('[data-side="black"]')?.getAttribute("aria-checked")).toBe("true");
    expect(root.querySelector('[data-time="5+0"]')?.getAttribute("aria-checked")).toBe("true");
  });

  it("prefills every Pass and Play option from the gear", async () => {
    const { root } = await openHome(design, { config: PASS });
    await click(root.querySelector("[data-quick-setup]"));
    expect(screenName(root)).toBe("setup");
    const name = (side: string) =>
      root.querySelector<HTMLInputElement>(`[data-name-field="${side}"]`)?.value;
    expect(name("white")).toBe("Asha");
    expect(name("black")).toBe("Ben");
    expect(root.querySelector('[data-start-mode="chess960"]')?.getAttribute("aria-checked")).toBe(
      "true",
    );
    expect(root.querySelector("[data-time-split]")).not.toBeNull();
    expect(root.querySelector('[data-time-player="black"]')).not.toBeNull();
    // Seating: the last game was face to face, so "Flip board after each turn" comes back off.
    const flip = byText(root, '[role="switch"]', "Flip board after each turn");
    expect(flip?.getAttribute("aria-checked")).toBe("false");
  });

  it("shows Continue with the match summary and a compact + New", async () => {
    const { root } = await openHome(design, { config: RAVI, game: aiGame(["e4", "e5", "Nf3"]) });
    expect(root.querySelector("[data-quick-start]")?.getAttribute("data-quick-start")).toBe(
      "continue",
    );
    expect(part(root, "[data-quick-main] .ch-quick-title")).toBe("Continue game");
    expect(part(root, "[data-quick-subtitle]")).toBe("vs Ingrid (1700) · move 2 · 10+0");
    expect(part(root, "[data-quick-new]")).toBe("+ New");
    expect(root.querySelector("[data-quick-setup]")).toBeNull();
    expect(modeCards(root)).toHaveLength(3);
  });

  it("hides + New when no setup was remembered", async () => {
    const { root } = await openHome(design, { game: aiGame(["e4"]) });
    expect(part(root, "[data-quick-main] .ch-quick-title")).toBe("Continue game");
    expect(root.querySelector("[data-quick-new]")).toBeNull();
  });

  it("continues the saved game from the Continue button", async () => {
    const { test, root } = await openHome(design, { config: RAVI, game: aiGame(["e4", "e5"]) });
    await click(root.querySelector("[data-quick-main]"));
    expect(screenName(root)).toBe("game");
    expect(saveOf(test).game?.opponent).toBe("ingrid");
    expect(saveOf(test).game?.moves).toEqual(["e4", "e5"]);
  });

  it("starts a fresh game at once when the current game has no moves", async () => {
    const { test, root } = await openHome(design, { config: RAVI, game: aiGame([]) });
    await click(root.querySelector("[data-quick-new]"));
    expect(dialog()).toBeNull();
    expect(screenName(root)).toBe("game");
    expect(saveOf(test).game?.opponent).toBe("ravi");
  });

  it("asks before replacing a game with moves, and cancel keeps it", async () => {
    const { test, root } = await openHome(design, { config: RAVI, game: aiGame(["e4", "e5"]) });
    await click(root.querySelector("[data-quick-new]"));
    expect(dialog()?.textContent).toContain("Start a new game?");
    await click(byText(document, ".wg-sheet button", "Cancel"));
    expect(screenName(root)).toBe("home");
    expect(saveOf(test).game?.opponent).toBe("ingrid");
    expect(saveOf(test).game?.moves).toEqual(["e4", "e5"]);
  });

  it("replaces the game with one from the saved setup once confirmed", async () => {
    const { test, root } = await openHome(design, { config: RAVI, game: aiGame(["e4", "e5"]) });
    await click(root.querySelector("[data-quick-new]"));
    await click(byText(document, ".wg-sheet button", "Start new game"));
    expect(screenName(root)).toBe("game");
    const game = saveOf(test).game;
    expect(game?.opponent).toBe("ravi");
    expect(game?.moves).toEqual([]);
    expect(game?.clock?.control).toEqual(timeControl(5, 0));
  });

  it("starts the Pass and Play setup from the saved setup with + New", async () => {
    const game = gameFrom(START_FEN, { moves: ["e4"], playerNames: ["Zed", "Yan"] });
    const { test, root } = await openHome(design, { config: PASS, game });
    expect(part(root, "[data-quick-subtitle]")).toBe("Zed vs Yan · move 1");
    await click(root.querySelector("[data-quick-new]"));
    await click(byText(document, ".wg-sheet button", "Start new game"));
    expect(saveOf(test).game?.playerNames).toEqual(["Asha", "Ben"]);
  });
});
