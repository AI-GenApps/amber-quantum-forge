import { afterEach, describe, expect, it } from "vitest";
import { drag, legalDots, pieceAt, tap, tapMove } from "../helpers/board";
import { type Mounted, removeAnimate } from "../helpers/env";
import { savedGame } from "../helpers/play";
import { type Opened, openPass } from "./kit";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

/** King on c1 between the rooks on b1 and f1; castling is legal on both sides. */
const SPREAD = "4k3/8/8/8/8/8/8/1RK2R2 w FB - 0 1";
/** King f1 and rook g1 stand side by side: castling swaps them. */
const SWAP = "4k3/8/8/8/8/8/8/5KR1 w G - 0 1";

const open = async (fen: string, chess960Id?: number): Promise<Opened> => {
  const opened = await openPass({
    pass: {
      startFen: fen,
      startMode: "chess960",
      ...(chess960Id === undefined ? {} : { chess960Id }),
    },
    save: (base) => ({ ...base, settings: { ...base.settings, flipBoard: false } }),
  });
  mounted = opened.mounted;
  return opened;
};

describe("chess960 castling on the board", () => {
  it("marks the castling targets with dots: the rooks and where the king lands", async () => {
    const { root } = await open(SPREAD);
    await tap(root, "c1");
    const dots = legalDots(root);
    expect(dots).toEqual(expect.arrayContaining(["b1", "f1", "g1"]));
    expect(root.querySelector('[data-mark-square="f1"] [data-legal-dot="move"]')).not.toBeNull();
    expect(root.querySelector('[data-mark-square="f1"] [data-legal-dot="capture"]')).toBeNull();
  });

  it("castles king side by tapping the king, then its own rook", async () => {
    const { test, root } = await open(SPREAD);
    await tapMove(root, "c1", "f1");
    expect(pieceAt(root, "g1")).toBe("wk");
    expect(pieceAt(root, "f1")).toBe("wr");
    expect(pieceAt(root, "c1")).toBeNull();
    expect(savedGame(test)?.moves).toEqual(["O-O"]);
  });

  it("castles queen side with a king that stays put and a rook that crosses", async () => {
    const { test, root } = await open(SPREAD);
    await tapMove(root, "c1", "b1");
    expect(pieceAt(root, "c1")).toBe("wk");
    expect(pieceAt(root, "d1")).toBe("wr");
    expect(pieceAt(root, "b1")).toBeNull();
    expect(savedGame(test)?.moves).toEqual(["O-O-O"]);
  });

  it("castles by tapping the square the king lands on", async () => {
    const { test, root } = await open(SPREAD);
    await tapMove(root, "c1", "g1");
    expect(pieceAt(root, "g1")).toBe("wk");
    expect(pieceAt(root, "f1")).toBe("wr");
    expect(savedGame(test)?.moves).toEqual(["O-O"]);
  });

  it("castles by dragging the king onto its rook", async () => {
    const { test, root } = await open(SPREAD);
    await drag(root, "c1", "f1");
    expect(savedGame(test)?.moves).toEqual(["O-O"]);
    expect(pieceAt(root, "g1")).toBe("wk");
  });

  it("swaps a king and rook that stand side by side instead of reselecting the rook", async () => {
    const { test, root } = await open(SWAP);
    await tap(root, "f1");
    await tap(root, "g1");
    expect(pieceAt(root, "g1")).toBe("wk");
    expect(pieceAt(root, "f1")).toBe("wr");
    expect(savedGame(test)?.moves).toEqual(["O-O"]);
  });

  it("still selects another piece when the tapped rook is not a castling partner", async () => {
    const { root } = await open("4k3/8/8/8/8/8/8/1RK3R1 w B - 0 1");
    await tap(root, "c1");
    await tap(root, "g1");
    expect(root.querySelector('[data-square="g1"]')?.getAttribute("aria-selected")).toBe("true");
    expect(root.querySelector('[data-square="c1"]')?.getAttribute("aria-selected")).toBe("false");
  });
});
