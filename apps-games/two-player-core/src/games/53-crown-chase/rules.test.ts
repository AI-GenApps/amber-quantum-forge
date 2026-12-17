import { describe, expect, it } from "vitest";
import {
  CROWN_AT,
  GOAL_TICKS,
  GRACE_TICKS,
  GUARD_TICKS,
  HOLD_SPEED,
  RUNNER_R,
  SPEED,
} from "./constants";
import { bare, fresh, holding, place, send, stick, wait } from "./helpers.testkit";
import { core, metadata } from "./index";
import { distance, moveRunner, separate } from "./motion";
import { stickToWorld } from "./rules";

describe("53 crown chase: setup", () => {
  it("starts both runners at their spots, the crown on the ground, nobody out", () => {
    const state = fresh();
    expect(state.runners.p1).toEqual({ x: 50, y: 130, vx: 0, vy: 0 });
    expect(state.runners.p2).toEqual({ x: 50, y: 30, vx: 0, vy: 0 });
    expect(state.holder).toBeNull();
    expect(state.result).toBeNull();
    expect(state.obstacles).toHaveLength(8);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("describes the match: first to 2 rounds, at most 3, real time, physics archetype", () => {
    expect(core.id).toBe("53-crown-chase");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 53,
      slug: "crown-chase",
      name: "Crown Chase",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("is deterministic: the same seed and inputs give the same round", () => {
    expect(fresh(5)).toEqual(fresh(5));
    expect(fresh(5).obstacles).not.toEqual(fresh(6).obstacles);
    const play = () => wait(stick(stick(fresh(5), "p1", 0.5, 1), "p2", -1, 0.2), 500);
    expect(play()).toEqual(play());
  });

  it("gives each round a fresh yard from its seed", () => {
    expect(fresh(1).obstacles).not.toEqual(fresh(2).obstacles);
  });
});

describe("53 crown chase: the stick", () => {
  it("turns a seat's stick into the world frame: seat 2 sits half a turn round", () => {
    expect(stickToWorld("p1", 1, 0)).toEqual({ x: 1, y: -0 });
    expect(stickToWorld("p1", 0, 1)).toEqual({ x: 0, y: -1 });
    expect(stickToWorld("p2", 1, 0)).toEqual({ x: -1, y: 0 });
    expect(stickToWorld("p2", 0, 1)).toEqual({ x: -0, y: 1 });
  });

  it("clamps each axis to 1 and the length to 1", () => {
    const long = stickToWorld("p1", 5, 5);
    expect(Math.hypot(long.x, long.y)).toBeCloseTo(1, 9);
    const diagonal = stickToWorld("p1", 1, 1);
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1, 9);
    expect(stickToWorld("p2", 0.3, 0.4)).toEqual({ x: -0.3, y: 0.4 });
    expect(stickToWorld("p1", -9, 0)).toEqual({ x: -1, y: -0 });
  });

  it("stores the stick on a steer and zeroes it on a release", () => {
    const steered = stick(fresh(), "p1", 0.5, 0.5);
    expect(steered.sticks.p1).toEqual({ x: 0.5, y: -0.5 });
    expect(steered.sticks.p2).toEqual({ x: 0, y: 0 });
    expect(send(steered, "p1", { type: "release" }).sticks.p1).toEqual({ x: 0, y: 0 });
  });

  it("rejects input that is not a finite steer or a release from the sending seat", () => {
    const state = fresh();
    const legal = (seat: "p1" | "p2", action: unknown) =>
      core.isLegal(state, seat, action as never);
    expect(legal("p1", { type: "steer", x: 1, y: -1 })).toBe(true);
    expect(legal("p2", { type: "release" })).toBe(true);
    expect(legal("p1", { type: "steer", seat: "p1", x: 0, y: 0 })).toBe(true);
    expect(legal("p1", { type: "release", seat: "p2" })).toBe(false);
    expect(legal("p1", { type: "steer", seat: "p2", x: 0, y: 0 })).toBe(false);
    expect(legal("p1", { type: "steer", seat: "p3", x: 0, y: 0 })).toBe(false);
    expect(legal("p1", { type: "steer", x: Number.NaN, y: 0 })).toBe(false);
    expect(legal("p1", { type: "steer", x: 0, y: Number.POSITIVE_INFINITY })).toBe(false);
    expect(legal("p1", { type: "steer", x: "1", y: 0 })).toBe(false);
    expect(legal("p1", { type: "steer", x: 1 })).toBe(false);
    expect(legal("p1", { type: "jump" })).toBe(false);
    expect(legal("p1", null)).toBe(false);
    expect(() => send(state, "p1", { type: "steer", x: Number.NaN, y: 0 })).toThrow(
      /p1 cannot send steer/,
    );
    expect(() => send(state, "p2", { type: "release", seat: "p1" })).toThrow(/cannot send release/);
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const copy = structuredClone(state);
    stick(state, "p1", 1, 0);
    wait(state, 3);
    expect(state).toEqual(copy);
  });
});

describe("53 crown chase: movement", () => {
  it("reaches the top speed within about 0.12 s and keeps it", () => {
    let state = stick(bare(), "p1", 0, 1);
    state = wait(state, 7);
    expect(state.runners.p1.vy).toBeGreaterThan(-SPEED);
    state = wait(state, 2);
    expect(state.runners.p1.vy).toBeCloseTo(-SPEED, 9);
    const before = state.runners.p1.y;
    state = wait(state, 30);
    expect(before - state.runners.p1.y).toBeCloseTo(SPEED / 2, 6);
  });

  it("moves seat 2 toward the middle for an upward stick, like seat 1", () => {
    const state = wait(stick(stick(bare(), "p1", 0, 1), "p2", 0, 1), 30);
    expect(state.runners.p1.y).toBeLessThan(130);
    expect(state.runners.p2.y).toBeGreaterThan(30);
    expect(130 - state.runners.p1.y).toBeCloseTo(state.runners.p2.y - 30, 9);
  });

  it("is a little slower, 36 units a second, while holding the crown", () => {
    const state = wait(stick(holding(bare(place(bare(), "p1", 20, 100)), "p1"), "p1", 0, 1), 20);
    expect(state.runners.p1.vy).toBeCloseTo(-HOLD_SPEED, 9);
    const free = wait(stick(bare(place(bare(), "p2", 20, 40)), "p2", 0, 1), 20);
    expect(free.runners.p2.vy).toBeCloseTo(SPEED, 9);
  });

  it("stops quickly after a release", () => {
    const state = wait(send(wait(stick(bare(), "p1", 1, 0), 20), "p1", { type: "release" }), 12);
    expect(state.runners.p1.vx).toBe(0);
  });

  it("keeps a runner inside the yard", () => {
    let state = stick(bare(), "p1", 1, 0);
    state = wait(state, 300);
    expect(state.runners.p1.x).toBe(100 - RUNNER_R);
    expect(state.runners.p1.vx).toBe(0);
    state = wait(stick(state, "p1", 0, 1), 400);
    expect(state.runners.p1.y).toBe(RUNNER_R);
  });

  it("pushes a runner out of a bush and a box and drops the speed into them", () => {
    const yard = [{ kind: "bush", x: 50, y: 100, size: 6 }] as const;
    const bush = wait(stick(bare(place(bare(), "p1", 50, 125), yard), "p1", 0, 1), 80);
    expect(bush.runners.p1.y).toBeGreaterThanOrEqual(100 + 6 + RUNNER_R - 1e-6);
    expect(bush.runners.p1.vy).toBeCloseTo(0, 6);
    const crate = [{ kind: "box", x: 50, y: 100, size: 6 }] as const;
    const box = wait(stick(bare(place(bare(), "p1", 50, 125), crate), "p1", 0, 1), 80);
    expect(box.runners.p1.y).toBeGreaterThanOrEqual(100 + 6 + RUNNER_R - 1e-6);
  });

  it("slides along an obstacle instead of stopping", () => {
    const yard = [{ kind: "box", x: 50, y: 100, size: 6 }] as const;
    const state = wait(stick(bare(place(bare(), "p1", 45, 125), yard), "p1", 0.6, 1), 120);
    expect(state.runners.p1.x).toBeGreaterThan(60);
  });

  it("pushes two runners that touch apart, half each", () => {
    const [a, b] = separate({ x: 50, y: 50, vx: 0, vy: 0 }, { x: 54, y: 50, vx: 0, vy: 0 });
    expect(a.x).toBeCloseTo(48, 9);
    expect(b.x).toBeCloseTo(56, 9);
    const [c, d] = separate({ x: 50, y: 50, vx: 0, vy: 0 }, { x: 50, y: 50, vx: 0, vy: 0 });
    expect(distance(c, d)).toBeCloseTo(8, 9);
    const [e, f] = separate({ x: 10, y: 10, vx: 1, vy: 2 }, { x: 40, y: 10, vx: 0, vy: 0 });
    expect(e).toEqual({ x: 10, y: 10, vx: 1, vy: 2 });
    expect(f.x).toBe(40);
  });

  it("moves a runner the same whether the stick is over-long or a unit vector", () => {
    const m = { x: 50, y: 80, vx: 0, vy: 0 };
    expect(moveRunner(m, { x: 3, y: 0 }, false, [], 20)).toEqual(
      moveRunner(m, { x: 1, y: 0 }, false, [], 20),
    );
  });
});

describe("53 crown chase: the crown", () => {
  const symmetric = () => place(place(bare(), "p1", 50, 84), "p2", 50, 76);

  it("is picked up by the runner within 6 units of it", () => {
    const state = wait(place(bare(), "p1", 50, 85), 1);
    expect(state.holder).toBe("p1");
    expect(wait(place(bare(), "p2", 50, 75.5), 1).holder).toBe("p2");
    expect(wait(place(bare(), "p2", 50, 73), 1).holder).toBeNull();
    expect(wait(place(bare(), "p1", 50, 86.5), 1).holder).toBeNull();
  });

  it("goes to the nearer runner when both are close, and to the first seat on an exact tie", () => {
    expect(wait(place(place(bare(), "p1", 50, 83), "p2", 50, 70), 1).holder).toBe("p1");
    expect(wait(place(place(bare(), "p1", 50, 90), "p2", 50, 77), 1).holder).toBe("p2");
    expect(wait(symmetric(), 1).holder).toBe("p1");
    expect(wait({ ...symmetric(), firstSeat: "p2" }, 1).holder).toBe("p2");
    expect(wait(place(place(bare(fresh(1, "p2")), "p1", 50, 84), "p2", 50, 76), 1).holder).toBe(
      "p2",
    );
  });

  it("banks a step of hold time for the holder each step, and none while it lies", () => {
    expect(wait(bare(), 30).banked).toEqual({ p1: 0, p2: 0 });
    const state = wait(holding(bare(place(bare(), "p1", 20, 120)), "p1"), 90);
    expect(state.banked).toEqual({ p1: 90, p2: 0 });
    expect(core.score?.(state)).toEqual({ p1: 1.5, p2: 0 });
    expect(core.view(state, "p1").banked).toEqual({ you: 90, rival: 0 });
  });

  it("wins the round for the first seat to bank 15 s, and shows it as the outcome", () => {
    const base = holding(bare(place(bare(), "p1", 20, 120)), "p1");
    const almost = wait({ ...base, banked: { p1: GOAL_TICKS - 2, p2: 0 } }, 1);
    expect(almost.result).toBeNull();
    const won = wait(almost, 1);
    expect(won.result).toBe("p1");
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(wait(holding(bare(place(bare(), "p2", 20, 40)), "p2"), 3000).result).toBe("p2");
  });
});

describe("53 crown chase: stealing", () => {
  const touching = () => holding(place(place(bare(), "p1", 20, 100), "p2", 20, 107.5), "p1");

  it("moves the crown to a seat that touches the holder, with a 1 s shield and lockout", () => {
    const state = wait(touching(), 1);
    expect(state.holder).toBe("p2");
    expect(state.immune).toEqual({ p1: 0, p2: GRACE_TICKS });
    expect(state.lockout).toEqual({ p1: GRACE_TICKS, p2: 0 });
    expect(core.view(state, "p2").immune).toEqual({ you: GRACE_TICKS, rival: 0 });
    expect(core.view(state, "p1").lockout).toEqual({ you: GRACE_TICKS, rival: 0 });
    const later = wait(state, 10);
    expect(later.immune.p2).toBe(GRACE_TICKS - 10);
  });

  it("needs a touch under 8 units: 8.5 apart is nothing", () => {
    const apart = holding(place(place(bare(), "p1", 20, 100), "p2", 20, 108.5), "p1");
    expect(wait(apart, 1).holder).toBe("p1");
    expect(
      wait(holding(place(place(bare(), "p1", 20, 100), "p2", 20, 107.9), "p1"), 1).holder,
    ).toBe("p2");
  });

  it("lets the old holder chase the new one for 1 s without getting it back, then steal again", () => {
    let state = stick(wait(touching(), 1), "p1", 0, -1);
    state = stick(state, "p2", 0, 0);
    state = wait(state, GRACE_TICKS - 5);
    expect(state.holder).toBe("p2");
    expect(state.immune.p2).toBeGreaterThan(0);
    state = wait(state, 10);
    expect(state.holder).toBe("p1");
    expect(state.immune.p1).toBeGreaterThan(0);
  });

  it("does not steal from an immune holder, nor for a locked out thief", () => {
    const ram = (state: ReturnType<typeof touching>) => stick(state, "p2", 0, -1);
    const shield = ram({ ...touching(), immune: { p1: 30, p2: 0 } });
    expect(wait(shield, 5).holder).toBe("p1");
    expect(wait(shield, 40).holder).toBe("p2");
    const locked = ram({ ...touching(), lockout: { p1: 0, p2: 30 } });
    expect(wait(locked, 5).holder).toBe("p1");
    expect(wait(locked, 40).holder).toBe("p2");
  });

  it("does not let the holder steal from itself when the crown lies and both stand close", () => {
    expect(wait(place(place(bare(), "p1", 20, 100), "p2", 20, 107.5), 1).holder).toBeNull();
  });
});

describe("53 crown chase: ending a round", () => {
  const at = (banked1: number, banked2: number, holder: "p1" | "p2" | null) => ({
    ...holding(bare(place(place(bare(), "p1", 20, 120), "p2", 80, 40)), holder),
    banked: { p1: banked1, p2: banked2 },
    tick: GUARD_TICKS - 1,
  });

  it("goes after 60 s to the seat with more banked time", () => {
    expect(wait(at(500, 400, null), 1).result).toBe("p1");
    expect(wait(at(400, 500, null), 1).result).toBe("p2");
    expect(wait(at(300, 300, "p2"), 1).result).toBe("p2");
  });

  it("is a drawn replay when the banked times are equal, including 0", () => {
    expect(wait(at(0, 0, null), 1).result).toBe("draw");
    expect(wait(at(300, 300, null), 1).result).toBe("draw");
    expect(core.outcome(wait(at(0, 0, null), 1))).toEqual({ winner: "draw" });
  });

  it("is still running one step before the guard", () => {
    expect(wait({ ...at(500, 400, null), tick: GUARD_TICKS - 2 }, 1).result).toBeNull();
  });

  it("freezes once decided: no more steps, no more input", () => {
    const done = wait(at(500, 400, null), 1);
    expect(core.step?.(done, { rng: { next: () => 0 } as never })).toBe(done);
    expect(core.isLegal(done, "p1", { type: "release" })).toBe(false);
    expect(() => stick(done, "p1", 1, 1)).toThrow();
  });
});

describe("53 crown chase: view", () => {
  it("shows seat 1 the world as it is", () => {
    const state = wait(stick(fresh(), "p1", 0, 1), 10);
    const view = core.view(state, "p1");
    expect(view.you).toBe("p1");
    expect(view.me).toEqual(state.runners.p1);
    expect(view.rival).toEqual(state.runners.p2);
    expect(view.obstacles).toBe(state.obstacles);
    expect(view.crown).toEqual({ ...CROWN_AT, holder: null });
    expect(view.stick).toEqual({ x: 0, y: 1 });
    expect(view.tick).toBe(10);
  });

  it("turns the yard half a turn for seat 2: it starts at the bottom, the rival at the top", () => {
    const state = wait(stick(stick(fresh(), "p1", 0.3, 1), "p2", -0.4, 0.5), 25);
    const view = core.view(state, "p2");
    const w = state.runners.p2;
    expect(view.me.x).toBeCloseTo(100 - w.x, 9);
    expect(view.me.y).toBeCloseTo(160 - w.y, 9);
    expect(view.me.vx).toBeCloseTo(-w.vx, 9);
    expect(view.me.vy).toBeCloseTo(-w.vy, 9);
    expect(core.view(fresh(), "p2").me).toEqual(core.view(fresh(), "p1").me);
    expect(core.view(fresh(), "p2").rival).toEqual(core.view(fresh(), "p1").rival);
    expect(view.obstacles[0]).toEqual({
      ...state.obstacles[0],
      x: 100 - (state.obstacles[0]?.x ?? 0),
      y: 160 - (state.obstacles[0]?.y ?? 0),
    });
    expect(core.view(state, "p2").obstacles).toBe(core.view(state, "p2").obstacles);
    expect(view.stick).toEqual({ x: -0.4, y: 0.5 });
  });

  it("names the holder from the seat's side and puts the crown on the holder's head", () => {
    const state = holding(place(place(bare(), "p1", 30, 100), "p2", 70, 40), "p2");
    expect(core.view(state, "p1").crown).toEqual({ x: 70, y: 40, holder: "rival" });
    expect(core.view(state, "p2").crown.holder).toBe("you");
    expect(core.view(state, "p2").crown.x).toBeCloseTo(30, 9);
    expect(core.view(state, "p2").crown.y).toBeCloseTo(120, 9);
  });

  it("shows the same steering for both seats: stick up heads for the crown", () => {
    const state = wait(stick(stick(fresh(), "p1", 0, 1), "p2", 0, 1), 60);
    expect(distance(state.runners.p1, CROWN_AT)).toBeLessThan(50);
    expect(distance(state.runners.p2, CROWN_AT)).toBeLessThan(50);
  });
});
