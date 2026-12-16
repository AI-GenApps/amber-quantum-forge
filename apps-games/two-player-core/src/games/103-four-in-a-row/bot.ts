import type { Bot, LevelTable } from "../../bot/types";
import type { GridView } from "../../kits/grid";
import { otherSeat } from "../../match/seats";
import { numericCells } from "./evaluate";
import { type FourAction, type FourState, openColumns, winsByDropping } from "./rules";
import { searchFour } from "./search";

export type FourView = GridView<FourState>;

export interface FourLevel {
  /** Search depth in plies. */
  readonly depth: number;
  /** Positions searched per decision, so a move never takes more than a few milliseconds. */
  readonly maxNodes: number;
  /** Probability of playing a random open column instead of the best one. */
  readonly blunder: number;
}

export const FOUR_LEVELS: LevelTable<FourLevel> = {
  1: { depth: 2, maxNodes: 2_000, blunder: 0 },
  2: { depth: 4, maxNodes: 12_000, blunder: 0.1 },
  3: { depth: 7, maxNodes: 30_000, blunder: 0 },
};

export const EASY_BLOCK_CHANCE = 0.6;
export const EASY_RANDOM_CHANCE = 0.3;

const search = (view: FourView, level: 1 | 2 | 3): readonly number[] => {
  const setting = FOUR_LEVELS[level];
  const { scores } = searchFour(numericCells(view), view.you === "p1" ? 1 : 2, setting);
  const best = Math.max(...scores.map((entry) => entry.score));
  return scores.filter((entry) => entry.score === best).map((entry) => entry.column);
};

/**
 * Bot class H: alpha-beta search with centre-first ordering, deepening up to the level's depth
 * inside its node budget; equal best columns are broken with the bot's own seeded rng.
 * Easy also takes a win at once, blocks a loss six times in ten and plays a random column three
 * times in ten. The bot submits `{ column }` exactly like a touch release.
 */
export const fourInARowBot: Bot<FourView, FourAction> = {
  pick(view, rng, level) {
    const open = openColumns(view);
    if (open.length === 0) throw new Error("four in a row bot: no open column to play");
    if (level === 1) {
      const win = open.find((column) => winsByDropping(view, view.you, column));
      if (win !== undefined) return { column: win };
      const block = open.find((column) => winsByDropping(view, otherSeat(view.you), column));
      if (block !== undefined) {
        return { column: rng.chance(EASY_BLOCK_CHANCE) ? block : rng.pick(open) };
      }
      if (rng.chance(EASY_RANDOM_CHANCE)) return { column: rng.pick(open) };
    } else if (rng.chance(FOUR_LEVELS[level].blunder)) {
      return { column: rng.pick(open) };
    }
    return { column: rng.pick(search(view, level)) };
  },
};
