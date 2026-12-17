import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import {
  bumpRisk,
  CHASE_BOT_THINK_TICKS,
  type ChaseState,
  createChaseBot,
  finishChance,
  isStrongMove,
  scoreAction,
} from "./index";
import {
  act,
  BACK,
  core,
  drawing,
  fresh,
  holding,
  LAUNCH,
  makeRng,
  pawnsOf,
  SWAP,
  step,
} from "./test-helpers";

const EMPTY = pawnsOf([0, 0, 0], [0, 0, 0]);

/** Plays both seats with bots through plain actions; every bot action must be legal. */
const selfPlay = (seed: number, p1: BotLevel, p2: BotLevel): ChaseState => {
  const bots = { p1: createChaseBot(), p2: createChaseBot() };
  const levels = { p1, p2 };
  const rng = makeRng(seed * 7 + 1);
  let state = fresh(seed);
  for (let i = 0; i < 3000 && state.winner === null; i += 1) {
    const seat = state.turn;
    const action = bots[seat].pick(core.view(state, seat), rng, levels[seat]);
    expect(action).not.toBeNull();
    expect(core.isLegal(state, seat, action as never)).toBe(true);
    state = act(state, seat, action as never, i);
  }
  return state;
};

describe("1 card chase: bot legality", () => {
  it("only plays legal actions at every level against every level", () => {
    for (const a of BOT_LEVELS) {
      for (const b of BOT_LEVELS) {
        for (let seed = 1; seed <= 6; seed += 1) {
          expect(selfPlay(seed, a, b).winner).not.toBeNull();
        }
      }
    }
  });

  it("draws on its turn, waits when it is not its turn, and stops when the race is over", () => {
    const bot = createChaseBot();
    const rng = makeRng(1);
    const state = fresh();
    expect(bot.pick(core.view(state, "p1"), rng, 2)).toEqual({ type: "draw" });
    expect(bot.pick(core.view(state, "p2"), rng, 2)).toBeNull();
    expect(bot.pick(core.view({ ...state, winner: "p1" }, "p1"), rng, 2)).toBeNull();
  });

  it("returns null when it is told to move with nothing to play", () => {
    const bot = createChaseBot();
    const stuck = { ...holding(step(5), EMPTY), shown: null };
    expect(bot.pick(core.view(stuck, "p1"), makeRng(1), 3)).toBeNull();
    const none = holding(step(5), EMPTY);
    expect(bot.pick(core.view(none, "p1"), makeRng(1), 3)).toBeNull();
  });

  it("waits longer between actions at lower levels", () => {
    expect(CHASE_BOT_THINK_TICKS[1]).toBeGreaterThan(CHASE_BOT_THINK_TICKS[2]);
    expect(CHASE_BOT_THINK_TICKS[2]).toBeGreaterThan(CHASE_BOT_THINK_TICKS[3]);
  });

  it("sees only the public view: the deck order is not in it", () => {
    const state = drawing([step(5), step(3)], pawnsOf([10, 0, 0], EMPTY.p2));
    expect(JSON.stringify(core.view(state, "p2"))).not.toContain("s3");
  });
});

