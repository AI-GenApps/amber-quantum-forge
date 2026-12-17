import { otherSeat } from "../../match/seats";
import { nextCoin } from "./coins";
import {
  CATCH_R,
  COIN_PICK_R,
  COIN_RESPAWN_TICKS,
  CONE_HALF,
  CONE_LEN,
  COP_R,
  COP_SPEED,
  LEG_TICKS,
  ROBBER_R,
  ROBBER_SLOWED,
  ROBBER_SPEED,
  STICK_DEAD,
  SWAP_TICKS,
  TURN_PER_STEP,
} from "./constants";
import { bank, legStart, record, winnerOf } from "./legs";
import { distance, inCone, moveActor, turnToward } from "./motion";
import type { ChaseState, Mover, Vec } from "./types";

const mover = (to: Vec, dir: Vec, speed: number): Mover => ({
  x: to.x,
  y: to.y,
  vx: dir.x * speed,
  vy: dir.y * speed,
});

/** Replacement coins whose wait is over appear; one that finds no free spot tries again next step. */
const replaceCoins = (state: ChaseState, coins: readonly Vec[], robber: Vec, cop: Vec) => {
  const waiting = state.respawn.map((t) => t - 1);
  let respawn = waiting.filter((t) => t > 0);
  let placed = [...coins];
  let cursor = state.cursor;
  for (let i = 0; i < waiting.length - respawn.length; i += 1) {
    const next = nextCoin(state.sequence, cursor, placed, [robber, cop]);
    if (next === null) respawn = [...respawn, 0];
    else {
      placed = [...placed, next.coin];
      cursor = next.cursor;
    }
  }
  return { coins: placed, respawn, cursor };
};

/** Closes a leg: bank its coins, then pause for the swap or finish the match. */
const endLeg = (state: ChaseState, caught: boolean): ChaseState => {
  const legs = [...state.legs, record(state, caught)];
  const totals = bank(state.totals, state.robberSeat, state.legCoins, caught);
  if (state.leg === 2) {
    return { ...state, legs, totals, phase: "done", result: winnerOf(totals) };
  }
  return { ...state, legs, totals, phase: "swap", swapLeft: SWAP_TICKS };
};

const stepRun = (state: ChaseState): ChaseState => {
  const copSeat = otherSeat(state.robberSeat);
  const robberStick = state.sticks[state.robberSeat];
  const copStick = state.sticks[copSeat];
  const slowed = inCone(state.cop, state.aim, state.robber, CONE_HALF, CONE_LEN);
  const robberSpeed = slowed ? ROBBER_SLOWED : ROBBER_SPEED;
  const robberAt = moveActor(state.robber, robberStick, robberSpeed, ROBBER_R);
  const copAt = moveActor(state.cop, copStick, COP_SPEED, COP_R);
  const turning = Math.hypot(copStick.x, copStick.y) > STICK_DEAD;
  const aim = turning
    ? turnToward(state.aim, Math.atan2(copStick.y, copStick.x), TURN_PER_STEP)
    : state.aim;

  const picked = state.coins.filter((c) => distance(c, robberAt) < COIN_PICK_R);
  const left = state.coins.filter((c) => distance(c, robberAt) >= COIN_PICK_R);
  const afterPick = {
    ...state,
    respawn: [...state.respawn, ...picked.map(() => COIN_RESPAWN_TICKS)],
  };
  const floor = replaceCoins(afterPick, left, robberAt, copAt);
  const next: ChaseState = {
    ...state,
    tick: state.tick + 1,
    legTick: state.legTick + 1,
    robber: mover(robberAt, robberStick, robberSpeed),
    cop: mover(copAt, copStick, COP_SPEED),
    aim,
    coins: floor.coins,
    respawn: floor.respawn,
    cursor: floor.cursor,
    legCoins: state.legCoins + picked.length,
  };
  if (distance(robberAt, copAt) < CATCH_R) return endLeg(next, true);
  return next.legTick >= LEG_TICKS ? endLeg(next, false) : next;
};

const stepSwap = (state: ChaseState): ChaseState => {
  const swapLeft = state.swapLeft - 1;
  if (swapLeft > 0) return { ...state, tick: state.tick + 1, swapLeft };
  return {
    ...state,
    ...legStart(state.sequence, otherSeat(state.robberSeat), 2),
    tick: state.tick + 1,
  };
};

/** One fixed step: the run advances actors, light, coins and catches; the swap pause counts down. */
export const stepChase = (state: ChaseState): ChaseState => {
  if (state.phase === "done") return state;
  return state.phase === "swap" ? stepSwap(state) : stepRun(state);
};
