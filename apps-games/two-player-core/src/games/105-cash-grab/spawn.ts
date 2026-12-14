import type { Rng } from "@web-games/kit";
import {
  BAND,
  COIN_SHARE,
  FIRST_SPAWN,
  HALF,
  MAX_LOOT,
  SIDE_MARGIN,
  SPAWN_GAP,
  SPAWN_JITTER,
  SPAWN_STEPS,
  SPAWN_TRIES,
  WIDTH,
} from "./constants";
import type { CashEvent, CashState, Loot, LootKind } from "./types";

/** Steps until the next piece: 0.9 s give or take 0.25 s. */
export const spawnGap = (rng: Rng): number => SPAWN_STEPS + rng.range(-SPAWN_JITTER, SPAWN_JITTER);

export const firstSpawn = (rng: Rng): number => FIRST_SPAWN + rng.range(0, SPAWN_JITTER);

const crowded = (loot: readonly Loot[], x: number, y: number): boolean =>
  loot.some((l) => Math.hypot(l.x - x, l.y - y) < SPAWN_GAP);

/**
 * Puts a new piece in the middle band if the table has room and a free spot turns up. The schedule
 * moves on either way, so a full table only skips a piece.
 */
export const spawnLoot = (
  state: CashState,
  rng: Rng,
): { loot: readonly Loot[]; nextId: number; nextSpawn: number; events: CashEvent[] } => {
  const nextSpawn = state.tick + spawnGap(rng);
  const kind: LootKind = rng.chance(COIN_SHARE) ? "coin" : "note";
  const keep = { loot: state.loot, nextId: state.nextId, nextSpawn, events: [] as CashEvent[] };
  if (state.loot.length >= MAX_LOOT) return keep;
  for (let i = 0; i < SPAWN_TRIES; i += 1) {
    const x = rng.float(SIDE_MARGIN, WIDTH - SIDE_MARGIN);
    const y = rng.float(HALF - BAND, HALF + BAND);
    if (crowded(state.loot, x, y)) continue;
    const piece: Loot = {
      id: state.nextId,
      kind,
      x,
      y,
      holder: null,
      lifted: false,
      dropped: false,
      droppedAt: null,
    };
    return {
      loot: [...state.loot, piece],
      nextId: state.nextId + 1,
      nextSpawn,
      events: [{ type: "spawn", id: piece.id }],
    };
  }
  return keep;
};
