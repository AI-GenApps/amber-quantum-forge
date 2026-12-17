import { describe, expect, it } from "vitest";
import { GRID_WIN_SCORE } from "../../kits/grid";
import { checkersBot, terminalValue } from "./bot";
import { evaluateCheckers, sideValue } from "./evaluate";
import { squareAt } from "./geometry";
import { fresh, makeRng, position, randomPosition } from "./helpers.testkit";
import { core } from "./index";
import { QUIET_LIMIT } from "./rules";

const LEVELS = [1, 2, 3] as const;
const EMPTY = [
  "........",
  "........",
  "........",
  "........",
  "........",
  "........",
  "........",
  "........",
];
const put = (
  pieces: readonly (readonly [number, number, string])[],
  turn: "p1" | "p2" = "p1",
  extra: Parameters<typeof position>[2] = {},
) => {
  const rows = EMPTY.map((row) => [...row]);
  for (const [r, c, ch] of pieces) (rows[r] as string[])[c] = ch;
  return position(
    rows.map((row) => row.join("")),
    turn,
    extra,
  );
};
const sq = squareAt;
const viewOf = (state: ReturnType<typeof fresh>) => core.view(state, state.turn);

describe("45 checkers: bot legality", () => {
  it.each(LEVELS)("level %s only plays hops a player could, mid-game and mid-chain", (level) => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const state = randomPosition(seed, 4 + (seed % 6) * 7);
      if (core.outcome(state) !== null) continue;
      const action = checkersBot.pick(viewOf(state), makeRng(seed), level);
      expect(core.isLegal(state, state.turn, action)).toBe(true);
    }
  });

  it.each(
    LEVELS,
  )("level %s always takes a capture when one is available (forced capture)", (level) => {
    const state = put([
      [5, 2, "r"],
      [6, 5, "r"],
      [4, 3, "b"],
      [1, 0, "b"],
    ]);
    for (let seed = 1; seed <= 15; seed += 1) {
      expect(checkersBot.pick(viewOf(state), makeRng(seed), level)).toEqual({
        from: sq(5, 2),
        to: sq(3, 4),
      });
    }
  });

  it.each(LEVELS)("level %s finishes a jump chain with the same piece", (level) => {
    const start = put([
      [5, 2, "r"],
      [4, 3, "b"],
      [2, 3, "b"],
      [6, 5, "r"],
    ]);
    const first = checkersBot.pick(viewOf(start), makeRng(4), level);
    const mid = core.apply(start, "p1", first, { rng: undefined as never });
    expect(mid.turn).toBe("p1");
    const second = checkersBot.pick(viewOf(mid), makeRng(4), level);
    expect(second.from).toBe(mid.chain);
    expect(core.isLegal(mid, "p1", second)).toBe(true);
  });

  it("throws a clear message when its seat has no move", () => {
    const blocked = put(
      [
        [0, 7, "b"],
        [1, 6, "r"],
        [2, 5, "r"],
      ],
      "p2",
    );
    expect(() => checkersBot.pick(viewOf(blocked), makeRng(1), 3)).toThrow(/no legal action/);
  });
});

