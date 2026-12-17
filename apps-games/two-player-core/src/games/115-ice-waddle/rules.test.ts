import { describe, expect, it } from "vitest";
import { spawnFish } from "./fish";
import { stickToWorld, turnPoint, turnVelocity } from "./frame";
import { fresh, makeRng, place, release, send, steer, wait, withFish } from "./helpers.testkit";
import {
  core,
  FALL_LOSS,
  FISH_APART,
  FISH_ON_ICE,
  FISH_RESPAWN_TICKS,
  GUARD_TICKS,
  HOLE,
  type IceState,
  IMMUNE_TICKS,
  metadata,
  OUT_TICKS,
  RINK_HEIGHT,
  RINK_WIDTH,
  SLIDE_DECEL,
  SPAWN_FALLBACK,
  START,
  TARGET_FISH,
  WALK_SPEED,
} from "./index";
import { distance, shove } from "./physics";
import { targetOf } from "./rules";

const still = { vx: 0, vy: 0, stick: { x: 0, y: 0 }, held: false, out: 0, immune: 0 };

describe("115 ice waddle: metadata and setup", () => {
  it("describes the game as one 30-fish scoring match", () => {
    expect(metadata).toMatchObject({ id: 115, slug: "ice-waddle", arch: "RP", hasBot: true });
    expect(core.id).toBe("115-ice-waddle");
    expect(core.kind).toBe("realtime");
    expect(core.match).toMatchObject({ pointsToWin: 1, maxRounds: 1 });
    expect(TARGET_FISH).toBe(30);
  });

  it("starts both birds stopped on their own side with three fish on the ice", () => {
    const state = fresh();
    expect(state.birds.p1).toMatchObject({ ...START.p1, vx: 0, vy: 0, held: false });
    expect(state.birds.p2).toMatchObject({ ...START.p2, vx: 0, vy: 0, held: false });
    expect(state.fish).toHaveLength(FISH_ON_ICE);
    expect(state.count).toEqual({ p1: 0, p2: 0 });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("puts every fish clear of the hole, the walls and each other", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const { fish } = fresh(seed);
      for (const [i, f] of fish.entries()) {
        expect(distance(f, HOLE)).toBeGreaterThanOrEqual(HOLE.r + 14);
        expect(f.x).toBeGreaterThanOrEqual(10);
        expect(f.x).toBeLessThanOrEqual(RINK_WIDTH - 10);
        expect(f.y).toBeGreaterThanOrEqual(10);
        expect(f.y).toBeLessThanOrEqual(RINK_HEIGHT - 10);
        for (const other of fish.slice(i + 1)) {
          expect(distance(f, other)).toBeGreaterThanOrEqual(FISH_APART);
        }
      }
    }
  });

  it("gives the same fish for the same seed and other fish for another", () => {
    expect(fresh(5).fish).toEqual(fresh(5).fish);
    expect(fresh(5).fish).not.toEqual(fresh(6).fish);
  });

  it("takes the fish target from the options when it is a positive whole number", () => {
    expect(fresh(1, { targetFish: 5 }).target).toBe(5);
    expect(targetOf({ targetFish: 0 })).toBe(30);
    expect(targetOf({ targetFish: 2.5 })).toBe(30);
    expect(targetOf({ targetFish: "9" })).toBe(30);
    expect(targetOf({})).toBe(30);
  });

  it("falls back to a fixed safe point when no random point fits", () => {
    const stuck = { ...makeRng(1), float: () => 50 };
    expect(spawnFish(stuck, [{ x: 50, y: 50 }])).toEqual(SPAWN_FALLBACK);
    expect(spawnFish({ ...stuck, float: () => 55 }, [])).toEqual(SPAWN_FALLBACK);
  });
});

