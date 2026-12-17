import { describe, expect, it } from "vitest";
import { fresh, playKick, submit, wait } from "./helpers.testkit";
import { core, judge, kickerOf, metadata, mirrorZone, roleOf } from "./index";
import type { KickRecord, SpotState, Zone } from "./types";

const ZONES: Zone[] = ["L", "C", "R"];

/** Plays kicks until `count` are done; `choose` gives the kicker's and keeper's zones for kick n. */
const playKicks = (
  state: SpotState,
  count: number,
  choose: (n: number) => [Zone, Zone],
): SpotState => {
  let next = state;
  for (let i = 0; i < count && core.outcome(next) === null; i += 1) {
    const [kick, dive] = choose(next.n);
    next = playKick(next, kick, dive);
  }
  return next;
};

const SCORE: [Zone, Zone] = ["L", "L"]; // kicker L, keeper dives L (= kicker's R): a goal
const SAVE: [Zone, Zone] = ["L", "R"]; // keeper's R is the kicker's L: saved

describe("38 spot kicks: metadata and setup", () => {
  it("exports the id, kind, match setup and catalog metadata", () => {
    expect(core.id).toBe("38-spot-kicks");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 38,
      slug: "spot-kicks",
      name: "Spot Kicks",
      arch: "AS",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("opens the first kick with seat 1 kicking and both seats free to lock", () => {
    const state = fresh();
    expect(state.phase).toBe("commit");
    expect(kickerOf(state)).toBe("p1");
    expect(roleOf(state, "p1")).toBe("kicker");
    expect(roleOf(state, "p2")).toBe("keeper");
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(kickerOf(fresh(1, "p2"))).toBe("p2");
  });

  it("swaps the roles every kick", () => {
    let state = fresh();
    state = playKick(state, "L", "L");
    expect(state.n).toBe(1);
    expect(kickerOf(state)).toBe("p2");
    state = playKick(state, "L", "L");
    expect(kickerOf(state)).toBe("p1");
  });
});

describe("38 spot kicks: a kick", () => {
  it("turns the keeper's dive around: left and right swap, centre stays", () => {
    expect(ZONES.map(mirrorZone)).toEqual(["R", "C", "L"]);
  });

  it("saves only when the dive meets the kick, and scores otherwise", () => {
    for (const kick of ZONES) {
      for (const dive of ZONES) {
        expect(judge(kick, dive), `${kick} ${dive}`).toBe(
          kick === mirrorZone(dive) ? "saved" : "goal",
        );
      }
    }
    expect(judge(null, "L")).toBe("miss");
    expect(judge(null, null)).toBe("miss");
    expect(judge("C", null)).toBe("goal");
  });

  it("scores a goal for the kicker and records the kick", () => {
    let state = submit(fresh(), "p1", { type: "kick", zone: "L" });
    expect(state.phase).toBe("commit");
    state = submit(state, "p2", { type: "dive", zone: "L" });
    expect(state.phase).toBe("reveal");
    expect(state.goals).toEqual({ p1: 1, p2: 0 });
    expect(state.history).toEqual([
      { n: 0, kicker: "p1", kick: "L", dive: "L", diveInKickerFrame: "R", result: "goal" },
    ]);
    expect(core.actor(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
  });

  it("does not score a save", () => {
    const state = playKick(fresh(), ...SAVE);
    expect(state.goals).toEqual({ p1: 0, p2: 0 });
    expect(state.history[0]?.result).toBe("saved");
  });

  it("runs 1.2 s of reveal and a 0.8 s result beat before the next kick opens", () => {
    const state = submit(submit(fresh(), "p1", { type: "kick", zone: "C" }), "p2", {
      type: "dive",
      zone: "L",
    });
    expect(wait(state, 71).phase).toBe("reveal");
    expect(wait(state, 72).phase).toBe("result");
    expect(wait(state, 72 + 47).phase).toBe("result");
    const next = wait(state, 72 + 48);
    expect(next.phase).toBe("commit");
    expect(next.n).toBe(1);
    expect(next.kickLock).toBeNull();
    expect(next.diveLock).toBeNull();
    expect(core.actor(next)).toBe("both");
  });

  it("lets the locks go in either order and ends the span at once when both are in", () => {
    const state = submit(submit(fresh(), "p2", { type: "dive", zone: "C" }), "p1", {
      type: "kick",
      zone: "L",
    });
    expect(state.phase).toBe("reveal");
    expect(state.phaseTick).toBe(0);
  });
});

describe("38 spot kicks: the 4 second span", () => {
  const COMMIT = 240;

  it("counts a kicker who never locks as a miss, whatever the keeper did", () => {
    const state = wait(submit(fresh(), "p2", { type: "dive", zone: "C" }), COMMIT);
    expect(state.phase).toBe("reveal");
    expect(state.history[0]).toMatchObject({ kick: null, dive: "C", result: "miss" });
    expect(state.goals).toEqual({ p1: 0, p2: 0 });
  });

  it("scores when the keeper never locks but the kicker did", () => {
    const state = wait(submit(fresh(), "p1", { type: "kick", zone: "R" }), COMMIT);
    expect(state.history[0]).toMatchObject({
      kick: "R",
      dive: null,
      diveInKickerFrame: null,
      result: "goal",
    });
    expect(state.goals).toEqual({ p1: 1, p2: 0 });
  });

  it("waits the full span while only one seat has locked", () => {
    const state = wait(submit(fresh(), "p1", { type: "kick", zone: "R" }), COMMIT - 1);
    expect(state.phase).toBe("commit");
    expect(core.view(state, "p1").locked).toEqual({ p1: true, p2: false });
  });

  it("replays a void kick once, then counts it as a miss and swaps the roles", () => {
    let state = wait(fresh(), COMMIT);
    expect(state.phase).toBe("commit");
    expect(state.replay).toBe(true);
    expect(state.n).toBe(0);
    expect(state.history).toEqual([]);
    expect(core.view(state, "p1").replay).toBe(true);
    state = wait(state, COMMIT);
    expect(state.phase).toBe("reveal");
    expect(state.history).toHaveLength(1);
    expect(state.history[0]).toMatchObject({ kick: null, dive: null, result: "miss" });
    const next = wait(state, 72 + 48);
    expect(next.n).toBe(1);
    expect(next.replay).toBe(false);
    expect(kickerOf(next)).toBe("p2");
  });

  it("scores a replay played with locks normally", () => {
    let state = wait(fresh(), COMMIT);
    state = playKick(state, "L", "L");
    expect(state.history[0]?.result).toBe("goal");
    expect(state.n).toBe(1);
  });
});

describe("38 spot kicks: hidden choices", () => {
  it("shows a seat only that a rival locked, never the zone, until the reveal", () => {
    const state = submit(fresh(), "p1", { type: "kick", zone: "L" });
    const keeper = core.view(state, "p2");
    expect(keeper.locked).toEqual({ p1: true, p2: false });
    expect(keeper.mine).toBeNull();
    expect(keeper.current).toBeNull();
    expect(JSON.stringify(keeper)).not.toContain('"L"');
    const kicker = core.view(state, "p1");
    expect(kicker.mine).toBe("L");
    const same = submit(fresh(), "p1", { type: "kick", zone: "R" });
    expect(core.view(same, "p2")).toEqual({ ...keeper, tick: keeper.tick });
  });

  it("shows both choices after the reveal and keeps the history public", () => {
    const state = playKick(fresh(), "C", "R");
    const view = core.view(state, "p2");
    expect(view.history).toHaveLength(1);
    expect(view.history[0]).toMatchObject({ kick: "C", dive: "R" });
    const revealing = submit(submit(fresh(), "p1", { type: "kick", zone: "C" }), "p2", {
      type: "dive",
      zone: "R",
    });
    expect(core.view(revealing, "p2").current?.kick).toBe("C");
    expect(core.view(revealing, "p2").mine).toBeNull();
    expect(core.view(revealing, "p1").phase).toBe("reveal");
    expect(core.view(revealing, "p1").elapsed).toBe(0);
  });
});

describe("38 spot kicks: illegal input", () => {
  it("accepts a kick only from the kicker and a dive only from the keeper", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "kick", zone: "C" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "dive", zone: "C" })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "dive", zone: "C" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "kick", zone: "C" })).toBe(false);
  });

  it("ignores a second lock from the same seat", () => {
    const state = submit(fresh(), "p1", { type: "kick", zone: "L" });
    expect(core.isLegal(state, "p1", { type: "kick", zone: "R" })).toBe(false);
    const keeper = submit(fresh(), "p2", { type: "dive", zone: "L" });
    expect(core.isLegal(keeper, "p2", { type: "dive", zone: "C" })).toBe(false);
    expect(core.legalActions?.(state, "p1")).toEqual([]);
  });

  it("refuses locks outside the span, after the end and with a bad zone or shape", () => {
    const revealing = playKick(fresh(), "L", "L");
    const during = submit(submit(fresh(), "p1", { type: "kick", zone: "L" }), "p2", {
      type: "dive",
      zone: "L",
    });
    expect(core.isLegal(during, "p1", { type: "kick", zone: "C" })).toBe(false);
    expect(core.isLegal(revealing, "p2", { type: "kick", zone: "C" })).toBe(true);
    const over = { ...fresh(), winner: "p1" as const };
    expect(core.isLegal(over, "p1", { type: "kick", zone: "C" })).toBe(false);
    expect(core.isLegal(fresh(), "p1", { type: "kick", zone: "X" as never })).toBe(false);
    expect(core.isLegal(fresh(), "p1", { type: "shoot" } as never)).toBe(false);
    expect(core.isLegal(fresh(), "p1", null as never)).toBe(false);
    expect(core.isLegal(fresh(), "p3" as never, { type: "kick", zone: "C" })).toBe(false);
  });

  it("lists the three zones as legal actions for an unlocked seat", () => {
    expect(core.legalActions?.(fresh(), "p1")).toEqual([
      { type: "kick", zone: "L" },
      { type: "kick", zone: "C" },
      { type: "kick", zone: "R" },
    ]);
    expect(core.legalActions?.(fresh(), "p2")?.map((a) => a.type)).toEqual([
      "dive",
      "dive",
      "dive",
    ]);
  });

  it("does not change the previous state", () => {
    const state = fresh();
    const frozen = JSON.stringify(state);
    submit(state, "p1", { type: "kick", zone: "L" });
    wait(state, 300);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});

