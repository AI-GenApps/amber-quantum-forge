import { describe, expect, it } from "vitest";
import { AIM_TICKS, BEAT_TICKS, FLICK_CAP, MID, SLIDE_TICKS } from "./constants";
import { flick, makeRng, parked, place, pullBack, run, send, startState } from "./fixtures";
import { core, meta } from "./index";
import { acrossCount, isAcross, launchFromPull } from "./rules";
import type { SlingAction, SlingState } from "./types";

const seatPucks = (state: SlingState, seat: "p1" | "p2") =>
  state.pucks.filter((p) => p.owner === seat);

describe("68 Glacier Flick metadata and setup", () => {
  it("describes the game", () => {
    expect(meta).toEqual({
      id: 68,
      slug: "sling-puck",
      name: "Glacier Flick",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("68-sling-puck");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts each seat with 4 pucks on its own half, the first seat to flick", () => {
    const state = startState(4, "p2");
    expect(seatPucks(state, "p1")).toHaveLength(4);
    expect(seatPucks(state, "p2")).toHaveLength(4);
    expect(seatPucks(state, "p1").every((p) => p.y > MID)).toBe(true);
    expect(seatPucks(state, "p2").every((p) => p.y < MID)).toBe(true);
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 4, p2: 4 });
  });

  it("scatters pucks 14 units from the midline and from each other, mirrored for the rival", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const state = startState(seed);
      for (const a of state.pucks) {
        expect(Math.abs(a.y - MID)).toBeGreaterThanOrEqual(14);
        expect(a.x).toBeGreaterThanOrEqual(12);
        expect(a.x).toBeLessThanOrEqual(88);
        for (const b of state.pucks) {
          if (a.id < b.id && a.owner === b.owner) {
            expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(14);
          }
        }
      }
      for (let i = 0; i < 4; i += 1) {
        const mine = state.pucks[i];
        const theirs = state.pucks[i + 4];
        expect(theirs?.x).toBeCloseTo(100 - (mine?.x ?? 0));
        expect(theirs?.y).toBeCloseTo(170 - (mine?.y ?? 0));
      }
    }
  });

  it("is seeded: the same seed gives the same scatter, another seed another", () => {
    expect(startState(5)).toEqual(startState(5));
    expect(startState(5).pucks).not.toEqual(startState(6).pucks);
    expect(makeRng(2).next()).toBe(makeRng(2).next());
  });
});

describe("68 Glacier Flick sides", () => {
  it("a puck is across when its centre is more than 1.5 past the midline", () => {
    expect(isAcross({ owner: "p1", y: MID - 1.6 })).toBe(true);
    expect(isAcross({ owner: "p1", y: MID - 1.5 })).toBe(false);
    expect(isAcross({ owner: "p1", y: MID })).toBe(false);
    expect(isAcross({ owner: "p1", y: MID + 30 })).toBe(false);
    expect(isAcross({ owner: "p2", y: MID + 1.6 })).toBe(true);
    expect(isAcross({ owner: "p2", y: MID + 1.5 })).toBe(false);
    expect(isAcross({ owner: "p2", y: 10 })).toBe(false);
  });

  it("counts a seat's own pucks across, whoever pushed them", () => {
    const state = place(startState(), {
      0: { x: 50, y: 60 },
      1: { x: 20, y: 70 },
      4: { x: 50, y: 100 },
    });
    expect(acrossCount(state.pucks, "p1")).toBe(2);
    expect(acrossCount(state.pucks, "p2")).toBe(1);
  });
});

