import { BISHOP, createGame, KNIGHT, PAWN, QUEEN, ROOK, WHITE } from "@web-games/chess-core";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { resolveBoardStyle } from "../src/board/themes";
import { CapturedTray } from "../src/game/CapturedTray";
import type { CapturedPiece } from "../src/game/capture-history";
import { tapMove } from "./helpers/board";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
} from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const startPass = async (control: "none" | "10+0" = "none") => {
  const test = await createTestEnv({ route: { name: "setup", params: { mode: "pass" } } });
  mounted = await mountApp(test.env);
  const root = mounted.container;
  await click(root.querySelector(`[data-time="${control}"]`));
  await click(byText(root, "button", "Start game"));
  await flush();
  return root;
};

describe("offline game controls", () => {
  it("shows the active player and an opening-state move history", async () => {
    const root = await startPass();
    const white = root.querySelector<HTMLElement>('[data-panel][data-side="white"]');
    expect(white?.tagName.toLowerCase()).toBe("section");
    expect(white?.getAttribute("aria-current")).toBe("true");
    expect(white?.querySelector(".ch-panel-sub")?.textContent).toContain("White · to move");
    expect(white?.querySelector(".ch-captured")?.getAttribute("aria-label")).toContain(
      "No captures. Material even.",
    );
    expect(white?.querySelector('.ch-captured[data-balance="even"]')?.textContent).toContain("±0");
    expect(root.querySelector(".ch-moves-empty--offline")?.textContent).toContain(
      "Your opening moves will appear here",
    );

    await tapMove(root, "e2", "e4");
    await flush();

    expect(
      root.querySelector('[data-panel][data-side="black"]')?.getAttribute("aria-current"),
    ).toBe("true");
    expect(root.querySelector('.ch-moves--offline [data-ply="0"]')?.textContent).toBe("e4");
    expect(
      root.querySelector('.ch-moves--offline [data-ply="0"]')?.getAttribute("aria-current"),
    ).toBe("true");
    expect(root.querySelector(".ch-moves--offline")?.getAttribute("data-ply-count")).toBe("1");
  });

  it("shows captured pieces and the material balance for both players", async () => {
    const root = await startPass();
    await tapMove(root, "e2", "e4");
    await flush();
    await tapMove(root, "d7", "d5");
    await flush();
    await tapMove(root, "e4", "d5");
    await flush();

    const whiteTray = root.querySelector('.ch-panel[data-side="white"] .ch-captured');
    const blackTray = root.querySelector('.ch-panel[data-side="black"] .ch-captured');
    expect(whiteTray?.getAttribute("data-balance")).toBe("up");
    expect(whiteTray?.textContent).toContain("+1");
    expect(whiteTray?.getAttribute("aria-label")).toContain("Captured: 1 pawn");
    expect(blackTray?.getAttribute("data-balance")).toBe("down");
    expect(blackTray?.textContent).toContain("−1");
    expect(blackTray?.getAttribute("aria-label")).toContain("Material behind by 1");
  });

  it("groups a full captured set into a compact material strip", () => {
    const captures: CapturedPiece[] = [
      { by: WHITE, type: PAWN },
      { by: WHITE, type: PAWN },
      { by: WHITE, type: KNIGHT },
      { by: WHITE, type: BISHOP },
      { by: WHITE, type: ROOK },
      { by: WHITE, type: QUEEN },
    ];
    const root = document.createElement("div");
    document.body.append(root);
    render(
      <CapturedTray
        position={createGame().position()}
        by={WHITE}
        style={resolveBoardStyle("shatranj", "royale", false)}
        captures={captures}
        variant="offline"
      />,
      root,
    );
    const tray = root.querySelector(".ch-captured");

    expect(tray?.querySelectorAll(".ch-captured-piece")).toHaveLength(5);
    expect(tray?.querySelectorAll("svg")).toHaveLength(5);
    expect(tray?.querySelector('[data-captured-count="2"]')).not.toBeNull();
    expect(tray?.textContent).toContain("±0");
  });

  it("does not count a promoted pawn as a captured piece", async () => {
    const game = gameFrom("7k/P7/8/8/8/8/8/K7 w - - 0 1", { moves: ["a8=Q+"] });
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    const tray = mounted.container.querySelector('.ch-panel[data-side="white"] .ch-captured');

    expect(tray?.getAttribute("data-count")).toBe("0");
    expect(tray?.querySelectorAll(".ch-captured-piece")).toHaveLength(0);
    expect(tray?.textContent).toContain("+9");
    expect(tray?.getAttribute("aria-label")).toContain("No captures");
  });

  it("keeps touch controls labeled, reachable and theme-driven", async () => {
    const root = await startPass("10+0");
    const toolbar = root.querySelector<HTMLElement>('[role="toolbar"][aria-label="Game tools"]');
    expect(toolbar?.getAttribute("aria-orientation")).toBe("horizontal");
    expect(toolbar?.querySelector('[data-tool="hint"]')).toBeNull();
    expect(
      root
        .querySelector('[data-panel][data-side="white"] [data-clock-slot][role="timer"]')
        ?.getAttribute("aria-label"),
    ).toBe("White clock, 10 min 0 s left");

    for (const control of toolbar?.querySelectorAll<HTMLButtonElement>("button.ch-tool") ?? []) {
      expect(window.getComputedStyle(control).minHeight).toBe("52px");
      expect(window.getComputedStyle(control).minWidth).toBe("44px");
    }
  });
});
