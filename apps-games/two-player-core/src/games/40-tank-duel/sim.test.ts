import { describe, expect, it } from "vitest";
import { ROCKS } from "./constants";
import { angleDiff, blockedByRock, distanceToSegment, turnToward } from "./geometry";
import {
  tankDuelCore as core,
  IMMUNE_TICKS,
  KNOCKBACK,
  MAX_SHELLS,
  RELOAD_TICKS,
  ROUND_TICKS,
  SHELL_RANGE,
  SHELL_SPEED,
} from "./index";
import { fresh, place, send, shell, wait } from "./testkit";
import type { TankEvent, TankState } from "./types";

const UP = { type: "aim", x: 0, y: -1 } as const;

/** Steps `count` times and gathers every event raised on the way. */
const watch = (state: TankState, count: number): { state: TankState; events: TankEvent[] } => {
  const events: TankEvent[] = [];
  let next = state;
  for (let i = 0; i < count; i += 1) {
    next = wait(next, 1);
    events.push(...next.events);
  }
  return { state: next, events };
};

/** Seat 2's tank parked 50 units ahead of seat 1, both facing each other. */
const duel = (): TankState =>
  place(place(fresh(), "p1", { x: 50, y: 120 }), "p2", { x: 50, y: 70 });

describe("40 Tank Duel shells", () => {
  it("fires a shell the moment the aim stick is held past 35%, then reloads for 0.8 s", () => {
    const { state, events } = watch(send(duel(), "p1", UP), 1);
    expect(events).toContain("fire");
    expect(state.shells).toHaveLength(1);
    expect(state.shells[0]).toMatchObject({ owner: "p1" });
    expect(state.shells[0]?.vy).toBeCloseTo(-SHELL_SPEED);
    expect(state.tanks.p1.reload).toBe(RELOAD_TICKS);
    const quiet = watch(state, RELOAD_TICKS - 2);
    expect(quiet.events).not.toContain("fire");
    const again = watch(quiet.state, 3);
    expect(again.events).toContain("fire");
  });

  it("does not fire with a light touch on the stick", () => {
    const { state, events } = watch(send(duel(), "p1", { type: "aim", x: 0, y: -0.3 }), 5);
    expect(events).not.toContain("fire");
    expect(state.shells).toHaveLength(0);
  });

  it("keeps at most two shells of one tank in flight", () => {
    let state = send(place(duel(), "p1", { reload: 0 }), "p1", UP);
    state = { ...state, shells: [shell("p1", 40, 40, 0, 0.001), shell("p1", 60, 40, 0, 0.001)] };
    const after = watch(state, 3);
    expect(after.events).not.toContain("fire");
    expect(after.state.shells.filter((s) => s.owner === "p1")).toHaveLength(MAX_SHELLS);
  });

  it("takes a hit point, knocks the tank back and gives it a second of immunity", () => {
    const { state, events } = watch(send(duel(), "p1", UP), 40);
    expect(events).toContain("hit");
    expect(state.tanks.p2.hp).toBe(2);
    expect(state.tanks.p2.immune).toBeGreaterThan(0);
    expect(state.tanks.p2.immune).toBeLessThanOrEqual(IMMUNE_TICKS);
    expect(state.tanks.p2.y).toBeLessThan(70 - KNOCKBACK + 0.5);
    expect(state.shells.every((s) => s.y < 70 || s.owner !== "p1")).toBe(true);
  });

  it("lets shells pass through a tank that is immune, then hurts it again", () => {
    let state = place(duel(), "p2", { immune: 30 });
    state = { ...state, shells: [shell("p1", 50, 90, 0, -SHELL_SPEED)] };
    const pass = watch(state, 20);
    expect(pass.state.tanks.p2.hp).toBe(3);
    expect(pass.events).not.toContain("hit");
    const struck = watch(
      { ...state, tanks: { ...state.tanks, p2: { ...state.tanks.p2, immune: 0 } } },
      20,
    );
    expect(struck.state.tanks.p2.hp).toBe(2);
  });

  it("stops a shell at a rock with a spark", () => {
    const rock = ROCKS[0] as (typeof ROCKS)[number];
    let state = place(fresh(), "p1", { x: rock.x, y: 150 });
    state = place(state, "p2", { x: rock.x, y: 60 });
    const { state: after, events } = watch(send(state, "p1", UP), 50);
    expect(events).toContain("spark");
    expect(events).not.toContain("hit");
    expect(after.tanks.p2.hp).toBe(3);
  });

  it("stops a shell at the wall and at the end of its range", () => {
    const wall = watch({ ...duel(), shells: [shell("p1", 98, 120, SHELL_SPEED, 0)] }, 3);
    expect(wall.events).toContain("spark");
    expect(wall.state.shells).toHaveLength(0);
    const far = { ...fresh(), shells: [{ ...shell("p1", 50, 150, 0, -SHELL_SPEED), left: 3 }] };
    const range = watch(far, 4);
    expect(range.events).toContain("spark");
    expect(SHELL_RANGE).toBe(110);
    expect(range.state.shells).toHaveLength(0);
  });

  it("lets shells pass through each other", () => {
    const state = {
      ...fresh(),
      shells: [shell("p1", 50, 80, 0, -SHELL_SPEED), shell("p2", 50, 78, 0, SHELL_SPEED)],
    };
    const after = wait(state, 2);
    expect(after.shells).toHaveLength(2);
  });

  it("never hurts the tank that fired", () => {
    const state = { ...fresh(), shells: [shell("p1", 50, 139, 0, SHELL_SPEED / 4)] };
    expect(wait(state, 3).tanks.p1.hp).toBe(3);
  });
});