describe("68 Glacier Flick pull and launch", () => {
  it("launches opposite to the pull at 220 times the power", () => {
    const launch = launchFromPull(0, 25);
    expect(launch?.power).toBeCloseTo(0.5);
    expect(launch?.vx).toBeCloseTo(0);
    expect(launch?.vy).toBeCloseTo(-110);
    const side = launchFromPull(-30, -40);
    expect(side?.power).toBe(1);
    expect(side?.vx).toBeCloseTo(132);
    expect(side?.vy).toBeCloseTo(176);
  });

  it("a pull under 8 units is cancelled and a long one is capped at full power", () => {
    expect(launchFromPull(0, 7.9)).toBeNull();
    expect(launchFromPull(0, 0)).toBeNull();
    expect(launchFromPull(0, 8)?.power).toBeCloseTo(0.16);
    expect(launchFromPull(0, 500)?.power).toBe(1);
    expect(
      Math.hypot(launchFromPull(300, 400)?.vx ?? 0, launchFromPull(300, 400)?.vy ?? 0),
    ).toBeCloseTo(220);
  });

  it("aim writes the pull to the state and release launches the held puck", () => {
    let state = send(startState(), "p1", pullBack(0, 30));
    expect(state.held).toEqual({ puck: 0, dx: 0, dy: 30 });
    expect(state.stage).toBe("aim");
    state = send(state, "p1", { type: "release" });
    expect(state.stage).toBe("slide");
    expect(state.held).toBeNull();
    expect(state.flicks).toEqual({ p1: 1, p2: 0 });
    const puck = state.pucks[0];
    expect(puck?.vy).toBeCloseTo(-132);
    expect(state.last).toEqual({ seat: "p1", puck: 0, power: 0.6, skipped: false });
  });

  it("seat 2's pull is turned into the world frame", () => {
    let state = send(startState(1, "p2"), "p2", { type: "aim", puck: 4, dx: 10, dy: 20 });
    expect(state.held).toEqual({ puck: 4, dx: -10, dy: -20 });
    state = send(state, "p2", { type: "release" });
    // The pull went down and to the right in seat 2's frame, so the puck flies up-left there,
    // which is down-right in the world frame, toward seat 1's side.
    expect(state.pucks[4]?.vy).toBeGreaterThan(0);
    expect(state.pucks[4]?.vx).toBeGreaterThan(0);
  });

  it("a release with a too short pull, or no pull, cancels and the turn goes on", () => {
    const short = send(send(startState(), "p1", pullBack(0, 5)), "p1", { type: "release" });
    expect(short.stage).toBe("aim");
    expect(short.held).toBeNull();
    expect(short.flicks.p1).toBe(0);
    const none = send(startState(), "p1", { type: "release" });
    expect(none.stage).toBe("aim");
    expect(none).toEqual(startState());
  });

  it("cancel drops the pull and aim can change puck", () => {
    let state = send(startState(), "p1", pullBack(0, 20));
    state = send(state, "p1", pullBack(2, 40));
    expect(state.held?.puck).toBe(2);
    state = send(state, "p1", { type: "cancel" });
    expect(state.held).toBeNull();
  });

  it("does not change the state it is given", () => {
    const state = startState();
    const copy = JSON.parse(JSON.stringify(state));
    send(state, "p1", pullBack(0, 20));
    run(state, 10);
    expect(state).toEqual(copy);
  });
});

describe("68 Glacier Flick illegal input", () => {
  const state = startState();
  const bad: [string, "p1" | "p2", SlingAction][] = [
    ["a puck of the rival", "p1", pullBack(4, 20)],
    ["a puck that does not exist", "p1", pullBack(8, 20)],
    ["a negative puck", "p1", pullBack(-1, 20)],
    ["a fractional puck", "p1", pullBack(0.5, 20)],
    ["a NaN pull", "p1", { type: "aim", puck: 0, dx: Number.NaN, dy: 20 }],
    ["an infinite pull", "p1", { type: "aim", puck: 0, dx: 0, dy: Number.POSITIVE_INFINITY }],
    ["the seat that is not to flick", "p2", pullBack(4, 20)],
    ["the seat that is not to flick releasing", "p2", { type: "release" }],
    ["an unknown action", "p1", { type: "flip" } as unknown as SlingAction],
  ];
  it.each(bad)("refuses %s", (_name, seat, action) => {
    expect(core.isLegal(state, seat, action)).toBe(false);
    expect(() => send(state, seat, action)).toThrow(/not legal/);
  });

  it("refuses input while pucks slide and during the beat", () => {
    const sliding = send(send(state, "p1", pullBack(0, 30)), "p1", { type: "release" });
    expect(core.isLegal(sliding, "p1", pullBack(0, 20))).toBe(false);
    expect(core.isLegal(sliding, "p1", { type: "release" })).toBe(false);
    const beat = { ...sliding, stage: "beat" as const };
    expect(core.isLegal(beat, "p1", { type: "cancel" })).toBe(false);
  });

  it("offers legal actions through legalActions", () => {
    const actions = core.legalActions?.(state, "p1") ?? [];
    expect(actions.length).toBe(10);
    for (const action of actions) expect(core.isLegal(state, "p1", action)).toBe(true);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });
});