describe("115 ice waddle: walking and sliding", () => {
  it("walks up to 36 units a second and reaches full speed in about 0.1 s", () => {
    const state = wait(steer(fresh(), "p1", 0, 1), 6);
    expect(state.birds.p1.vy).toBeCloseTo(-WALK_SPEED, 6);
    expect(state.birds.p1.vx).toBeCloseTo(0, 6);
    expect(state.birds.p1.held).toBe(true);
  });

  it("scales the walking speed with the stick and clamps its length to 1", () => {
    const half = wait(steer(fresh(), "p1", 0, 0.5), 10);
    expect(half.birds.p1.vy).toBeCloseTo(-WALK_SPEED / 2, 6);
    const diagonal = wait(steer(fresh(), "p1", 1, 1), 10);
    expect(Math.hypot(diagonal.birds.p1.vx, diagonal.birds.p1.vy)).toBeCloseTo(WALK_SPEED, 6);
  });

  it("reads the top seat's stick in its own frame: its up goes toward the middle of the rink", () => {
    const up = wait(steer(fresh(), "p2", 0, 1), 10);
    expect(up.birds.p2.vy).toBeGreaterThan(30);
    const right = wait(steer(fresh(), "p2", 1, 0), 10);
    expect(right.birds.p2.vx).toBeLessThan(-30);
  });

  it("slides on the ice after a release, slowing by 14 units a second a second", () => {
    let state = wait(steer(fresh(), "p1", 1, 0), 10);
    state = release(state, "p1");
    expect(state.birds.p1.held).toBe(false);
    const after1s = wait(state, 60);
    expect(after1s.birds.p1.vx).toBeCloseTo(WALK_SPEED - SLIDE_DECEL, 1);
    const stopped = wait(state, 60 * 4);
    expect(stopped.birds.p1.vx).toBe(0);
    expect(stopped.birds.p1.x).toBeGreaterThan(START.p1.x + 40);
  });

  it("walking with a zero stick brakes the bird quickly", () => {
    const state = wait(steer(wait(steer(fresh(), "p1", 1, 0), 10), "p1", 0, 0), 10);
    expect(state.birds.p1.vx).toBeCloseTo(0, 6);
  });

  it("stops a walking bird at a wall and bounces a sliding one back at half speed", () => {
    const walking = wait(steer(place(fresh(), { x: 90, y: 130 }), "p1", 1, 0), 60);
    expect(walking.birds.p1.x).toBe(RINK_WIDTH - 5);
    expect(walking.birds.p1.vx).toBe(0);
    const sliding = wait(place(fresh(), { x: 94.8, y: 130, vx: 30 }), 2);
    expect(sliding.birds.p1.vx).toBeLessThan(0);
    expect(Math.abs(sliding.birds.p1.vx)).toBeLessThan(18);
    const top = wait(place(fresh(), { x: 20, y: 6, vy: -30 }), 3);
    expect(top.birds.p1.y).toBeGreaterThanOrEqual(5);
    expect(top.birds.p1.vy).toBeGreaterThan(0);
    const bottom = wait(place(fresh(), { x: 20, y: 154, vy: 30 }), 3);
    expect(bottom.birds.p1.y).toBeLessThanOrEqual(155);
    const left = wait(place(fresh(), { x: 6, y: 100, vx: -30 }), 3);
    expect(left.birds.p1.vx).toBeGreaterThan(0);
  });

  it("does not change the state it is given", () => {
    const before = fresh();
    const copy = JSON.stringify(before);
    steer(before, "p1", 1, 0);
    wait(before, 5);
    expect(JSON.stringify(before)).toBe(copy);
  });
});

