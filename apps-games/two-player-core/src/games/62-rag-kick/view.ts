import { otherSeat, type Seat } from "../../match/seats";
import { canHop, isSwinging, legAngle } from "./avatar";
import { FIELD_W, ROUND_TICKS } from "./constants";
import type { Avatar, AvatarView, Mover, RagState, RagView } from "./types";

const mirrorX = (x: number): number => FIELD_W - x;

/** An avatar in its own seat's frame: p2's field is mirrored so it also plays toward +x. */
const avatarView = (a: Avatar, seat: Seat): AvatarView => ({
  ...a,
  x: seat === "p1" ? a.x : mirrorX(a.x),
  wdir: seat === "p1" ? a.wdir : -a.wdir,
  leg: legAngle(a),
  swinging: isSwinging(a),
  canHop: canHop(a),
});

const ballView = (ball: Mover, seat: Seat): Mover =>
  seat === "p1" ? ball : { ...ball, x: mirrorX(ball.x), vx: -ball.vx };

export const viewOf = (state: RagState, seat: Seat): RagView => ({
  you: seat,
  tick: state.tick,
  left: Math.max(0, ROUND_TICKS - state.tick),
  me: avatarView(state.avatars[seat], seat),
  rival: avatarView(state.avatars[otherSeat(seat)], otherSeat(seat)),
  ball: ballView(state.ball, seat),
  result: state.result,
});
