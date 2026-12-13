import { START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { tapMove } from "../helpers/board";
import { createTestEnv, type Mounted, mountApp, removeAnimate } from "../helpers/env";
import { clickSheetButton, clickTool, savedGame, saveOf, sheetText } from "../helpers/play";
import { bannerText, openPass, panelName } from "./kit";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const NAMES = ["Asha", "Ben"] as const;
const open = async (startFen = START_FEN) => {
  const opened = await openPass({ pass: { names: NAMES, startFen } });
  mounted = opened.mounted;
  return opened;
};

describe("names in the game", () => {
  it("shows the names on both panels and in the turn indicator", async () => {
    const { root } = await open();
    expect(panelName(root, "white")).toBe("Asha");
    expect(panelName(root, "black")).toBe("Ben");
    const white = root.querySelector('[data-panel][data-side="white"]');
    expect(white?.getAttribute("aria-label")).toBe("Asha. White · to move");
    expect(white?.querySelector('[data-current-turn="true"]')).not.toBeNull();
    await tapMove(root, "e2", "e4");
    const black = root.querySelector('[data-panel][data-side="black"]');
    expect(black?.querySelector('[data-current-turn="true"]')?.textContent).toContain("Black");
    expect(black?.getAttribute("aria-current")).toBe("true");
  });

  it("announces whose move it is in the banner", async () => {
    const { root } = await open();
    expect(bannerText(root)).toBe("Asha to move");
    await tapMove(root, "e2", "e4");
    expect(bannerText(root)).toBe("Ben to move");
  });

  it("names the player in check", async () => {
    const { root } = await open("4k3/8/8/8/8/8/8/R3K3 w - - 0 1");
    await tapMove(root, "a1", "a8");
    expect(bannerText(root)).toBe("Ben is in check");
  });

  it("keeps White and Black in the banner while both players keep the default names", async () => {
    const opened = await openPass({ pass: { names: ["Player 1", "Player 2"] } });
    mounted = opened.mounted;
    const { root } = opened;
    expect(bannerText(root)).toBe("White to move");
    expect(panelName(root, "white")).toBe("Player 1");
  });

  it("puts the winner's name in the result sheet and the names in the PGN", async () => {
    const { test, root } = await open("6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1");
    await tapMove(root, "a1", "a8");
    expect(sheetText()).toMatch(/Asha wins/);
    expect(sheetText()).toMatch(/by checkmate/);
    expect(bannerText(root)).toBe("Asha wins");
    const pgn = saveOf(test).history[0]?.pgn ?? "";
    expect(pgn).toContain('[White "Asha"]');
    expect(pgn).toContain('[Black "Ben"]');
    expect(pgn).toContain('[Result "1-0"]');
  });

  it("names the resigning player's opponent as the winner", async () => {
    const { test, root } = await open();
    await tapMove(root, "e2", "e4");
    await clickTool(root, "resign");
    await clickSheetButton("Resign");
    expect(sheetText()).toMatch(/Asha wins/);
    expect(saveOf(test).history[0]?.pgn).toContain('[Black "Ben"]');
  });
});

describe("names after a resume", () => {
  it("restores the names, the start position and the banner", async () => {
    const fen = "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1";
    const first = await open(fen);
    await tapMove(first.root, "e2", "e4");
    expect(savedGame(first.test)?.playerNames).toEqual(["Asha", "Ben"]);
    expect(savedGame(first.test)?.initialFen).toBe(fen);
    expect(savedGame(first.test)?.startMode).toBe("standard");
    first.mounted.unmount();
    document.body.replaceChildren();
    const saved = saveOf(first.test);
    const again = await createTestEnv({
      save: () => saved,
      route: {
        name: "game",
        params: { mode: "pass", opponent: null, side: "white", resume: true },
      },
    });
    mounted = await mountApp(again.env);
    expect(panelName(mounted.container, "white")).toBe("Asha");
    expect(panelName(mounted.container, "black")).toBe("Ben");
    expect(bannerText(mounted.container)).toBe("Ben to move");
  });
});