describe("1 card chase: bot choices", () => {
  it("medium and hard take the castle over a plain move", () => {
    const state = holding(step(5), pawnsOf([40, 10, 0], EMPTY.p2));
    const view = core.view(state, "p1");
    for (const level of [2, 3] as const) {
      let castle = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        const action = createChaseBot().pick(view, makeRng(seed), level);
        if (action && "pawn" in action && action.pawn === 0) castle += 1;
      }
      expect(castle).toBeGreaterThan(level === 2 ? 30 : 38);
    }
  });

  it("hard never plays at random: the same pick every time for a clear best move", () => {
    const state = holding(step(5), pawnsOf([16, 5, 0], [1, 0, 0]));
    const picks = new Set<string>();
    for (let seed = 1; seed <= 30; seed += 1) {
      picks.add(JSON.stringify(createChaseBot().pick(core.view(state, "p1"), makeRng(seed), 3)));
    }
    expect(picks.size).toBe(1);
    expect([...picks][0]).toBe(JSON.stringify({ type: "move", pawn: 0 })); // the bump
  });

  it("easy mixes launches, strong moves and random moves", () => {
    const state = holding(step(1), pawnsOf([44, 5, 0], EMPTY.p2));
    const seen = new Set<number>();
    for (let seed = 1; seed <= 80; seed += 1) {
      const action = createChaseBot().pick(core.view(state, "p1"), makeRng(seed), 1);
      if (action && "pawn" in action) seen.add(action.pawn);
    }
    expect(seen).toEqual(new Set([0, 1, 2]));
    // With nothing special on offer it still plays a legal random move.
    const plain = holding(step(3), pawnsOf([10, 20, 0], EMPTY.p2));
    expect(createChaseBot().pick(core.view(plain, "p1"), makeRng(2), 1)).toMatchObject({
      type: "move",
    });
  });

  it("scores a bump above a plain move, and a Swap by the progress it gains minus the rival's", () => {
    const state = holding(step(5), pawnsOf([16, 5, 0], [1, 0, 0]));
    const view = core.view(state, "p1");
    expect(scoreAction(view, { type: "move", pawn: 0 }, false)).toBeGreaterThan(
      scoreAction(view, { type: "move", pawn: 1 }, false),
    );
    const swap = core.view(holding(SWAP, pawnsOf([5, 30, 0], [20, 0, 0])), "p1");
    const gain = scoreAction(swap, { type: "swap", pawn: 0, rival: 0 }, false);
    const loss = scoreAction(swap, { type: "swap", pawn: 1, rival: 0 }, false);
    expect(gain).toBeGreaterThan(loss);
  });

  it("prefers a first launch to a later one and a lane entry to an equal ring step", () => {
    const first = core.view(holding(LAUNCH, pawnsOf([0, 0, 0], EMPTY.p2)), "p1");
    const later = core.view(holding(LAUNCH, pawnsOf([0, 10, 0], EMPTY.p2)), "p1");
    expect(scoreAction(first, { type: "move", pawn: 0 }, false)).toBeGreaterThan(
      scoreAction(later, { type: "move", pawn: 0 }, false),
    );
    const lane = core.view(holding(step(3), pawnsOf([39, 10, 0], EMPTY.p2)), "p1");
    expect(scoreAction(lane, { type: "move", pawn: 0 }, false)).toBeGreaterThan(
      scoreAction(lane, { type: "move", pawn: 1 }, false),
    );
  });

  it("medium avoids landing right in front of a rival pawn", () => {
    // p2 at progress 16 stands on square 35; p1 moving 5 from progress 31 to 36 lands on square 35? use clear gap instead.
    const state = holding(step(3), pawnsOf([10, 25, 0], [31, 0, 0]));
    const view = core.view(state, "p1");
    // p2 progress 31 is square 10 (its pawn sits on p1's progress 11 square); p1 pawn 0 moving to 13 sits 3 ahead of it.
    const near = scoreAction(view, { type: "move", pawn: 0 }, false);
    const far = scoreAction(view, { type: "move", pawn: 1 }, false);
    expect(far).toBeGreaterThan(near);
  });

  it("hard weighs the chance that the rival's next card bumps", () => {
    // Rival ring pawn 5 squares behind square s: only a 5 bumps it.
    const state = holding(step(1), pawnsOf([10, 0, 0], [0, 0, 0]));
    const pawns = pawnsOf([10, 0, 0], [26, 0, 0]);
    const view = core.view({ ...state, pawns }, "p1");
    // p2 progress 26 is square 45 % 40 = 5; p1 progress 11 is square 10, five ahead of it.
    const risk = bumpRisk(view, pawns, 10);
    expect(risk).toBeCloseTo(4 / 39, 5); // four 5-cards among the 39 unseen
    const fewer = core.view(
      { ...state, pawns, deck: { draw: [], discard: [step(5), step(5), step(5)] } },
      "p1",
    );
    expect(bumpRisk(fewer, pawns, 10)).toBeLessThan(risk);
    expect(bumpRisk(view, pawns, 30)).toBe(0);
    const exhausted = {
      ...view,
      discard: Array.from({ length: 40 }, () => step(5)),
      shown: null,
    };
    expect(bumpRisk(exhausted, pawns, 10)).toBe(0);
  });

  it("counts launches and Back 3 cards as threats to the entry and the square three behind", () => {
    const pawns = pawnsOf([1, 0, 0], [0, 0, 0]);
    // The rival can launch onto its own entry (square 20): a pawn there is at risk from 1, 2 and Launch cards.
    const view = core.view(
      { ...holding(step(5), pawns), pawns: pawnsOf([21, 0, 0], [0, 0, 0]) },
      "p1",
    );
    expect(bumpRisk(view, view.pawns, 20)).toBeGreaterThan(0.2);
  });

  it("measures how likely the next card is to finish a waiting pawn", () => {
    const view = core.view(holding(step(1), pawnsOf([40, 0, 0], EMPTY.p2)), "p1");
    expect(finishChance(view, pawnsOf([40, 0, 0], EMPTY.p2))).toBeCloseTo(4 / 39, 5); // a 5 finishes it
    expect(finishChance(view, pawnsOf([37, 0, 0], EMPTY.p2))).toBeCloseTo(4 / 39, 5); // an 8 finishes it
    expect(finishChance(view, pawnsOf([41, 0, 0], EMPTY.p2))).toBe(0); // 4 away: no card covers it
  });

  it("marks castle and bump moves as strong", () => {
    const view = core.view(holding(step(5), pawnsOf([40, 16, 0], [1, 0, 0])), "p1");
    expect(isStrongMove(view, { type: "move", pawn: 0 })).toBe(true);
    expect(isStrongMove(view, { type: "move", pawn: 1 })).toBe(true);
    const plain = core.view(holding(step(3), pawnsOf([10, 0, 0], EMPTY.p2)), "p1");
    expect(isStrongMove(plain, { type: "move", pawn: 0 })).toBe(false);
    expect(isStrongMove({ ...plain, shown: null }, { type: "move", pawn: 0 })).toBe(false);
  });

  it("refuses to score without a shown card", () => {
    const view = {
      ...core.view(holding(step(3), pawnsOf([10, 0, 0], EMPTY.p2)), "p1"),
      shown: null,
    };
    expect(() => scoreAction(view, { type: "move", pawn: 0 }, false)).toThrow(/no card/);
  });

  it("back 3 scores below a forward move unless it bumps", () => {
    const quiet = core.view(holding(BACK, pawnsOf([10, 0, 0], EMPTY.p2)), "p1");
    expect(scoreAction(quiet, { type: "move", pawn: 0 }, false)).toBeLessThan(0);
    const bump = core.view(holding(BACK, pawnsOf([24, 0, 0], [1, 0, 0])), "p1");
    expect(scoreAction(bump, { type: "move", pawn: 0 }, false)).toBeGreaterThan(0);
  });
});