describe("40 Tank Duel rounds", () => {
  it("is won by the tank that is left with hit points", () => {
    let state = place(duel(), "p2", { hp: 1 });
    state = { ...state, shells: [shell("p1", 50, 90, 0, -SHELL_SPEED)] };
    const after = wait(state, 20);
    expect(after.tanks.p2.hp).toBe(0);
    expect(core.outcome(after)).toEqual({ winner: "p1" });
    expect(core.view(after, "p2").ended).toBe(true);
    expect(core.actor(after)).toBeNull();
    const frozen = wait(after, 4);
    expect(frozen.tanks).toEqual(after.tanks);
    const lost = wait(
      { ...place(duel(), "p1", { hp: 1 }), shells: [shell("p2", 50, 100, 0, SHELL_SPEED)] },
      20,
    );
    expect(core.outcome(lost)).toEqual({ winner: "p2" });
  });

  it("is a drawn replay when both tanks reach 0 in the same step", () => {
    let state = place(place(duel(), "p1", { hp: 1, x: 60, y: 120 }), "p2", { hp: 1, x: 88, y: 40 });
    state = {
      ...state,
      shells: [shell("p1", 88, 60, 0, -SHELL_SPEED), shell("p2", 60, 100, 0, SHELL_SPEED)],
    };
    const after = wait(state, 20);
    expect(core.outcome(after)).toEqual({ winner: "draw" });
  });

  it("ends at 40 s for the tank with more hit points, or in a draw when level", () => {
    const late = { ...fresh(), tick: ROUND_TICKS - 1 };
    expect(core.outcome(wait(late, 1))).toEqual({ winner: "draw" });
    expect(core.outcome(wait(place(late, "p2", { hp: 1 }), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait(place(late, "p1", { hp: 2 }), 1))).toEqual({ winner: "p2" });
  });

  it("always ends with idle tanks", () => {
    let state = fresh();
    let steps = 0;
    while (core.outcome(state) === null && steps <= ROUND_TICKS + 5) {
      state = wait(state, 1);
      steps += 1;
    }
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });
});

describe("40 Tank Duel one-stick fallback", () => {
  it("turns the barrel toward the rival on its own, slower than a stick would", () => {
    let state = place(fresh(1, { oneStick: true }), "p1", { turret: Math.PI / 2, x: 50, y: 120 });
    state = place(state, "p2", { x: 80, y: 60 });
    const after = wait(state, 10);
    // 150 degrees a second is 2.5 degrees a step.
    expect(Math.abs(angleDiff(Math.PI / 2, after.tanks.p1.turret))).toBeCloseTo(
      (10 * 2.5 * Math.PI) / 180,
      5,
    );
  });

  it("fires on its own when the barrel is on the rival, the shot is reloaded and no rock is in the way", () => {
    const mine = (state: TankState): number => state.shells.filter((s) => s.owner === "p1").length;
    const one = fresh(1, { oneStick: true });
    const clear = watch(place(place(one, "p1", { x: 50, y: 120 }), "p2", { x: 50, y: 70 }), 3);
    expect(mine(clear.state)).toBe(1);
    const off = place(place(one, "p1", { x: 50, y: 120, turret: Math.PI / 2 }), "p2", {
      x: 50,
      y: 70,
    });
    expect(mine(wait(off, 3))).toBe(0);
    const rock = ROCKS[0] as (typeof ROCKS)[number];
    const behind = place(place(one, "p1", { x: rock.x, y: 150 }), "p2", { x: rock.x, y: 80 });
    expect(blockedByRock(ROCKS, rock.x, 150, rock.x, 80)).toBe(true);
    expect(mine(wait(behind, 3))).toBe(0);
    const reloading = place(place(one, "p1", { x: 50, y: 120, reload: 30 }), "p2", {
      x: 50,
      y: 70,
    });
    expect(mine(wait(reloading, 3))).toBe(0);
  });
});

describe("40 Tank Duel geometry helpers", () => {
  it("measures the smallest angle between two directions", () => {
    expect(angleDiff(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(angleDiff(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
    expect(angleDiff(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2);
    expect(turnToward(0, 1, 0.25)).toBeCloseTo(0.25);
    expect(turnToward(0, -1, 0.25)).toBeCloseTo(-0.25);
    expect(turnToward(0, 0.1, 0.25)).toBe(0.1);
  });

  it("measures the distance to a segment, including a degenerate one", () => {
    expect(distanceToSegment(5, 5, 0, 0, 10, 0)).toBeCloseTo(5);
    expect(distanceToSegment(-3, 4, 0, 0, 10, 0)).toBeCloseTo(5);
    expect(distanceToSegment(3, 4, 0, 0, 0, 0)).toBeCloseTo(5);
    expect(blockedByRock(ROCKS, 0, 0, 1, 1)).toBe(false);
    expect(blockedByRock(ROCKS, 26, 140, 26, 90, 0)).toBe(true);
  });
});

describe("40 Tank Duel determinism", () => {
  it("gives the same state for the same inputs", () => {
    const run = () => {
      let state = fresh(3);
      for (let i = 0; i < 500; i += 1) {
        const act = (seat: "p1" | "p2", action: Parameters<typeof send>[2]) => {
          if (core.isLegal(state, seat, action)) state = send(state, seat, action);
        };
        if (i % 25 === 0) act("p1", { type: "move", x: Math.sin(i), y: -1 });
        if (i % 30 === 0) act("p2", { type: "aim", x: Math.cos(i), y: 1 });
        if (i % 40 === 0) act("p1", { type: "aim", x: Math.cos(i), y: -1 });
        state = wait(state, 1);
      }
      return state;
    };
    expect(run()).toEqual(run());
  });
});
