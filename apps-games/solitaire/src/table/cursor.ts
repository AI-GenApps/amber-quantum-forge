import type { GameState } from "@web-games/solitaire-core";
import { parsePile, type Source } from "./input";
import type { Metrics, Rect } from "./layout";

export interface Cursor {
  readonly pile: string;
  readonly index: number;
}

export type Direction = "left" | "right" | "up" | "down";

const byX = (a: [string, Rect], b: [string, Rect]): number => a[1].x - b[1].x;

/** Piles in keyboard order: the top row left to right, then the tableau. */
export const pileOrder = (m: Metrics, state: GameState): { top: string[]; bottom: string[] } => {
  const top: string[] = [];
  const bottom: string[] = [];
  const entries = Object.entries(m.slots).sort(byX);
  for (const [id] of entries) {
    if (id.startsWith("t")) continue;
    if (id.startsWith("f") && state.options.variant === "spider") continue;
    top.push(id);
  }
  for (let i = 0; i < state.tableau.length; i++) bottom.push(`t${i}`);
  return { top, bottom };
};

const nearestByX = (m: Metrics, ids: readonly string[], x: number): string => {
  let best = ids[0] as string;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const id of ids) {
    const dist = Math.abs((m.slots[id] as Rect).x - x);
    if (dist < bestDist) {
      best = id;
      bestDist = dist;
    }
  }
  return best;
};

const lastFaceUp = (state: GameState, n: number): number =>
  Math.max(0, (state.tableau[n] as readonly number[]).length - 1);

export const defaultCursor = (state: GameState): Cursor => {
  const pile = state.options.variant === "klondike" && state.stock.length > 0 ? "stock" : "t0";
  return { pile, index: pile === "t0" ? lastFaceUp(state, 0) : 0 };
};

export const moveCursor = (
  state: GameState,
  m: Metrics,
  cursor: Cursor,
  dir: Direction,
): Cursor => {
  const { top, bottom } = pileOrder(m, state);
  const inBottom = cursor.pile.startsWith("t");
  const row = inBottom ? bottom : top;
  const at = Math.max(0, row.indexOf(cursor.pile));
  const enter = (id: string): Cursor => ({
    pile: id,
    index: id.startsWith("t") ? lastFaceUp(state, parsePile(id).n) : 0,
  });
  if (dir === "left" || dir === "right") {
    const next = row[(at + (dir === "right" ? 1 : row.length - 1)) % row.length] as string;
    return enter(next);
  }
  if (inBottom) {
    const n = parsePile(cursor.pile).n;
    const down = state.down[n] as number;
    const length = (state.tableau[n] as readonly number[]).length;
    if (dir === "up") {
      if (cursor.index > down && cursor.index > 0)
        return { pile: cursor.pile, index: cursor.index - 1 };
      return enter(nearestByX(m, top, (m.slots[cursor.pile] as Rect).x));
    }
    return { pile: cursor.pile, index: Math.min(length - 1, cursor.index + 1) };
  }
  if (dir === "down") return enter(nearestByX(m, bottom, (m.slots[cursor.pile] as Rect).x));
  return cursor;
};

export const cursorSource = (cursor: Cursor): Source => ({
  pile: cursor.pile,
  index: cursor.index,
});
