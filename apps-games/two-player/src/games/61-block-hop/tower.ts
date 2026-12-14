import type { LandKind, PadView } from "@web-games/two-player-core/games/61-block-hop";

/** Logical drawing space of one seat (the view scales it to the region). */
export const STAGE = { width: 440, height: 380 } as const;
export const BLOCK_H = 24;
/** Top edge of the tower top, in stage units; the camera keeps it here. */
export const TOP_Y = 236;
/** How far above the tower top the sliding block hovers. */
export const HOVER_GAP = 44;
export const START_WIDTH = 120;
/** The hop beat and the stun, in steps (the same numbers as the rules). */
export const HOP_TICKS = 30;
export const STUN_TICKS = 36;
export const ROUND_TICKS = 1800;
/** Blocks remembered and drawn under the top one. */
const KEEP = 6;
const FALL_TICKS = 6;
const SHIFT_TICKS = 8;

export interface Placed {
  /** Centre, in pt from the middle of the slide range. */
  readonly x: number;
  readonly w: number;
}

export interface TowerTrack {
  readonly tick: number;
  readonly lastAt: number | null;
  /** The tower, top block first. The terracotta base under it is not listed. */
  readonly blocks: readonly Placed[];
  /** Where the hero stood before its last hop. */
  readonly fromX: number;
  readonly kind: LandKind | null;
  /** The overhang that fell off a trimmed block, or the block that missed. */
  readonly chip: Placed | null;
  /** The tower that collapsed on a miss. */
  readonly fallen: readonly Placed[];
}

export const freshTrack = (): TowerTrack => ({
  tick: 0,
  lastAt: null,
  blocks: [],
  fromX: 0,
  kind: null,
  chip: null,
  fallen: [],
});

const topOf = (blocks: readonly Placed[]): Placed => blocks[0] ?? { x: 0, w: START_WIDTH };

/** The piece of the dropped block that hangs over the tower top, on the side it overshot. */
const overhang = (dropX: number, top: Placed): Placed => {
  const over = dropX - top.x;
  const side = Math.sign(over) || 1;
  return { x: top.x + side * (top.w / 2 + Math.abs(over) / 2), w: Math.abs(over) };
};

/**
 * Follows a seat's pad from view to view. The core only keeps the top of the tower, so the view
 * remembers the blocks under it. Calling it twice with the same pad and tick changes nothing.
 */
export const trackTower = (prev: TowerTrack, pad: PadView, tick: number): TowerTrack => {
  if (tick < prev.tick) return { ...freshTrack(), tick };
  const last = pad.last;
  if (last === null || last.at === prev.lastAt)
    return prev.tick === tick ? prev : { ...prev, tick };
  const before = topOf(prev.blocks);
  const base = { tick, lastAt: last.at, fromX: before.x, kind: last.kind };
  if (last.kind === "miss") {
    return { ...prev, ...base, blocks: [], chip: { x: pad.x, w: before.w }, fallen: prev.blocks };
  }
  const blocks = [{ x: pad.topX, w: pad.w }, ...prev.blocks].slice(0, KEEP);
  const chip = last.kind === "trim" ? overhang(pad.x, before) : null;
  return { ...prev, ...base, blocks, chip, fallen: [] };
};

/** Steps since the last drop landed, or null when none has. */
export const sinceDrop = (pad: PadView, tick: number): number | null =>
  pad.last === null ? null : tick - pad.last.at;

const ease = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 2;

export interface HeroPose {
  readonly x: number;
  /** Feet height above the tower top, in stage units. */
  readonly lift: number;
  readonly dizzy: boolean;
}

/** The hero stands on the top block, hops from the old top to the new one after a landing, and reels after a miss. */
export const heroPose = (
  track: TowerTrack,
  pad: PadView,
  tick: number,
  reduced = false,
): HeroPose => {
  const since = sinceDrop(pad, tick);
  const top = topOf(track.blocks);
  if (since === null || track.kind === null) return { x: top.x, lift: 0, dizzy: false };
  if (track.kind === "miss") return { x: 0, lift: 0, dizzy: since < STUN_TICKS };
  if (since >= HOP_TICKS || reduced) return { x: top.x, lift: 0, dizzy: false };
  const t = since / HOP_TICKS;
  const arc = 44 * Math.sin(Math.PI * t);
  // The old top sits one block below the new one: the hero starts down there and climbs.
  const x = track.fromX + (top.x - track.fromX) * ease(t);
  return { x, lift: arc - BLOCK_H * (1 - t), dizzy: false };
};

/** How far the camera still has to settle after a landing, and how far the new block still falls. */
export const landPose = (
  pad: PadView,
  tick: number,
  kind: LandKind | null,
  reduced = false,
): { readonly shift: number; readonly fall: number } => {
  const since = sinceDrop(pad, tick);
  if (since === null || kind === null || kind === "miss" || reduced) return { shift: 0, fall: 0 };
  return {
    shift: BLOCK_H * (1 - ease(since / SHIFT_TICKS)),
    fall: HOVER_GAP * (1 - Math.min(1, since / FALL_TICKS)) ** 2,
  };
};

export const secondsLeft = (left: number): number => Math.ceil(left / 60);
