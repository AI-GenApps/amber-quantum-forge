import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { AIM_TICKS } from "./constants";
import { previewDots, pullToAim } from "./flight";
import { frameFor, mirrorPoint, ownBase, rivalBase, xForSeat } from "./terrain";
import type { SnowState, SnowView, ThrowRecord, ThrowView } from "./types";

/** A point worked out in the thrower's frame, as `seat` sees it: seat 2 sees seat 1's throws turned around. */
const asSeen = (point: Point, thrower: Seat, seat: Seat): Point =>
  thrower === seat ? point : mirrorPoint(point);

const throwView = (record: ThrowRecord | null, seat: Seat): ThrowView | null =>
  record === null
    ? null
    : {
        byYou: record.seat === seat,
        end: record.end,
        landing: asSeen(record.landing, record.seat, seat),
        angle: record.angle,
        power: record.power,
        damage: record.damage,
        selfDamage: record.selfDamage,
      };

export const view = (state: SnowState, seat: Seat): SnowView => {
  const frame = frameFor(state, seat);
  const yourTurn = state.turn === seat && state.stage !== "over";
  const aiming = yourTurn && state.stage === "aim";
  const pull = aiming ? state.pull : null;
  const aim = pull === null ? null : pullToAim(pull);
  const ball = state.ball;
  return {
    you: seat,
    turn: state.turn,
    yourTurn,
    stage: state.stage,
    tick: state.tick,
    stageAge: state.tick - state.stageTick,
    aimLeft: state.stage === "aim" ? Math.max(0, AIM_TICKS - (state.tick - state.stageTick)) : 0,
    throwNo: state.throws.p1 + state.throws.p2,
    throws: state.throws,
    health: state.health,
    frame,
    own: ownBase(frame),
    rival: rivalBase(frame),
    pull,
    aim,
    preview: aim === null ? [] : previewDots(frame, aim),
    ball: ball === null ? null : asSeen(ball.shell.pos, ball.seat, seat),
    trail: ball === null ? [] : ball.trail.map((p) => asSeen(p, ball.seat, seat)),
    marks: state.marks.map((mark) => ({
      x: xForSeat(mark.x, seat),
      y: mark.y,
      byYou: mark.seat === seat,
    })),
    last: throwView(state.last, seat),
    lastOwn: throwView(state.lastBy[seat], seat),
    winner: state.winner,
    draw: state.draw,
  };
};