describe("68 Glacier Flick sliding", () => {
  it("a flicked puck slows and stops, then the beat passes the turn", () => {
    let state = parked(startState());
    state = send(send(state, "p1", pullBack(0, 20)), "p1", { type: "release" });
    state = run(state, 30);
    const speed = Math.hypot(state.pucks[0]?.vx ?? 0, state.pucks[0]?.vy ?? 0);
    expect(speed).toBeGreaterThan(0);
    expect(speed).toBeLessThan(80);
    let guard = 0;
    while (state.stage === "slide" && guard < 500) {
      state = run(state, 1);
      guard += 1;
    }
    expect(state.stage).toBe("beat");
    expect(state.pucks.every((p) => p.vx === 0 && p.vy === 0)).toBe(true);
    state = run(state, BEAT_TICKS);
    expect(state.stage).toBe("aim");
    expect(state.turn).toBe("p2");
    expect(core.actor(state)).toBe("p2");
  });

  it("a puck through the gap ends across, one at a bar bounces back", () => {
    const mid = place(parked(startState()), { 0: { x: 50, y: 100 } });
    const across = flick(mid, pullBack(0, 20));
    expect((across.pucks[0]?.y ?? 200) < MID - 1.5).toBe(true);
    const barrier = place(parked(startState()), { 0: { x: 20, y: 100 } });
    const bounced = flick(barrier, pullBack(0, 20));
    expect(bounced.pucks[0]?.y ?? 0).toBeGreaterThan(MID);
    expect(acrossCount(bounced.pucks, "p1")).toBe(0);
  });

  it("a puck that hits another pushes it on", () => {
    const state = place(parked(startState()), { 0: { x: 50, y: 120 }, 1: { x: 50, y: 100 } });
    const hit = flick(state, pullBack(0, 20));
    expect(hit.pucks[1]?.y ?? 200).toBeLessThan(100);
  });

  it("stops the pucks after 6 s even if they still move", () => {
    let state = place(parked(startState()), { 0: { x: 50, y: 100 } });
    state = send(send(state, "p1", pullBack(0, 50)), "p1", { type: "release" });
    state = run(state, SLIDE_TICKS - 1);
    expect(state.stage).toBe("slide");
    state = run(state, 1);
    expect(state.stage).toBe("beat");
    expect(state.pucks.every((p) => p.vx === 0 && p.vy === 0)).toBe(true);
  });

  it("keeps every puck inside the walls", () => {
    let state = place(parked(startState()), { 0: { x: 50, y: 100 } });
    state = send(send(state, "p1", { type: "aim", puck: 0, dx: 30, dy: 40 }), "p1", {
      type: "release",
    });
    for (let i = 0; i < SLIDE_TICKS; i += 1) {
      state = run(state, 1);
      for (const p of state.pucks) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(100);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(170);
      }
    }
  });

  it("is deterministic: same inputs, same states", () => {
    const play = () => {
      let state = startState(8);
      for (const seat of ["p1", "p2", "p1"] as const) {
        const id = seat === "p1" ? 0 : 4;
        state = flick(state, { type: "aim", puck: id, dx: 5, dy: seat === "p1" ? 30 : 30 });
      }
      return state;
    };
    expect(play()).toEqual(play());
  });

  it("nothing changes once the round is over", () => {
    const over = { ...startState(), stage: "over" as const, winner: "p2" as const };
    expect(run(over, 10)).toEqual(over);
    expect(core.actor(over)).toBeNull();
  });
});

