import { describe, expect, it } from "vitest";
import { cardName } from "../src/cards";
import { certifiedDeal } from "../src/certified";
import { newGame } from "../src/deal";
import { applyMove, isStuck, isWon } from "../src/game";
import { drawMove, recycleMove } from "../src/moves";
import { solveDeal, solveState } from "../src/solver";
import {
  hasShortPlan,
  PLAN_PLIES,
  STUCK_BUDGET,
  type StuckGate,
  stockPassDone,
  stuckGate,
  stuckVerdict,
} from "../src/stuck";
import {
  type DealSpec,
  freecellOptions,
  type GameOptions,
  type GameState,
  klondikeOptions,
  type Move,
  spiderOptions,
} from "../src/types";
import { hasProductiveTableMove, stockAction } from "../src/useful";
import { board } from "./helpers/build";

interface Tally {
  positions: number;
  gated: number;
  checked: number;
  stock: number;
  silent: number;
}

/**
 * Plays a winning line and asks, at every position on it, what the prompt would say. A position
 * on a line that wins must never be called hopeless or unclear, and the stock may be suggested
 * only where a stock move exists.
 */
const walkLine = (deal: DealSpec, line: readonly Move[]): Tally => {
  const tally: Tally = { positions: 0, gated: 0, checked: 0, stock: 0, silent: 0 };
  let state = newGame(deal);
  let previous: GameState | null = null;
  const log: Move[] = [];
  const past: GameState[] = [];
  for (const m of line) {
    tally.positions += 1;
    const gate = stuckGate(state, previous, { log, past });
    if (gate === null) {
      tally.silent += 1;
    } else {
      tally.gated += 1;
      expect(gate.dead).toBe(false);
      const solved = solveState(state, { budget: STUCK_BUDGET });
      tally.checked += 1;
      const kind = stuckVerdict(gate, solved);
      expect(kind === "hopeless" || kind === "unclear", `position ${tally.positions}`).toBe(false);
      if (kind === "stock") {
        tally.stock += 1;
        expect(gate.stock).not.toBeNull();
        expect(stockAction(state)).not.toBeNull();
        // Never while a move that makes progress exists.
        expect(hasProductiveTableMove(state, previous), `position ${tally.positions}`).toBe(false);
      }
    }
    previous = state;
    past.push(state);
    log.push(m);
    state = applyMove(state, m) as GameState;
  }
  expect(isWon(state)).toBe(true);
  return tally;
};

const CERTIFIED_CASES: ReadonlyArray<readonly [string, GameOptions, number]> = [
  ["freecell", freecellOptions(), 5],
  ["klondike draw 1", klondikeOptions(1), 5],
  ["klondike draw 3", klondikeOptions(3), 5],
  ["spider 1 suit", spiderOptions(1), 5],
  ["spider 2 suits", spiderOptions(2), 5],
];

describe("replaying winning lines", () => {
  it.each(CERTIFIED_CASES)("%s: never says no moves lead to a win", (_name, options, count) => {
    let positions = 0;
    for (let index = 0; index < count; index++) {
      const certified = certifiedDeal(options, index);
      expect(certified).not.toBeNull();
      if (certified === null) continue;
      positions += walkLine(certified.deal, certified.moves).positions;
    }
    expect(positions).toBeGreaterThan(100);
  });

  it("spider 4 suits: never says no moves lead to a win (solver-found lines)", () => {
    // No spider 4-suit deal is certified, so these seeds are ones the solver wins quickly.
    let positions = 0;
    for (const seed of [12, 16]) {
      const deal = { options: spiderOptions(4), seed };
      const solved = solveDeal(deal, { budget: 30000 });
      expect(solved.status).toBe("winnable");
      positions += walkLine(deal, solved.moves).positions;
    }
    expect(positions).toBeGreaterThan(100);
  });
});