describe("115 ice waddle: bird against bird", () => {
  it("shoves two birds apart and keeps momentum, harder hits moving the rival more", () => {
    const a = { ...still, x: 40, y: 80, vx: 30 };
    const b = { ...still, x: 48, y: 80, vx: 0 };
    const { a: after, b: other, hit } = shove(a, b);
    expect(hit).toBe(true);
    expect(after.vx + other.vx).toBeCloseTo(30, 9);
    expect(other.vx).toBeGreaterThan(after.vx);
    expect(distance(after, other)).toBeGreaterThanOrEqual(10 - 1e-9);
    const soft = shove({ ...a, vx: 5 }, b);
    expect(other.vx).toBeGreaterThan(soft.b.vx);
  });

  it("leaves birds that are apart, or already parting, alone and copes with one point", () => {
    expect(shove({ ...still, x: 0, y: 0 }, { ...still, x: 40, y: 0 }).hit).toBe(false);
    const parting = shove({ ...still, x: 50, y: 50, vx: -5 }, { ...still, x: 58, y: 50, vx: 5 });
    expect(parting.hit).toBe(true);
    expect(parting.a.vx).toBe(-5);
    const same = shove({ ...still, x: 50, y: 50 }, { ...still, x: 50, y: 50 });
    expect(Number.isFinite(same.a.x) && Number.isFinite(same.b.x)).toBe(true);
  });

  it("reports a bump event when two birds meet", () => {
    const state = wait(place(fresh(), { x: 40, y: 20, vx: 20 }, { x: 48, y: 20 }), 1);
    expect(state.events.some((e) => e.kind === "bump")).toBe(true);
  });
});

describe("115 ice waddle: fish", () => {
  const near = (state: IceState) =>
    withFish(place(state, { x: 20, y: 20 }, { x: 80, y: 140 }), [
      { x: 24, y: 20 },
      { x: 70, y: 40 },
    ]);

  it("gives a fish to the bird that touches it, and a new one appears 0.4 s later", () => {
    let state = wait(near(fresh()), 1);
    expect(state.count).toEqual({ p1: 1, p2: 0 });
    expect(state.fish).toHaveLength(1);
    expect(state.events).toContainEqual({ kind: "fish", seat: "p1" });
    state = wait(state, FISH_RESPAWN_TICKS - 1);
    expect(state.fish).toHaveLength(1);
    state = wait(state, 1);
    expect(state.fish).toHaveLength(2);
  });

  it("does not take a fish that is further than 6 units away", () => {
    const state = wait(withFish(place(fresh(), { x: 20, y: 20 }), [{ x: 27, y: 20 }]), 1);
    expect(state.count.p1).toBe(0);
  });

  it("gives a fish both birds touch to one of them, alternating by step", () => {
    const both = withFish(place(fresh(), { x: 40, y: 20 }, { x: 46, y: 20 }), [{ x: 43, y: 20 }]);
    const even = wait(both, 1);
    expect(even.count.p1 + even.count.p2).toBe(1);
    const odd = wait({ ...both, tick: 1 }, 1);
    expect(odd.count.p1 + odd.count.p2).toBe(1);
    expect(even.count.p1).not.toBe(odd.count.p1);
  });

  it("keeps spawning fish from the seeded rng: the same seed gives the same fish", () => {
    const play = () => {
      let state = withFish(place(fresh(3), { x: 20, y: 20 }), [{ x: 22, y: 20 }]);
      state = wait(state, FISH_RESPAWN_TICKS + 2, 7);
      return state.fish;
    };
    expect(play()).toEqual(play());
    expect(play()).toHaveLength(1);
  });
});

