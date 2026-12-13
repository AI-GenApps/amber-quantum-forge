import { buildsSameSuit, rankOf, sameSuitRunLength, suitOf } from "./cards";
import { drawMove, move } from "./moves";
import { type GameState, type Move, SPIDER_RUNS, type SpiderOptions } from "./types";

const RUN_POINTS = 100;
const MOVE_POINTS = -1;

const opts = (state: GameState): SpiderOptions => state.options as SpiderOptions;

export const canDealRow = (state: GameState): boolean =>
  state.stock.length > 0 &&
  (opts(state).dealOnEmpty || state.tableau.every((pile) => pile.length > 0));

interface Working {
  tableau: number[][];
  down: number[];
  foundation: number[];
  completed: number;
}

const isCompleteRun = (pile: readonly number[], down: number): boolean => {
  const length = pile.length;
  if (length - down < 13) return false;
  const base = length - 13;
  return rankOf(pile[base] as number) === 13 && buildsSameSuit(pile, base);
};

const settlePile = (work: Working, index: number): void => {
  const pile = work.tableau[index] as number[];
  if (isCompleteRun(pile, work.down[index] as number)) {
    work.foundation.push(suitOf(pile[pile.length - 1] as number));
    work.tableau[index] = pile.slice(0, pile.length - 13);
    work.completed++;
  }
  const rest = work.tableau[index] as number[];
  if (rest.length > 0 && (work.down[index] as number) === rest.length) {
    work.down[index] = rest.length - 1;
  }
};

const working = (state: GameState): Working => ({
  tableau: state.tableau.slice() as number[][],
  down: state.down.slice(),
  foundation: state.foundation.slice(),
  completed: 0,
});

const settle = (state: GameState, work: Working, stock: readonly number[]): GameState => ({
  ...state,
  tableau: work.tableau,
  down: work.down,
  foundation: work.foundation,
  stock,
  moves: state.moves + 1,
  score: Math.max(0, state.score + MOVE_POINTS + work.completed * RUN_POINTS),
});

const dealRow = (state: GameState): GameState | null => {
  if (!canDealRow(state)) return null;
  const work = working(state);
  const stock = state.stock;
  for (let i = 0; i < work.tableau.length; i++) {
    work.tableau[i] = [...(work.tableau[i] as number[]), stock[stock.length - 1 - i] as number];
  }
  for (let i = 0; i < work.tableau.length; i++) settlePile(work, i);
  return settle(state, work, stock.slice(0, stock.length - work.tableau.length));
};

const moveRun = (state: GameState, from: number, to: number, count: number): GameState | null => {
  const source = state.tableau[from];
  const dest = state.tableau[to];
  if (source === undefined || dest === undefined || from === to) return null;
  if (!Number.isInteger(count) || count < 1) return null;
  const down = state.down[from] as number;
  if (count > source.length - down) return null;
  const start = source.length - count;
  if (!buildsSameSuit(source, start)) return null;
  const head = source[start] as number;
  const top = dest[dest.length - 1];
  if (top !== undefined && rankOf(top) !== rankOf(head) + 1) return null;
  const work = working(state);
  work.tableau[from] = source.slice(0, start);
  work.tableau[to] = [...dest, ...source.slice(start)];
  settlePile(work, from);
  settlePile(work, to);
  return settle(state, work, state.stock);
};

export const spiderApply = (state: GameState, m: Move): GameState | null => {
  if (m.kind === "draw") return dealRow(state);
  return m.kind === "tt" ? moveRun(state, m.from, m.to, m.count) : null;
};

export const spiderMoves = (state: GameState, prune: boolean): Move[] => {
  const out: Move[] = [];
  const tableau = state.tableau;
  const firstEmpty = tableau.findIndex((pile) => pile.length === 0);
  for (let i = 0; i < tableau.length; i++) {
    const source = tableau[i] as readonly number[];
    const run = sameSuitRunLength(source, state.down[i] as number);
    for (let count = 1; count <= run; count++) {
      const head = source[source.length - count] as number;
      for (let j = 0; j < tableau.length; j++) {
        const dest = tableau[j] as readonly number[];
        if (j === i) continue;
        const top = dest[dest.length - 1];
        if (top === undefined) {
          if (prune && (j !== firstEmpty || count === source.length)) continue;
        } else if (rankOf(top) !== rankOf(head) + 1) continue;
        out.push(move("tt", i, j, count));
      }
    }
  }
  if (canDealRow(state)) out.push(drawMove());
  return out;
};

export const spiderWon = (state: GameState): boolean => state.foundation.length === SPIDER_RUNS;