describe("the freecell position where a plan digs out a column", () => {
  // FreeCell seed 1, certified line, before move 18: four cells are full, no single move makes
  // progress, but moving the three cards of column 6 (J spades, 10 hearts, 5 hearts) away
  // empties it.
  const deal = certifiedDeal(freecellOptions(), 0);
  const at = (count: number): { state: GameState; previous: GameState } => {
    let previous = newGame((deal as NonNullable<typeof deal>).deal);
    let state = previous;
    for (const m of (deal as NonNullable<typeof deal>).moves.slice(0, count)) {
      previous = state;
      state = applyMove(state, m) as GameState;
    }
    return { state, previous };
  };

  it("is the position described", () => {
    expect(deal?.deal.seed).toBe(1);
    const { state } = at(18);
    expect(state.cells.every((card) => card >= 0)).toBe(true);
    expect((state.tableau[5] ?? []).map(cardName)).toEqual(["5H", "10H", "JS"]);
  });

  it("has no single productive move but a short plan, so the prompt stays away", () => {
    const { state, previous } = at(18);
    expect(hasProductiveTableMove(state, previous)).toBe(false);
    expect(hasShortPlan(state, previous, 1)).toBe(false);
    expect(hasShortPlan(state, previous, PLAN_PLIES)).toBe(true);
    expect(stuckGate(state, previous)).toBeNull();
  });

  it("is winnable, so no prompt could ever follow", () => {
    expect(solveState(at(18).state, { budget: STUCK_BUDGET }).status).toBe("winnable");
  });
});

describe("the lookahead over shuffle sequences", () => {
  // Four full cells. Column 1 holds 5H 10H JS: JS goes onto QH, 10H onto JS, 5H onto 6S, and the
  // column is empty. No single move makes progress, and two moves are not enough.
  const digOut = () =>
    board(freecellOptions(), {
      tableau: ["5H 10H JS", "QH", "6S", "3C", "3S", "4C", "4S", "7C"],
      cells: ["KH", "KS", "KC", "KD"],
    });

  it("finds a plan that clears a three card column one card at a time", () => {
    const state = digOut();
    expect(hasProductiveTableMove(state)).toBe(false);
    expect(hasShortPlan(state, null, 1)).toBe(false);
    expect(hasShortPlan(state, null, 2)).toBe(false);
    expect(hasShortPlan(state, null, 3)).toBe(true);
    expect(stuckGate(state, null)).toBeNull();
  });

  it("is bounded: a tiny cap gives up and leaves the answer to the solver", () => {
    expect(hasShortPlan(digOut(), null, 3, 2)).toBe(false);
  });

  it("finds no plan in a position that only carries a card back and forth", () => {
    const state = board(klondikeOptions(1, 0), {
      tableau: ["2D 3D 9S 8H", "4D 5D 9C", "KS", "KH", "KC", "KD", "6D 7D 2C"],
      down: [2, 2, 0, 0, 0, 0, 2],
    });
    expect(hasShortPlan(state, null)).toBe(false);
  });
});

describe("what the solver's answer means", () => {
  const stock: Move = { kind: "draw", from: 0, to: 0, count: 0 };
  const table: Move = { kind: "tt", from: 0, to: 1, count: 1 };
  const withStock: StuckGate = { stock, dead: false };
  const noStock: StuckGate = { stock: null, dead: false };
  const won = (first: Move) => ({ status: "winnable" as const, moves: [first], nodes: 1 });
  const unknown = { status: "unknown" as const, moves: [], nodes: 1 };
  const unwinnable = { status: "unwinnable" as const, moves: [], nodes: 1 };

  it("(a) stays quiet when the win starts with a table move, because Hint will show it", () => {
    expect(stuckVerdict(withStock, won(table))).toBeNull();
    expect(stuckVerdict(noStock, won(table))).toBeNull();
  });

  it("(b) offers the stock when the win starts with it, or the budget ran out", () => {
    expect(stuckVerdict(withStock, won(stock))).toBe("stock");
    expect(stuckVerdict(withStock, unknown)).toBe("stock");
  });

  it("(c) says nothing wins whenever the search ran dry, stock or not", () => {
    expect(stuckVerdict(noStock, unwinnable)).toBe("hopeless");
    expect(stuckVerdict(withStock, unwinnable)).toBe("hopeless");
    expect(stuckVerdict({ stock: null, dead: true }, null)).toBe("hopeless");
  });

  it("(d) says nothing is obvious when the budget ran out and there is no stock move", () => {
    expect(stuckVerdict(noStock, unknown)).toBe("unclear");
  });

  it("waits while there is no answer", () => {
    expect(stuckVerdict(withStock, null)).toBeNull();
    expect(stuckVerdict(noStock, null)).toBeNull();
  });
});