describe("115 ice waddle: the hole", () => {
  it("swallows a bird that slides into it: it loses 2 fish and is out for 1.5 s", () => {
    let state = { ...place(fresh(), { x: 50, y: 110, vy: -30 }), count: { p1: 5, p2: 0 } };
    let fell = false;
    for (let i = 0; i < 90 && !fell; i += 1) {
      state = wait(state, 1);
      fell = state.events.some((e) => e.kind === "fall");
    }
    expect(fell).toBe(true);
    expect(state.count.p1).toBe(5 - FALL_LOSS);
    expect(state.birds.p1).toMatchObject({ out: OUT_TICKS, held: false, vx: 0, vy: 0 });
  });

  it("never takes the fish count below zero", () => {
    const state = wait(place(fresh(), { x: 50, y: 100, vy: -30 }), 80);
    expect(state.count.p1).toBe(0);
  });

  it("freezes the fallen bird, then respawns it stopped at its start with 1 s of immunity", () => {
    let state = wait(place(fresh(), { x: 50, y: 93, vy: -30 }), 10);
    expect(state.birds.p1.out).toBeGreaterThan(0);
    const frozen = { x: state.birds.p1.x, y: state.birds.p1.y };
    state = steer(state, "p1", 0, 1);
    state = wait(state, 20);
    expect({ x: state.birds.p1.x, y: state.birds.p1.y }).toEqual(frozen);
    state = wait(state, OUT_TICKS);
    expect(state.birds.p1).toMatchObject({ ...START.p1, vx: 0, vy: 0, out: 0 });
    expect(state.birds.p1.immune).toBeGreaterThan(0);
    expect(state.birds.p1.immune).toBeLessThanOrEqual(IMMUNE_TICKS);
  });

  it("lets an immune bird cross the hole without falling", () => {
    const immune = place(fresh(), { x: 50, y: 92, vy: -20, immune: 30 });
    const state = wait(immune, 20);
    expect(state.birds.p1.out).toBe(0);
    expect(state.count.p1).toBe(0);
  });

  it("does not pull a bird that stays outside the hole's radius", () => {
    const state = wait(place(fresh(), { x: 50, y: 97, vy: 0 }), 30);
    expect(state.birds.p1.out).toBe(0);
    expect(state.birds.p1.vy).toBe(0);
  });

  it("does not shove or take fish for a bird that is out", () => {
    const out = {
      ...place(fresh(), { x: 20, y: 20, out: 50 }, { x: 22, y: 20 }),
      fish: [{ x: 20, y: 20 }],
    };
    const state = wait(out, 1);
    expect(state.count.p1).toBe(0);
    expect(state.events.some((e) => e.kind === "bump")).toBe(false);
  });
});