describe("45 checkers: bot strength", () => {
  it("hard picks the capture route that wins more material (a double jump)", () => {
    // red man at (5,2) can jump (4,3) and go on over (2,3); the man at (6,5) can only take one piece
    const state = put([
      [5, 2, "r"],
      [4, 3, "b"],
      [2, 3, "b"],
      [6, 5, "r"],
      [5, 6, "b"],
      [0, 1, "b"],
    ]);
    for (let seed = 1; seed <= 6; seed += 1) {
      expect(checkersBot.pick(viewOf(state), makeRng(seed), 3)).toEqual({
        from: sq(5, 2),
        to: sq(3, 4),
      });
    }
  });

  it("hard does not walk a man into a capture it can avoid", () => {
    // stepping (5,2)->(4,3) next to the blue man at (3,4) hangs the man; the safe step is the other one
    const state = put([
      [5, 2, "r"],
      [3, 4, "b"],
      [7, 0, "r"],
      [0, 1, "b"],
    ]);
    for (let seed = 1; seed <= 6; seed += 1) {
      const pick = checkersBot.pick(viewOf(state), makeRng(seed), 3);
      expect(pick.to === sq(4, 3) && pick.from === sq(5, 2)).toBe(false);
    }
  });

  it("medium and hard win at once when they can (rival's last piece)", () => {
    const state = put([
      [5, 2, "r"],
      [4, 3, "b"],
    ]);
    for (const level of [2, 3] as const) {
      let hits = 0;
      for (let seed = 1; seed <= 20; seed += 1) {
        if (checkersBot.pick(viewOf(state), makeRng(seed), level).to === sq(3, 4)) hits += 1;
      }
      expect(hits).toBe(20);
    }
  });

  it("is deterministic for the same seed", () => {
    const view = viewOf(randomPosition(4, 14));
    for (const level of LEVELS) {
      expect(checkersBot.pick(view, makeRng(8), level)).toEqual(
        checkersBot.pick(view, makeRng(8), level),
      );
    }
  });

  it("does not change the state it reads", () => {
    const state = randomPosition(6, 20);
    const copy = JSON.stringify(state);
    checkersBot.pick(viewOf(state), makeRng(2), 3);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("45 checkers: terminal values", () => {
  it("scores a win for the winner, a loss for the other seat, and a draw as zero", () => {
    const won = { ...core.view(fresh(), "p1"), winner: "p1" as const, plies: 10 };
    expect(terminalValue(won, "p1")).toBe(GRID_WIN_SCORE - 10);
    expect(terminalValue(won, "p2")).toBe(-(GRID_WIN_SCORE - 10));
    expect(terminalValue({ ...won, winner: "draw" }, "p1")).toBe(0);
    expect(terminalValue({ ...won, winner: null, quiet: QUIET_LIMIT }, "p1")).toBe(0);
  });

  it("prefers a quicker win and treats a seat with no turn as lost", () => {
    const fast = { ...core.view(fresh(), "p1"), winner: "p1" as const, plies: 4 };
    const slow = { ...fast, plies: 20 };
    expect(terminalValue(fast, "p1")).toBeGreaterThan(terminalValue(slow, "p1") as number);
    const blocked = put(
      [
        [0, 7, "b"],
        [1, 6, "r"],
        [2, 5, "r"],
      ],
      "p2",
    );
    expect(terminalValue(core.view(blocked, "p2"), "p2")).toBeLessThan(0);
    expect(terminalValue(core.view(blocked, "p2"), "p1")).toBeGreaterThan(0);
    expect(terminalValue(core.view(fresh(), "p1"), "p1")).toBeNull();
  });
});

describe("45 checkers: evaluation", () => {
  it("is zero-sum and level at the start", () => {
    const state = fresh();
    expect(evaluateCheckers(state, "p1")).toBeCloseTo(0);
    const mid = randomPosition(3, 16);
    expect(evaluateCheckers(mid, "p1")).toBeCloseTo(-evaluateCheckers(mid, "p2"));
  });

  it("values a king above a man, and a man further up the board above one at home", () => {
    const man = put([
      [5, 2, "r"],
      [0, 1, "b"],
    ]);
    const king = put([
      [5, 2, "R"],
      [0, 1, "b"],
    ]);
    expect(evaluateCheckers(king, "p1")).toBeGreaterThan(evaluateCheckers(man, "p1") + 40);
    const home = put([
      [7, 2, "r"],
      [0, 1, "b"],
    ]);
    const advanced = put([
      [4, 3, "r"],
      [0, 1, "b"],
    ]);
    expect(sideValue(advanced, "p1")).toBeGreaterThan(sideValue(home, "p1"));
  });

  it("penalises a piece the rival can jump", () => {
    const safe = put([
      [5, 2, "r"],
      [2, 5, "b"],
    ]);
    const hanging = put([
      [5, 2, "r"],
      [4, 3, "b"],
    ]);
    expect(sideValue(hanging, "p1")).toBeLessThan(sideValue(safe, "p1") - 5);
  });

  it("keeps a back-row guard while few kings are on the board", () => {
    const guard = put([
      [7, 2, "r"],
      [0, 1, "b"],
    ]);
    const kingsAround = put([
      [7, 2, "r"],
      [0, 1, "b"],
      [3, 0, "R"],
      [3, 2, "R"],
      [3, 4, "R"],
    ]);
    expect(sideValue(guard, "p1")).toBeGreaterThan(100);
    expect(sideValue(kingsAround, "p1")).toBeGreaterThan(sideValue(guard, "p1"));
  });
});