describe("the gate on real positions", () => {
  /**
   * Klondike, no redeals, stock and waste empty. The only legal move carries the 8 of hearts
   * between the two nines, which changes nothing: no card turns up, no column empties. The deck
   * is incomplete, so the position cannot be won and the search runs dry.
   */
  const lost = () =>
    board(klondikeOptions(1, 0), {
      tableau: ["2D 3D 9S 8H", "4D 5D 9C", "KS", "KH", "KC", "KD", "6D 7D 2C"],
      down: [2, 2, 0, 0, 0, 0, 2],
    });

  it("lets a lost position through, and the solver proves it lost (c)", () => {
    const state = lost();
    expect(isStuck(state)).toBe(false);
    const gate = stuckGate(state, null);
    expect(gate).toEqual({ stock: null, dead: false });
    const solved = solveState(state, { budget: STUCK_BUDGET });
    expect(solved.status).toBe("unwinnable");
    expect(stuckVerdict(gate as StuckGate, solved)).toBe("hopeless");
  });

  it("reports (d) when the budget is too small to finish the search", () => {
    const gate = stuckGate(lost(), null) as StuckGate;
    const solved = solveState(lost(), { budget: 1 });
    expect(solved.status).toBe("unknown");
    expect(stuckVerdict(gate, solved)).toBe("unclear");
  });

  it("treats a position with no move at all as dead, with no solver needed", () => {
    const state = board(klondikeOptions(1, 0), { tableau: ["KS"], passes: 0 });
    const dead = stuckGate({ ...state, stock: [], waste: [] }, null);
    expect(dead?.dead).toBe(isStuck({ ...state, stock: [], waste: [] }));
  });

  it("stays quiet on a fresh freecell deal", () => {
    expect(stuckGate(newGame({ options: freecellOptions(), seed: 3 }), null)).toBeNull();
  });
});

/** Plays `moves` from a fresh deal and returns the log and the positions before each move. */
const play = (deal: DealSpec, moves: readonly Move[]) => {
  let state = newGame(deal);
  const log: Move[] = [];
  const past: GameState[] = [];
  for (const m of moves) {
    past.push(state);
    log.push(m);
    state = applyMove(state, m) as GameState;
  }
  return { state, log, past };
};

