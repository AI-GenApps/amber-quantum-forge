import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { ownerOf, turnPoint, turnVector } from "./frame";
import { cueOf, pullPower } from "./rules";
import { ballsLeft, legalFirstIds } from "./shot";
import { rayHit } from "./table";
import type { AimView, Ball, BallGroup, BallView, PoolState, PoolView } from "./types";

/** The aim line stops at the first ball it would touch, or at the cushion. */
const LINE_MAX = 120;

const groupOf = (id: number, seat: Seat): BallGroup => {
  const owner = ownerOf(id);
  if (owner === "cue" || owner === "black") return owner;
  return owner === seat ? "own" : "rival";
};

const aimView = (state: PoolState, seat: Seat): AimView | null => {
  const held = state.held;
  if (held === null || state.turn !== seat || state.stage !== "aim") return null;
  const { power, armed } = pullPower(held);
  const cue = cueOf(state.balls);
  const length = Math.hypot(held.x, held.y);
  const pull = turnVector(seat, held);
  const from = turnPoint(seat, cue);
  if (length === 0) return { dx: 0, dy: 0, power, armed, line: [from, from], contact: null };
  const ux = -held.x / length;
  const uy = -held.y / length;
  const hit = rayHit(state.balls, cue.x, cue.y, ux, uy);
  const reach = Math.min(hit.distance, LINE_MAX);
  const to: Point = turnPoint(seat, { x: cue.x + ux * reach, y: cue.y + uy * reach });
  return { dx: pull.x, dy: pull.y, power, armed, line: [from, to], contact: hit.ball };
};

const ballView = (ball: Ball, seat: Seat): BallView => {
  const velocity = turnVector(seat, { x: ball.vx, y: ball.vy });
  return {
    id: ball.id,
    group: groupOf(ball.id, seat),
    ...turnPoint(seat, ball),
    vx: velocity.x,
    vy: velocity.y,
    potted: ball.potted,
  };
};

export const view = (state: PoolState, seat: Seat): PoolView => ({
  you: seat,
  turn: state.turn,
  yourTurn: state.turn === seat && state.stage !== "over",
  stage: state.stage,
  tick: state.tick,
  stageAge: state.tick - state.stageTick,
  shotNo: state.shots.p1 + state.shots.p2,
  inHand: state.inHand,
  balls: state.balls.map((ball) => ballView(ball, seat)),
  left: { p1: ballsLeft(state.balls, "p1"), p2: ballsLeft(state.balls, "p2") },
  legalFirst: legalFirstIds(state.balls, seat),
  aim: aimView(state, seat),
  last: state.last,
  winner: state.winner,
  draw: state.draw,
  ending: state.ending,
});
