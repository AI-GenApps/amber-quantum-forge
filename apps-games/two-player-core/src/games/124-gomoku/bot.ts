import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { markOf } from "./rules";
import { Position, search } from "./search";
import type { GomokuAction, GomokuView } from "./types";

const EASY_BLOCK = 0.6;
const EASY_CHOICES = 8;
const MEDIUM_NOISE = 0.2;

function choose(position: Position, mark: number, rng: Rng, level: BotLevel): number {
  const all = position.candidates();
  const win = all.find((cell) => position.wins(cell, mark));
  if (win !== undefined) return win;
  const blocks = all.filter((cell) => position.wins(cell, 3 - mark));
  if (blocks.length && (level > 1 || rng.chance(EASY_BLOCK))) return rng.pick(blocks);
  if (level === 1) return rng.pick(position.best(mark, EASY_CHOICES));
  if (level === 3) return search(position, mark, rng);
  const noisy = all.map(
    (cell) => [cell, position.value(cell, mark) * (1 - MEDIUM_NOISE * rng.next())] as const,
  );
  return noisy.reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

export const gomokuBot: Bot<GomokuView, GomokuAction> = {
  pick(view, rng, level) {
    if (view.winner !== null) throw new Error("gomoku bot: the game is over");
    return { cell: choose(new Position(view.cells), markOf(view.you), rng, level) };
  },
};
