import { START_FEN, timeControl } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import {
  clockOf,
  type Opened,
  openSaved,
  pausedClock,
  resumeButton,
  savedClockGame,
} from "./helpers/clock";
import { byText, click, flush, removeAnimate } from "./helpers/env";
import { clickTool, savedGame } from "./helpers/play";

let opened: Opened | null = null;
afterEach(() => {
  opened?.mounted.unmount();
  opened = null;
  removeAnimate();
  document.body.replaceChildren();
});

describe("rematch after Continue", () => {
  it("keeps the time control and face-to-face setting of a resumed game", async () => {
    const game = savedClockGame(START_FEN, pausedClock(timeControl(5, 0), 12_000), ["e4"]);
    opened = await openSaved(game, (base) => {
      const saved = base.game;
      return saved === null ? base : { ...base, game: { ...saved, faceToFace: true } };
    });
    const { test, root } = opened;
    expect(clockOf(root, "white")).toBe("4:48");
    await click(resumeButton(root));
    await clickTool(root, "resign");
    await click(byText(document, ".wg-sheet button", "Resign"));
    await click(byText(document, ".wg-sheet button", "Rematch"));
    await flush();
    expect(clockOf(root, "white")).toBe("5:00");
    expect(clockOf(root, "black")).toBe("5:00");
    expect(root.querySelector('[data-panel="top"]')?.getAttribute("data-rotated")).toBe("true");
    expect(savedGame(test)?.clock?.control).toEqual(timeControl(5, 0));
    expect(savedGame(test)?.faceToFace).toBe(true);
    expect(savedGame(test)?.moves).toEqual([]);
  });

  it("keeps the time control when restarting a resumed game from the menu", async () => {
    const game = savedClockGame(START_FEN, pausedClock(timeControl(5, 0), 12_000), ["e4"]);
    opened = await openSaved(game);
    const { test, root } = opened;
    await click(resumeButton(root));
    await click(root.querySelector('button[aria-label="Menu"]'));
    await click(byText(document, ".wg-sheet button", "Restart"));
    await click(byText(document, ".wg-sheet button", "Restart"));
    await flush();
    expect(clockOf(root, "white")).toBe("5:00");
    expect(savedGame(test)?.clock?.control).toEqual(timeControl(5, 0));
  });
});
