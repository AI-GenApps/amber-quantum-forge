import type { GomokuView } from "@web-games/two-player-core/games/124-gomoku";
import { useState } from "preact/hooks";

const SIZE = 15;
const inside = (n: number) => Math.min(SIZE - 1, Math.max(0, n));

/** The picked point. It lasts until a stone is placed or a new match starts. */
export function useSelection(view: GomokuView) {
  const [picked, pick] = useState<{ moves: number; cell: number } | null>(null);
  const selected = picked?.moves === view.moves && view.winner === null ? picked.cell : null;
  const select = (cell: number) => pick({ moves: view.moves, cell });
  /** One point along the board; with nothing picked, from the last stone or the centre. */
  const move = (dx: number, dy: number) => {
    const from = selected ?? view.last ?? (SIZE * SIZE - 1) / 2;
    select(inside(Math.floor(from / SIZE) + dy) * SIZE + inside((from % SIZE) + dx));
  };
  return { selected, select, move };
}
