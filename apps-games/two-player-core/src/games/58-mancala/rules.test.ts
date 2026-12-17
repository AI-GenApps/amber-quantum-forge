import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { fresh, makeRng, move, position, total } from "./helpers.testkit";
import { core, meta as metadata, oppositePit, PITS, TOTAL_STONES } from "./index";
import { capturesWith, endsInStore, openPits, settle } from "./rules";

describe("58 mancala: metadata and set-up", () => {
  it("describes the game", () => {
    expect(metadata).toEqual({
      id: 58,
      slug: "mancala",
      name: "Mancala",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("58-mancala");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.passDevice).toBeUndefined();
    expect(core.bot).toBeDefined();
  });

  it("starts with six pits of four stones per seat and empty stores", () => {
    const state = fresh("p2");
    expect(state.pits.p1).toEqual([4, 4, 4, 4, 4, 4]);
    expect(state.pits.p2).toEqual([4, 4, 4, 4, 4, 4]);
    expect(state.stores).toEqual({ p1: 0, p2: 0 });
    expect(total(state)).toBe(TOTAL_STONES);
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.legalActions?.(state, "p2")).toEqual([0, 1, 2, 3, 4, 5].map((pit) => ({ pit })));
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("pairs each pit with the one facing it", () => {
    expect([0, 1, 2, 3, 4, 5].map(oppositePit)).toEqual([5, 4, 3, 2, 1, 0]);
  });
});

describe("58 mancala: sowing", () => {
  it("sows counter-clockwise into the own pits, the own store and then the rival's row", () => {
    const state = move(fresh(), 3);
    expect(state.pits.p1).toEqual([4, 4, 4, 0, 5, 5]);
    expect(state.stores.p1).toBe(1);
    expect(state.pits.p2).toEqual([5, 4, 4, 4, 4, 4]);
    expect(state.last).toMatchObject({
      seat: "p1",
      pit: 3,
      stones: 4,
      extraTurn: false,
      captured: 0,
    });
    expect(state.last?.path).toEqual([4, 5, 6, 7]);
    expect(state.turn).toBe("p2");
  });

  it("never sows into the rival's store and keeps every stone", () => {
    const state = position([0, 0, 0, 0, 0, 13], [1, 1, 1, 1, 1, 1]);
    const next = move(state, 5);
    expect(next.stores.p2).toBe(0);
    expect(total(next)).toBe(total(state));
  });

  it("puts a stone back into the origin pit on a lap of thirteen", () => {
    // 13 stones: pits 0..5 emptied origin 0 gets one back on the lap; last stone lands in pit 0.
    const state = position([13, 1, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1]);
    const next = move(state, 0);
    expect(next.pits.p1[0]).toBe(0); // landed on an empty pit with stones across, so it was captured
    expect(next.last?.path).toHaveLength(13);
    expect(next.last?.path[12]).toBe(0);
    expect(next.stores.p1).toBe(1 + 2 + 1); // one sown, plus the opposite pit (1 + 1 sown) and the last stone
    expect(total(next)).toBe(total(state));
  });

  it("gives a second turn when the last stone lands in the own store", () => {
    const state = position([0, 0, 0, 0, 3, 4], [4, 4, 4, 4, 4, 4]);
    const next = move(state, 4); // three stones from pit 4 reach pit 5, the store, then the rival's row
    expect(next.turn).toBe("p2");
    const again = move(position([0, 0, 0, 3, 1, 4], [4, 4, 4, 4, 4, 4]), 3);
    expect(again.turn).toBe("p1");
    expect(again.last?.extraTurn).toBe(true);
    expect(again.stores.p1).toBe(1);
  });

  it("reports which pits end in the store or capture", () => {
    const state = position([1, 0, 0, 0, 2, 0], [1, 1, 1, 1, 1, 1]);
    expect(endsInStore(state, "p1", 4)).toBe(true);
    expect(endsInStore(state, "p1", 0)).toBe(false);
    expect(capturesWith(state, "p1", 0)).toBe(true);
    expect(capturesWith(state, "p1", 4)).toBe(false);
  });
});

describe("58 mancala: capture", () => {
  it("takes the opposite pit and the last stone into the store", () => {
    const state = position([1, 0, 0, 0, 0, 3], [4, 4, 4, 4, 5, 4]);
    const next = move(state, 0);
    expect(next.pits.p1).toEqual([0, 0, 0, 0, 0, 3]);
    expect(next.pits.p2[4]).toBe(0);
    expect(next.stores.p1).toBe(6);
    expect(next.last?.captured).toBe(6);
    expect(next.turn).toBe("p2");
  });

  it("captures nothing when the opposite pit is empty", () => {
    const state = position([1, 0, 0, 0, 0, 3], [4, 4, 4, 4, 0, 4]);
    const next = move(state, 0);
    expect(next.pits.p1).toEqual([0, 1, 0, 0, 0, 3]);
    expect(next.stores.p1).toBe(0);
    expect(next.last?.captured).toBe(0);
  });

  it("does not capture when the last stone lands in an occupied pit", () => {
    const state = position([1, 2, 0, 0, 0, 3], [4, 4, 4, 4, 5, 4]);
    const next = move(state, 0);
    expect(next.pits.p1).toEqual([0, 3, 0, 0, 0, 3]);
    expect(next.stores.p1).toBe(0);
  });

  it("does not capture on the rival's side", () => {
    const state = position([0, 0, 0, 0, 1, 2], [0, 4, 4, 4, 4, 4]);
    const next = move(state, 5);
    expect(next.pits.p2).toEqual([1, 4, 4, 4, 4, 4]);
    expect(next.stores.p1).toBe(1);
  });

  it("works the same way for seat 2", () => {
    const state = position([4, 4, 4, 4, 5, 4], [1, 0, 0, 0, 0, 3], "p2");
    const next = move(state, 0);
    expect(next.pits.p2).toEqual([0, 0, 0, 0, 0, 3]);
    expect(next.pits.p1[4]).toBe(0);
    expect(next.stores.p2).toBe(6);
    expect(next.turn).toBe("p1");
  });
});

describe("58 mancala: the end of the round", () => {
  it("ends when a row empties and the other seat banks its own row", () => {
    const state = position([0, 0, 0, 0, 0, 1], [2, 2, 0, 0, 0, 3], "p1", { p1: 20, p2: 15 });
    const next = move(state, 5);
    expect(next.pits.p1).toEqual([0, 0, 0, 0, 0, 0]);
    expect(next.pits.p2).toEqual([0, 0, 0, 0, 0, 0]);
    expect(next.stores).toEqual({ p1: 21, p2: 22 });
    expect(next.winner).toBe("p2");
    expect(core.outcome(next)).toEqual({ winner: "p2" });
    expect(core.actor(next)).toBeNull();
    expect(openPits(next, "p2")).toEqual([]);
    expect(core.legalActions?.(next, "p1")).toEqual([]);
  });

  it("gives the win to the seat with more than 24 stones", () => {
    const state = position([0, 0, 0, 0, 0, 1], [0, 0, 1, 0, 0, 0], "p1", { p1: 24, p2: 22 });
    const next = move(state, 5);
    expect(next.stores).toEqual({ p1: 25, p2: 23 });
    expect(core.outcome(next)).toEqual({ winner: "p1" });
  });

  it("is a draw at 24 to 24", () => {
    const state = position([0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 2], "p1", { p1: 23, p2: 22 });
    const next = move(state, 5);
    expect(next.stores).toEqual({ p1: 24, p2: 24 });
    expect(core.outcome(next)).toEqual({ winner: "draw" });
  });

  it("ends the round when the extra-turn move empties the own row", () => {
    const state = position([0, 0, 0, 0, 0, 1], [3, 0, 0, 0, 0, 0], "p1", { p1: 10, p2: 10 });
    const next = move(state, 5);
    expect(next.winner).not.toBeNull();
    expect(core.actor(next)).toBeNull();
  });

  it("leaves a running position alone when settling", () => {
    const state = fresh();
    expect(settle(state)).toBe(state);
  });
});

describe("58 mancala: illegal input", () => {
  const state = position([0, 4, 4, 4, 4, 4], [4, 4, 4, 4, 4, 4]);

  it("rejects empty, missing and malformed pits", () => {
    expect(core.isLegal(state, "p1", { pit: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { pit: -1 })).toBe(false);
    expect(core.isLegal(state, "p1", { pit: 6 })).toBe(false);
    expect(core.isLegal(state, "p1", { pit: 1.5 })).toBe(false);
    expect(core.isLegal(state, "p1", { pit: Number.NaN })).toBe(false);
    expect(core.isLegal(state, "p1", { pit: "1" as unknown as number })).toBe(false);
    expect(core.isLegal(state, "p1", undefined as unknown as { pit: number })).toBe(false);
    expect(core.isLegal(state, "p1", { pit: 1 })).toBe(true);
  });

  it("rejects the seat that is not to move", () => {
    expect(core.isLegal(state, "p2", { pit: 1 })).toBe(false);
  });

  it("rejects any move once the round is decided", () => {
    const done = move(position([0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 1]), 5);
    expect(core.isLegal(done, "p1", { pit: 5 })).toBe(false);
    expect(core.isLegal(done, "p2", { pit: 5 })).toBe(false);
  });

  it("throws descriptive errors when apply is forced with a bad action", () => {
    expect(() => move(state, 0)).toThrow(/pit 0 is empty/);
    expect(() => move(state, 9)).toThrow(/pit 9 does not exist/);
    expect(() => move(state, Number.NaN)).toThrow(RangeError);
    const done = move(position([0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 1]), 5);
    expect(() => move(done, 1)).toThrow(/round is over/);
  });

  it("does not change the state it was given", () => {
    const before = JSON.stringify(state);
    move(state, 2);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("58 mancala: view and match", () => {
  it("shows both rows and stores to either seat with no hidden data", () => {
    const state = move(fresh(), 2);
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect(a.you).toBe("p1");
    expect(b.you).toBe("p2");
    expect({ ...a, you: "p2" }).toEqual(b);
    expect(a.pits).toEqual(state.pits);
  });

  it("conserves 48 stones through a whole random game and is deterministic", () => {
    const play = (seed: number) => {
      const rng = makeRng(seed);
      let state = fresh("p1", seed);
      const log: number[] = [];
      while (core.outcome(state) === null) {
        const pit = rng.pick(core.legalActions?.(state, state.turn) ?? []).pit;
        log.push(pit);
        state = move(state, pit);
        expect(total(state)).toBe(TOTAL_STONES);
        expect(state.pits.p1).toHaveLength(PITS);
      }
      return { log, state };
    };
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = play(seed);
      expect(play(seed)).toEqual(a);
      expect(a.state.pits.p1.concat(a.state.pits.p2).every((n) => n === 0)).toBe(true);
    }
  });

  it("runs as a one-round match and a rematch swaps who starts", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", level: 2, makeRng });
    runner.begin();
    const rng = makeRng(9);
    for (let i = 0; i < 100_000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game !== null && core.actor(game) !== null) {
        const seat = game.turn;
        runner.submit(seat, rng.pick(core.legalActions?.(game, seat) ?? []));
      }
      runner.tick();
    }
    const done = runner.state().match;
    expect(done.phase).toBe("match-end");
    expect(done.round).toBe(1);
    expect(done.winner).not.toBeNull();
    expect(done.firstSeat).toBe("p1");
    runner.rematch();
    expect(runner.state().match.startSeat).toBe("p2");
  });
});
