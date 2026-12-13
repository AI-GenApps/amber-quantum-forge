import {
  buildHandicapFen,
  chess960Fen,
  type SplitTimeControl,
  START_FEN,
  timeControl,
} from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { pieceAt, tapMove } from "../helpers/board";
import { clockOf, resumeButton } from "../helpers/clock";
import { click, type Mounted, removeAnimate } from "../helpers/env";
import { clickSheetButton, clickTool, savedGame, saveOf, sheetText } from "../helpers/play";
import { bannerText, type Opened, openPass, reopenSaved } from "./kit";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const SPLIT: SplitTimeControl = { white: timeControl(10, 2), black: timeControl(3, 5) };
const split = async (): Promise<Opened> => {
  const opened = await openPass({
    perSideClock: SPLIT,
    pass: { names: ["Asha", "Ben"] },
  });
  mounted = opened.mounted;
  return opened;
};

describe("separate clocks in play", () => {
  it("starts each side on its own time", async () => {
    const { root } = await split();
    expect(clockOf(root, "white")).toBe("10:00");
    expect(clockOf(root, "black")).toBe("3:00");
  });

  it("adds each player's own increment after their move", async () => {
    const { test, root } = await split();
    await test.time.advance(4000);
    await tapMove(root, "e2", "e4");
    expect(clockOf(root, "white")).toBe("9:58");
    await test.time.advance(6000);
    await tapMove(root, "e7", "e5");
    expect(clockOf(root, "black")).toBe("2:59");
    await test.time.advance(1000);
    await tapMove(root, "g1", "f3");
    expect(clockOf(root, "white")).toBe("9:59");
    expect(clockOf(root, "black")).toBe("2:59");
  });

  it("flags the player whose own, shorter clock runs out", async () => {
    const { test, root } = await split();
    await tapMove(root, "e2", "e4");
    await test.time.advance(184_000);
    expect(sheetText()).toMatch(/Asha wins/);
    expect(sheetText()).toMatch(/on time/);
    expect(sheetText()).toMatch(/Time control 10\+2\/3\+5/);
    expect(bannerText(root)).toBe("Asha wins");
  });

  it("writes both controls into the PGN", async () => {
    const { test, root } = await split();
    await tapMove(root, "e2", "e4");
    await clickTool(root, "resign");
    await clickSheetButton("Resign");
    const pgn = saveOf(test).history[0]?.pgn ?? "";
    expect(pgn).toContain('[TimeControl "?"]');
    expect(pgn).toContain('[WhiteTimeControl "600+2"]');
    expect(pgn).toContain('[BlackTimeControl "180+5"]');
  });

  it("keeps both clocks and increments after a resume", async () => {
    const first = await split();
    await first.test.time.advance(4000);
    await tapMove(first.root, "e2", "e4");
    expect(savedGame(first.test)?.clock?.blackControl).toEqual(timeControl(3, 5));
    const again = await reopenSaved(first);
    mounted = again.mounted;
    expect(clockOf(again.root, "white")).toBe("9:58");
    expect(clockOf(again.root, "black")).toBe("3:00");
    await click(resumeButton(again.root));
    await again.test.time.advance(2000);
    await tapMove(again.root, "e7", "e5");
    expect(clockOf(again.root, "black")).toBe("3:03");
    expect(clockOf(again.root, "white")).toBe("9:58");
  });
});

describe("resuming other start positions", () => {
  it("restores a Balance Game without the removed pieces", async () => {
    const fen = buildHandicapFen([3, 59]);
    const first = await openPass({ pass: { startFen: fen, startMode: "handicap" } });
    mounted = first.mounted;
    await tapMove(first.root, "e2", "e4");
    const again = await reopenSaved(first);
    mounted = again.mounted;
    expect(savedGame(again.test)?.initialFen).toBe(fen);
    expect(savedGame(again.test)?.startMode).toBe("handicap");
    expect(pieceAt(again.root, "d1")).toBeNull();
    expect(pieceAt(again.root, "d8")).toBeNull();
    expect(pieceAt(again.root, "e4")).toBe("wp");
  });

  it("restores a Chess960 game and its history", async () => {
    const fen = chess960Fen(7);
    const first = await openPass({ pass: { startFen: fen, startMode: "chess960" } });
    mounted = first.mounted;
    await tapMove(first.root, "e2", "e4");
    const again = await reopenSaved(first);
    mounted = again.mounted;
    expect(savedGame(again.test)?.initialFen).toBe(fen);
    expect(savedGame(again.test)?.startMode).toBe("chess960");
    expect(savedGame(again.test)?.moves).toEqual(["e4"]);
    expect(pieceAt(again.root, "e4")).toBe("wp");
  });

  it("falls back to the standard start for a start position that does not parse", async () => {
    const opened = await openPass({ pass: { startFen: "not a fen" } });
    mounted = opened.mounted;
    expect(savedGame(opened.test)?.initialFen).toBe(START_FEN);
  });
});