describe("68 Glacier Flick turns", () => {
  it("an 8 s wait with no pull skips the turn and it counts as a flick", () => {
    const state = run(startState(), AIM_TICKS);
    expect(state.stage).toBe("beat");
    expect(state.flicks).toEqual({ p1: 1, p2: 0 });
    expect(state.last).toEqual({ seat: "p1", puck: null, power: 0, skipped: true });
    expect(run(state, BEAT_TICKS).turn).toBe("p2");
  });

  it("an 8 s wait with a pull in place launches it", () => {
    const state = run(send(startState(), "p1", pullBack(0, 20)), AIM_TICKS);
    expect(state.stage).toBe("slide");
    expect(state.flicks.p1).toBe(1);
  });

  it("an 8 s wait with a too short pull skips the turn", () => {
    const state = run(send(startState(), "p1", pullBack(0, 4)), AIM_TICKS);
    expect(state.stage).toBe("beat");
    expect(state.flicks.p1).toBe(1);
    expect(state.held).toBeNull();
  });
});

describe("68 Glacier Flick winning, drawing and the cap", () => {
  /** A state where three of each seat's pucks are across and the fourth waits in the middle. */
  const nearlyThere = (turn: "p1" | "p2"): SlingState => ({
    ...place(startState(), {
      0: { x: 15, y: 30 },
      1: { x: 40, y: 30 },
      2: { x: 85, y: 30 },
      3: { x: 50, y: 100 },
      4: { x: 15, y: 140 },
      5: { x: 40, y: 140 },
      6: { x: 85, y: 140 },
      7: { x: 50, y: 70 },
    }),
    turn,
  });

  it("wins by getting the last own puck across", () => {
    const state = flick(nearlyThere("p1"), pullBack(3, 16));
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.stage).toBe("over");
  });

  it("seat 2 wins the same way, in its own frame", () => {
    const state = flick(nearlyThere("p2"), pullBack(7, 16));
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("the seat that did not flick wins when its pucks are all across at the settle", () => {
    const base = nearlyThere("p1");
    const ready = place(base, { 7: { x: 50, y: 100 }, 3: { x: 50, y: 150 } });
    const settled = run({ ...ready, stage: "slide", stageTick: ready.tick }, 1);
    expect(core.outcome(settled)).toEqual({ winner: "p2" });
  });

  it("when both seats are complete the seat that just flicked wins", () => {
    const all = place(startState(), {
      0: { x: 15, y: 30 },
      1: { x: 40, y: 30 },
      2: { x: 60, y: 30 },
      3: { x: 85, y: 30 },
      4: { x: 15, y: 140 },
      5: { x: 40, y: 140 },
      6: { x: 60, y: 140 },
      7: { x: 85, y: 140 },
    });
    for (const turn of ["p1", "p2"] as const) {
      const settled = run({ ...all, turn, stage: "slide", stageTick: 0 }, 1);
      expect(core.outcome(settled)).toEqual({ winner: turn });
    }
  });

  const capped = (across1: number, across2: number): SlingState => {
    const spots: Record<number, { x: number; y: number }> = {};
    for (let i = 0; i < 4; i += 1) {
      spots[i] = { x: 20 + i * 20, y: i < across1 ? 30 : 140 };
      spots[i + 4] = { x: 20 + i * 20, y: i < across2 ? 140 : 30 };
    }
    const base = place(startState(), spots);
    return { ...base, flicks: { p1: FLICK_CAP, p2: FLICK_CAP }, stage: "slide", stageTick: 0 };
  };

  it("after 10 flicks each the seat with more own pucks across wins", () => {
    expect(core.outcome(run(capped(3, 2), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(run(capped(1, 3), 1))).toEqual({ winner: "p2" });
  });

  it("after 10 flicks each with equal pucks across the match is drawn", () => {
    const settled = run(capped(2, 2), 1);
    expect(core.outcome(settled)).toEqual({ winner: "draw" });
  });

  it("before the cap the round goes on", () => {
    const state = run({ ...capped(2, 2), flicks: { p1: 5, p2: 5 } }, 1);
    expect(core.outcome(state)).toBeNull();
    expect(state.stage).toBe("beat");
  });
});
