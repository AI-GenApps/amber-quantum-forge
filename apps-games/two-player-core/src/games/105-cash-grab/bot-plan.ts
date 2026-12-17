import type { Rng } from "@web-games/kit";
import type { BotLevel, LevelTable } from "../../bot/types";
import { COIN_VALUE, HALF, HEIGHT, NOTE_VALUE, STEPS_PER_SECOND, WIDTH } from "./constants";
import type { CashView, LootView } from "./types";

/** How one level of the scripted bot behaves. */
export interface CashLevel {
  /** Steps it waits after each bank (and before its first move) before it picks the next piece. */
  readonly retarget: number;
  /** Finger speed in points per second; the rules cap a held piece at 700. */
  readonly speed: number;
  /** Chance, rolled once per pick, that banknotes are on the menu at all. */
  readonly noteChance: number;
  /** Whether it takes pieces the rival (or anyone) dropped. */
  readonly steals: boolean;
  /** Extra weight on a piece dropped in its half within the last `FRESH_STEPS`. */
  readonly freshBonus: number;
  /** Picks by value over distance (true) or just the nearest piece (false). */
  readonly byValue: boolean;
}

export const CASH_LEVELS: LevelTable<CashLevel> = {
  1: { retarget: 54, speed: 160, noteChance: 0.3, steals: false, freshBonus: 1, byValue: false },
  2: { retarget: 30, speed: 240, noteChance: 1, steals: true, freshBonus: 1, byValue: true },
  3: { retarget: 18, speed: 320, noteChance: 1, steals: true, freshBonus: 1.6, byValue: true },
};

/** A dropped piece counts as "just dropped" for this long (1.5 s). */
export const FRESH_STEPS = 90;
/** The point a carried piece is steered to: the middle of the bot's own safe mouth. */
export const GOAL = { x: WIDTH / 2, y: HEIGHT - 30 };
/** The two fingers of a note sit this far either side of its centre. */
export const NOTE_SPREAD = 10;
/** Steps of random extra wait before the first pick of a round. */
export const START_JITTER = 12;

const lootValue = (l: LootView): number => (l.kind === "coin" ? COIN_VALUE : NOTE_VALUE);

const distanceToSafe = (l: LootView): number => Math.hypot(l.x - GOAL.x, l.y - GOAL.y);

/** The piece the bot goes for next, or null. It reads only its own view: free pieces in its half. */
export const choosePiece = (
  view: CashView,
  level: BotLevel,
  allowNotes: boolean,
  setting: CashLevel = CASH_LEVELS[level],
): LootView | null => {
  let best: LootView | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const l of view.loot) {
    if (l.holder !== null || l.y <= HALF) continue;
    if (l.kind === "note" && !allowNotes) continue;
    if (l.dropped && !setting.steals) continue;
    const dist = distanceToSafe(l);
    let score = setting.byValue ? lootValue(l) / (dist + 40) : -dist;
    const fresh = l.droppedAt !== null && view.tick - l.droppedAt <= FRESH_STEPS;
    if (fresh && setting.byValue) score *= setting.freshBonus;
    if (score > bestScore) {
      best = l;
      bestScore = score;
    }
  }
  return best;
};

export const rollNotes = (setting: CashLevel, rng: Rng): boolean => rng.chance(setting.noteChance);

/** Steps for a finger moving at `speed` points a second to cover one step of one pointer's turn. */
export const stepLength = (speed: number, pointers: number): number =>
  (speed / STEPS_PER_SECOND) * pointers;