describe("38 spot kicks: winning, the pair rule and the draw", () => {
  it("is checked only after a completed pair: 5 goals mid-pair do not end it", () => {
    // seat 1 scores every kick, seat 2 never does
    const choose = (n: number): [Zone, Zone] => (n % 2 === 0 ? SCORE : SAVE);
    const afterNine = playKicks(fresh(), 9, choose); // kicks 0..8 played, p1 has its 5th goal
    expect(afterNine.goals).toEqual({ p1: 5, p2: 0 });
    expect(afterNine.n).toBe(9);
    expect(core.outcome(afterNine)).toBeNull();
    const done = playKicks(afterNine, 1, choose);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(wait(done, 400)).toEqual(done);
    expect(core.isLegal(done, "p1", { type: "kick", zone: "L" })).toBe(false);
  });

  it("lets the seat that kicks second win", () => {
    const choose = (n: number): [Zone, Zone] => (n % 2 === 0 ? SAVE : SCORE);
    const done = playKicks(fresh(), 12, choose);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
  });

  it("plays on at 5 goals each, pair by pair, until one seat leads after a pair", () => {
    const all = playKicks(fresh(), 10, () => SCORE);
    expect(all.goals).toEqual({ p1: 5, p2: 5 });
    expect(core.outcome(all)).toBeNull();
    const more = playKicks(all, 2, (n) => (n % 2 === 0 ? SCORE : SAVE));
    expect(more.goals).toEqual({ p1: 6, p2: 5 });
    expect(core.outcome(more)).toEqual({ winner: "p1" });
  });

  it("gives the leader the win after 12 pairs, even with fewer than 5 goals", () => {
    const choose = (n: number): [Zone, Zone] => (n === 0 ? SCORE : SAVE);
    const done = playKicks(fresh(), 24, choose);
    expect(done.n).toBe(23);
    expect(done.goals).toEqual({ p1: 1, p2: 0 });
    expect(core.outcome(done)).toEqual({ winner: "p1" });
  });

  it("calls it a draw when the goals are level after 12 pairs", () => {
    const done = playKicks(fresh(), 24, () => SAVE);
    expect(done.goals).toEqual({ p1: 0, p2: 0 });
    expect(core.outcome(done)).toEqual({ winner: "draw" });
    expect(core.actor(done)).toBeNull();
  });

  it("does not count the void replay as a kick toward the 12 pairs", () => {
    const state = playKick(wait(fresh(), 240), ...SAVE);
    expect(state.history).toHaveLength(1);
    expect(state.n).toBe(1);
  });
});

describe("38 spot kicks: determinism", () => {
  it("plays the same locks to the same state, whatever the seed", () => {
    const play = (seed: number) =>
      playKicks(fresh(seed), 8, (n): [Zone, Zone] => [
        ZONES[n % 3] as Zone,
        ZONES[(n + 1) % 3] as Zone,
      ]);
    expect(play(1)).toEqual(play(1));
    expect(play(1)).toEqual(play(7));
  });

  it("keeps every record in order", () => {
    const state = playKicks(fresh(), 6, () => SCORE);
    const records: readonly KickRecord[] = state.history;
    expect(records.map((r) => r.n)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(records.map((r) => r.kicker)).toEqual(["p1", "p2", "p1", "p2", "p1", "p2"]);
  });
});