describe("the stock prompt waits for a full pass without progress (Klondike)", () => {
  // Deal 57 has no move at all except the stock, so every pass ends with nothing to do. Draw 1:
  // 24 cards, drawn one at a time.
  const deal: DealSpec = { options: klondikeOptions(1), seed: 57 };
  const draws = (n: number) => Array.from({ length: n }, drawMove);

  it("stays quiet through the pass and speaks once the stock runs out", () => {
    let shown = 0;
    for (let n = 1; n <= 24; n++) {
      const { state, log, past } = play(deal, draws(n));
      const gate = stuckGate(state, past[past.length - 1] ?? null, { log, past });
      if (gate !== null) {
        shown += 1;
        expect(n).toBe(24);
        expect(gate.stock?.kind).toBe("recycle");
      }
    }
    expect(shown).toBe(1);
  });

  it("is not a stock prompt without a history: the plain gate still answers, for callers that have none", () => {
    const { state, past } = play(deal, draws(1));
    expect(stuckGate(state, past[0] ?? null)?.stock?.kind).toBe("draw");
  });

  it("after a recycle, waits for the whole stock to be turned again", () => {
    for (const n of [25, 40, 48]) {
      const moves = [...draws(24), recycleMove(), ...draws(n - 25)];
      const { state, log, past } = play(deal, moves);
      expect(state.stock.length).toBeGreaterThan(0);
      expect(stuckGate(state, past[past.length - 1] ?? null, { log, past })).toBeNull();
    }
    const moves = [...draws(24), recycleMove(), ...draws(24)];
    const { state, log, past } = play(deal, moves);
    expect(state.stock.length).toBe(0);
    expect(stuckGate(state, past[past.length - 1] ?? null, { log, past })?.stock?.kind).toBe(
      "recycle",
    );
  });

  it("draw 3: only after the last cards of the stock have been turned up", () => {
    const three: DealSpec = { options: klondikeOptions(3), seed: 57 };
    const gated: number[] = [];
    for (let n = 1; n <= 8; n++) {
      const { state, log, past } = play(three, draws(n));
      if (stuckGate(state, past[past.length - 1] ?? null, { log, past }) !== null) gated.push(n);
    }
    expect(gated).toEqual([8]);
  });

  it("counts a pass only if the waste was empty when it began, or a recycle came after the last table move", () => {
    const base = newGame(deal);
    const table: Move = { kind: "tt", from: 0, to: 1, count: 1 };
    const stockEmpty = { ...base, stock: [], waste: [1, 2, 3, 4, 5] };
    // Log: a table move, then two draws. The position the draws began from is past[1].
    const log = [table, drawMove(), drawMove()];
    const startedFrom = (waste: number[]) => [base, { ...base, waste }, base];
    // A pass that began with cards already in the waste only looked at the stock's own cards:
    // the waste below them was seen against an older table.
    expect(stockPassDone(stockEmpty, { log, past: startedFrom([9]) })).toBe(false);
    expect(stockPassDone(stockEmpty, { log, past: startedFrom([]) })).toBe(true);
    // A recycle after the last table move turned every card up again.
    const recycled = [table, recycleMove(), drawMove()];
    expect(stockPassDone(stockEmpty, { log: recycled, past: startedFrom([9]) })).toBe(true);
    // Stock not empty, no stock move since the last table move: not a pass.
    expect(stockPassDone({ ...stockEmpty, stock: [7] }, { log, past: startedFrom([]) })).toBe(
      false,
    );
    expect(stockPassDone(stockEmpty, { log: [table], past: [base] })).toBe(false);
  });

  it("does not hold back spider's deal prompt, or the quiet cases the rule never touched", () => {
    const spider: DealSpec = { options: spiderOptions(1), seed: 230 };
    const { state, log, past } = play(spider, [drawMove()]);
    expect(stuckGate(state, past[0] ?? null, { log, past })?.stock?.kind).toBe("draw");
  });

  it("never touches the hopeless outcome: no stock move, so no pass to wait for", () => {
    const lost = board(klondikeOptions(1, 0), {
      tableau: ["2D 3D 9S 8H", "4D 5D 9C", "KS", "KH", "KC", "KD", "6D 7D 2C"],
      down: [2, 2, 0, 0, 0, 0, 2],
    });
    expect(stuckGate(lost, null, { log: [], past: [] })).toEqual({ stock: null, dead: false });
  });
});

describe("how often the stock prompt shows along winning lines", () => {
  // The review found it on about one position in five (10 to 14 times a game). A line that wins
  // never has a reason to stop and be told to draw, so the bar is low: on average at most half a
  // time per game, and no game more than twice. (It is 0 for the ten certified deals below.)
  const MAX_AVERAGE = 0.5;
  const MAX_ANY_GAME = 2;
  it.each([
    ["klondike draw 1", klondikeOptions(1)],
    ["klondike draw 3", klondikeOptions(3)],
  ] as const)("%s", (_name, options) => {
    let games = 0;
    let total = 0;
    for (let index = 0; index < 5; index++) {
      const certified = certifiedDeal(options, index);
      expect(certified).not.toBeNull();
      if (certified === null) continue;
      const tally = walkLine(certified.deal, certified.moves);
      games += 1;
      total += tally.stock;
      expect(tally.stock).toBeLessThanOrEqual(MAX_ANY_GAME);
    }
    expect(games).toBe(5);
    expect(total / games).toBeLessThanOrEqual(MAX_AVERAGE);
  });

  it("is quiet where a move makes progress, so a stock prompt can never cover one", () => {
    const certified = certifiedDeal(klondikeOptions(3), 0);
    expect(certified).not.toBeNull();
    if (certified === null) return;
    let state = newGame(certified.deal);
    let previous: GameState | null = null;
    const log: Move[] = [];
    const past: GameState[] = [];
    for (const m of certified.moves) {
      if (hasProductiveTableMove(state, previous)) {
        expect(stuckGate(state, previous, { log, past })).toBeNull();
      }
      previous = state;
      past.push(state);
      log.push(m);
      state = applyMove(state, m) as GameState;
    }
    expect(isWon(state)).toBe(true);
  });
});
