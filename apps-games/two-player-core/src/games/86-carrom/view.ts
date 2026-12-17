import type { Point } from "../../input/geometry";
import { clamp } from "../../kits/aim/aim";
import type { Seat } from "../../match/seats";
import { PUCKS_PER_SEAT, PULL_MAX, PULL_MIN, SIZE, STRIKER_RADIUS } from "./constants";
import { turnPoint, turnVector } from "./frame";
import { fractionOf } from "./rules";
import { downCount } from "./strike";
import { radiusOf } from "./table";
import type { CarromState, CarromView, HeldView, Piece } from "./types";

const velocityIn = (seat: Seat, body: { vx: number; vy: number }): { vx: number; vy: number } => {
  const v = turnVector(seat, { x: body.vx, y: body.vy });
  return { vx: v.x, vy: v.y };
};

/** The longest aim line (units); it stops sooner at the first contact. */
const LINE_MAX = 100;

/** Distance along a unit ray from `from` to the first piece it touches or the first cushion, whichever is nearer. */
const firstContact = (from: Point, dir: Point, pieces: readonly Piece[]): number => {
  let best = LINE_MAX;
  for (const p of pieces) {
    if (p.down) continue;
    const reach = STRIKER_RADIUS + radiusOf(p);
    const ox = p.x - from.x;
    const oy = p.y - from.y;
    const along = ox * dir.x + oy * dir.y;
    if (along <= 0) continue;
    const miss2 = ox * ox + oy * oy - along * along;
    if (miss2 >= reach * reach) continue;
    best = Math.min(best, along - Math.sqrt(reach * reach - miss2));
  }
  const edge = (pos: number, d: number, lo: number, hi: number): number =>
    d > 0 ? (hi - pos) / d : d < 0 ? (lo - pos) / d : Number.POSITIVE_INFINITY;
  const wall = Math.min(
    edge(from.x, dir.x, STRIKER_RADIUS, SIZE - STRIKER_RADIUS),
    edge(from.y, dir.y, STRIKER_RADIUS, SIZE - STRIKER_RADIUS),
  );
  return Math.max(0, Math.min(best, wall));
};

const heldView = (state: CarromState, seat: Seat): HeldView | null => {
  const { held, striker } = state;
  if (held === null || striker === null || state.turn !== seat || state.stage !== "aim") {
    return null;
  }
  const pull = turnVector(seat, held);
  const length = Math.hypot(held.x, held.y);
  const from = turnPoint(seat, striker);
  const armed = length >= PULL_MIN;
  const dir = armed ? { x: held.x / length, y: held.y / length } : { x: 0, y: 0 };
  // The strike flies opposite to the pull, in the world frame.
  const reach = armed ? firstContact(striker, { x: -dir.x, y: -dir.y }, state.pieces) : 0;
  const to = turnPoint(seat, {
    x: striker.x - dir.x * reach,
    y: striker.y - dir.y * reach,
  });
  return {
    dx: pull.x,
    dy: pull.y,
    power: clamp(length / PULL_MAX, 0, 1),
    armed,
    line: [from, to],
  };
};

export const view = (state: CarromState, seat: Seat): CarromView => {
  const down = { p1: downCount(state.pieces, "p1"), p2: downCount(state.pieces, "p2") };
  const world = state.striker;
  const place = world === null ? 0.5 : fractionOf(world.x);
  return {
    you: seat,
    turn: state.turn,
    yourTurn: state.turn === seat && state.stage !== "over" && state.stage !== "beat",
    stage: state.stage,
    tick: state.tick,
    stageAge: state.tick - state.stageTick,
    strikeNo: state.strikes.p1 + state.strikes.p2,
    strikes: state.strikes,
    pieces: state.pieces.map((p) => ({
      id: p.id,
      kind: p.kind,
      own: p.owner === seat,
      ...turnPoint(seat, p),
      ...velocityIn(seat, p),
      down: p.down,
    })),
    down,
    left: { p1: PUCKS_PER_SEAT - down.p1, p2: PUCKS_PER_SEAT - down.p2 },
    queen: state.queen,
    striker: world === null ? null : { ...turnPoint(seat, world), ...velocityIn(seat, world) },
    slide: seat === "p1" ? place : 1 - place,
    held: heldView(state, seat),
    last: state.last,
    winner: state.winner,
    draw: state.draw,
  };
};
