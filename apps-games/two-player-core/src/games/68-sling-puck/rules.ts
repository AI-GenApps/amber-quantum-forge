import { clamp, dragToAim } from "../../kits/aim/aim";
import type { Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  HEIGHT,
  LAUNCH_SPEED,
  MID,
  MID_MARGIN,
  PUCKS_PER_SEAT,
  PULL_MAX,
  PULL_MIN,
  WIDTH,
} from "./constants";
import { turnVector } from "./frame";
import type { Held, Puck, SlingAction, SlingState } from "./types";

/**
 * Seat 1's four pucks in its own frame: one in each cell of a 2 by 2 grid below the midline, each
 * nudged by the seeded generator. Cells are far enough apart that no nudge brings two pucks
 * within 14 units or any puck within 14 units of the midline.
 */
const scatter = (rng: InitContext["rng"]): { x: number; y: number }[] => {
  const cells = [
    [30, 114.75],
    [70, 114.75],
    [30, 146.25],
    [70, 146.25],
  ] as const;
  return cells.map(([x, y]) => ({ x: x + rng.float(-9, 9), y: y + rng.float(-7.5, 7.5) }));
};

export const initialState = ({ rng, firstSeat }: InitContext): SlingState => {
  const own = scatter(rng);
  const pucks: Puck[] = [
    ...own.map((p, i) => ({ id: i, owner: "p1" as const, ...p, vx: 0, vy: 0 })),
    ...own.map((p, i) => ({
      id: PUCKS_PER_SEAT + i,
      owner: "p2" as const,
      x: WIDTH - p.x,
      y: HEIGHT - p.y,
      vx: 0,
      vy: 0,
    })),
  ];
  return {
    tick: 0,
    turn: firstSeat,
    stage: "aim",
    stageTick: 0,
    pucks,
    flicks: { p1: 0, p2: 0 },
    held: null,
    last: null,
    winner: null,
    draw: false,
  };
};

/** The owner's puck is across when its centre is past the midline on the rival's half. */
export const isAcross = (puck: Pick<Puck, "owner" | "y">): boolean =>
  puck.owner === "p1" ? puck.y < MID - MID_MARGIN : puck.y > MID + MID_MARGIN;

export const acrossCount = (pucks: readonly Puck[], seat: Seat): number =>
  pucks.filter((puck) => puck.owner === seat && isAcross(puck)).length;

export interface Launch {
  /** 0 to 1 */
  readonly power: number;
  readonly vx: number;
  readonly vy: number;
}

/** The launch for a pull vector in one frame: opposite to the pull, power from its length. Null under 8. */
export const launchFromPull = (dx: number, dy: number): Launch | null => {
  const aim = dragToAim(
    { x: 0, y: 0 },
    { x: dx, y: dy },
    {
      maxPull: PULL_MAX,
      minPull: PULL_MIN,
      limits: { minAngle: -Math.PI, maxAngle: Math.PI },
    },
  );
  if (!aim.armed) return null;
  const length = Math.hypot(dx, dy);
  const speed = LAUNCH_SPEED * clamp(length / PULL_MAX, 0, 1);
  return { power: aim.power, vx: (-dx / length) * speed, vy: (-dy / length) * speed };
};

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const isLegal = (state: SlingState, seat: Seat, action: SlingAction): boolean => {
  if (state.stage !== "aim" || seat !== state.turn) return false;
  if (action?.type === "release" || action?.type === "cancel") return true;
  if (action?.type !== "aim") return false;
  const puck = state.pucks[action.puck];
  return (
    Number.isInteger(action.puck) && puck?.owner === seat && finite(action.dx) && finite(action.dy)
  );
};

/** Launches the held pull, or drops it when it is too short. */
export const launch = (state: SlingState, held: Held | null): SlingState => {
  const pull = held === null ? null : launchFromPull(held.dx, held.dy);
  if (held === null || pull === null) return { ...state, held: null };
  const seat = state.turn;
  return {
    ...state,
    stage: "slide",
    stageTick: state.tick,
    held: null,
    flicks: { ...state.flicks, [seat]: state.flicks[seat] + 1 },
    pucks: state.pucks.map((p) => (p.id === held.puck ? { ...p, vx: pull.vx, vy: pull.vy } : p)),
    last: { seat, puck: held.puck, power: pull.power, skipped: false },
  };
};

export const apply = (state: SlingState, seat: Seat, action: SlingAction): SlingState => {
  if (!isLegal(state, seat, action)) throw new Error("sling puck: that input is not legal now");
  if (action.type === "cancel") return { ...state, held: null };
  if (action.type === "release") return launch(state, state.held);
  const pull = turnVector(seat, { x: action.dx, y: action.dy });
  return { ...state, held: { puck: action.puck, dx: pull.x, dy: pull.y } };
};

export const outcome = (state: SlingState): RoundOutcome | null => {
  if (state.winner !== null) return { winner: state.winner };
  return state.draw ? { winner: "draw" } : null;
};
