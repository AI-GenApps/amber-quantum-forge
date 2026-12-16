import type { Point, Seat, Size } from "@web-games/two-player-core";
import { PITS } from "@web-games/two-player-core/games/58-mancala";

/** Columns across the tray: the rival's store, six pits, the seat's own store. */
export const COLUMNS = PITS + 2;
const PAD = 8;
const SIDE = 12;
const STATUS = 26;
const EDGE = 16;
const GAP = 8;

/** Where the tray sits inside one seat region, all in pixels of the seat's own upright frame. */
export interface MancalaLayout {
  readonly width: number;
  readonly height: number;
  /** Width of one column (a pit or a store). */
  readonly pitch: number;
  readonly rowH: number;
  readonly pitR: number;
  readonly left: number;
  readonly top: number;
  readonly trayW: number;
  readonly trayH: number;
  readonly statusTop: number;
}

export const mancalaLayout = ({ width, height }: Size): MancalaLayout => {
  const pitch = Math.max(20, Math.floor((width - SIDE * 2 - PAD * 2) / COLUMNS));
  const rowH = Math.max(
    pitch,
    Math.min(Math.floor(pitch * 1.7), Math.floor((height - STATUS - EDGE - GAP - PAD * 2) / 2)),
  );
  const trayW = pitch * COLUMNS + PAD * 2;
  const trayH = rowH * 2 + PAD * 2;
  const content = STATUS + GAP + trayH;
  const statusTop = Math.max(0, (height - EDGE - content) / 2);
  return {
    width,
    height,
    pitch,
    rowH,
    pitR: Math.floor(pitch * 0.45),
    left: (width - trayW) / 2,
    top: statusTop + STATUS + GAP,
    trayW,
    trayH,
    statusTop,
  };
};

/** The column a pit sits in as the viewing seat sees it: its own pits run 0..5, the rival's run backwards. */
export const pitColumn = (owner: "own" | "rival", pit: number): number =>
  owner === "own" ? pit : PITS - 1 - pit;

/** Centre of a pit in the seat frame. `own` pits are in the row nearest the seat. */
export const pitCentre = (layout: MancalaLayout, owner: "own" | "rival", pit: number): Point => ({
  x: layout.left + PAD + (1 + pitColumn(owner, pit) + 0.5) * layout.pitch,
  y: layout.top + PAD + (owner === "own" ? 1.5 : 0.5) * layout.rowH,
});

/** Centre of a store: the rival's is on the left end, the seat's own on the right. */
export const storeCentre = (layout: MancalaLayout, owner: "own" | "rival"): Point => ({
  x: layout.left + PAD + (owner === "own" ? COLUMNS - 0.5 : 0.5) * layout.pitch,
  y: layout.top + PAD + layout.rowH,
});

/**
 * Where ring position `ring` of `mover`'s sowing (0..5 own pits, 6 own store, 7..12 rival pits) lies
 * in the frame of `viewer`.
 */
export const ringCentre = (
  layout: MancalaLayout,
  viewer: Seat,
  mover: Seat,
  ring: number,
): Point => {
  const mine = viewer === mover;
  if (ring < PITS) return pitCentre(layout, mine ? "own" : "rival", ring);
  if (ring === PITS) return storeCentre(layout, mine ? "own" : "rival");
  return pitCentre(layout, mine ? "rival" : "own", ring - PITS - 1);
};