describe("115 ice waddle: winning and the guard", () => {
  it("is won by the first seat to reach the target", () => {
    const one = wait(
      {
        ...withFish(place(fresh(), { x: 20, y: 20 }), [{ x: 22, y: 20 }]),
        count: { p1: 29, p2: 12 },
      },
      1,
    );
    expect(core.outcome(one)).toEqual({ winner: "p1" });
    expect(core.actor(one)).toBeNull();
    const two = wait(
      {
        ...withFish(place(fresh(), {}, { x: 20, y: 20 }), [{ x: 22, y: 20 }]),
        count: { p1: 12, p2: 29 },
      },
      1,
    );
    expect(core.outcome(two)).toEqual({ winner: "p2" });
  });

  it("honours a custom fish target", () => {
    const state = wait(
      {
        ...withFish(place(fresh(1, { targetFish: 2 }), { x: 20, y: 20 }), [{ x: 22, y: 20 }]),
        count: { p1: 1, p2: 0 },
      },
      1,
    );
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("goes to the seat with more fish when both reach the target on the same step", () => {
    const both = withFish(place(fresh(), { x: 20, y: 20 }, { x: 80, y: 20 }), [
      { x: 22, y: 20 },
      { x: 78, y: 20 },
    ]);
    const state = wait({ ...both, count: { p1: 29, p2: 30 } }, 1);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    const level = wait({ ...both, count: { p1: 29, p2: 29 } }, 1);
    expect(core.outcome(level)).toEqual({ winner: "draw" });
    const ahead = wait({ ...both, count: { p1: 30, p2: 29 } }, 1);
    expect(core.outcome(ahead)).toEqual({ winner: "p1" });
  });

  it("ends a stalled match at 120 s: more fish wins, equal fish is a drawn match", () => {
    const late = { ...fresh(), tick: GUARD_TICKS - 1 };
    expect(core.outcome(wait({ ...late, count: { p1: 4, p2: 9 } }, 1))).toEqual({ winner: "p2" });
    expect(core.outcome(wait({ ...late, count: { p1: 9, p2: 4 } }, 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait({ ...late, count: { p1: 4, p2: 4 } }, 1))).toEqual({ winner: "draw" });
    expect(core.outcome(wait({ ...late, tick: GUARD_TICKS - 2 }, 1))).toBeNull();
  });

  it("freezes once decided", () => {
    const done = wait({ ...fresh(), tick: GUARD_TICKS - 1, count: { p1: 3, p2: 1 } }, 1);
    const later = wait(done, 20);
    expect(later.birds).toEqual(done.birds);
    expect(later.events).toEqual([]);
  });
});

describe("115 ice waddle: illegal inputs", () => {
  const state = fresh();
  it.each([
    ["a stick above 1", { type: "steer", seat: "p1", x: 1.5, y: 0 }],
    ["a NaN stick", { type: "steer", seat: "p1", x: Number.NaN, y: 0 }],
    ["an infinite stick", { type: "steer", seat: "p1", x: 0, y: Number.NEGATIVE_INFINITY }],
    ["a text stick", { type: "steer", seat: "p1", x: "1", y: 0 }],
    ["another seat's input", { type: "release", seat: "p2" }],
    ["an unknown type", { type: "jump", seat: "p1" }],
    ["no action", undefined],
  ])("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => send(state, "p1", action as never)).toThrow(/115-ice-waddle: p1/);
  });

  it("refuses an unknown seat and anything after the match is decided", () => {
    expect(core.isLegal(state, "p3" as never, { type: "release", seat: "p3" } as never)).toBe(
      false,
    );
    const done = wait({ ...state, tick: GUARD_TICKS - 1 }, 1);
    expect(core.isLegal(done, "p1", { type: "release", seat: "p1" })).toBe(false);
  });

  it("accepts edge sticks and a release", () => {
    expect(core.isLegal(state, "p2", { type: "steer", seat: "p2", x: -1, y: 1 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "release", seat: "p2" })).toBe(true);
  });
});

describe("115 ice waddle: views, frames and determinism", () => {
  it("shows each seat its own bird at the bottom, mirrored for the top seat", () => {
    const state = withFish(
      place(fresh(), { x: 30, y: 120, vx: 4, vy: -2 }, { x: 70, y: 40, vx: -4, vy: 2 }),
      [{ x: 10, y: 20 }],
    );
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.own).toMatchObject({ x: 30, y: 120, vx: 4, vy: -2 });
    expect(one.rival).toMatchObject({ x: 70, y: 40 });
    expect(two.own).toMatchObject({ x: 30, y: 120, vx: 4, vy: -2 });
    expect(two.rival).toMatchObject({ x: 70, y: 40 });
    expect(two.fish).toEqual([{ x: 90, y: 140 }]);
    expect(two.hole).toEqual({ x: 50, y: 80, r: 14 });
    expect(one.count).toEqual({ own: 0, rival: 0 });
    expect(two.target).toBe(30);
  });

  it("maps points, velocities and sticks between the seat frame and the world", () => {
    expect(turnPoint("p2", { x: 10, y: 20 })).toEqual({ x: 90, y: 140 });
    expect(turnPoint("p1", { x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
    expect(turnVelocity("p2", { x: 1, y: -2 })).toEqual({ x: -1, y: 2 });
    expect(stickToWorld("p1", { x: 0.5, y: 1 })).toEqual({ x: 0.5, y: -1 });
    expect(stickToWorld("p2", { x: 0.5, y: 1 })).toEqual({ x: -0.5, y: 1 });
  });

  it("gives the same match for the same inputs at the same steps", () => {
    const play = () => {
      let state = fresh(4);
      for (let i = 0; i < 600 && state.winner === null; i += 1) {
        if (i % 25 === 0) state = steer(state, "p1", Math.sin(i), Math.cos(i));
        if (i % 40 === 0) state = release(state, "p2");
        if (i % 35 === 0) state = steer(state, "p2", Math.cos(i), Math.sin(i));
        state = wait(state, 1, i);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});
