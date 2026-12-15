import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { bounceWalls, roll, touchPiece } from "./ball";
import {
  BALL_RADIUS,
  CENTER_X,
  CENTER_Y,
  FIELD_START_Y,
  KEEPER_LAG_TICKS,
  KEEPER_RADIUS,
  KEEPER_Y,
  KICKOFF_NUDGE,
  MATCH_TICKS,
  OVERTIME_TICKS,
  PAUSE_TICKS,
  PITCH_HEIGHT,
  PLAYER_RADIUS,
  SUB_DT,
  SUBSTEPS,
} from "./constants";
import { moverFromWorld, moverToWorld, stickToWorld } from "./frame";
import { collideKeeper, collidePlayers, moveField, moveKeeper, steerVelocity } from "./motion";
import type { Mover, SoccerAction, SoccerEvent, SoccerState, SoccerView, Team } from "./types";

const IDLE = { sx: 0, sy: 0 } as const;

const still = (x: number, y: number): Mover => ({ x, y, vx: 0, vy: 0 });

const startTeam = (seat: Seat, stick: { sx: number; sy: number }): Team => ({
  field: moverToWorld(seat, still(CENTER_X, FIELD_START_Y)),
  keeper: moverToWorld(seat, still(CENTER_X, PITCH_HEIGHT - KEEPER_Y)),
  ...stick,
});

/** The kick-off: ball on the spot with a small nudge toward `receiver`, pieces back on their halves. */
const kickoff = (
  state: Pick<SoccerState, "teams">,
  receiver: Seat,
  rng: Rng,
): Pick<SoccerState, "ball" | "teams" | "trail" | "receiver"> => {
  const angle = rng.float(-0.4, 0.4);
  const toward = receiver === "p1" ? 1 : -1;
  return {
    ball: {
      x: CENTER_X,
      y: CENTER_Y,
      vx: Math.sin(angle) * KICKOFF_NUDGE,
      vy: toward * Math.cos(angle) * KICKOFF_NUDGE,
    },
    teams: {
      p1: startTeam("p1", state.teams.p1),
      p2: startTeam("p2", state.teams.p2),
    },
    trail: Array.from({ length: KEEPER_LAG_TICKS }, () => CENTER_X),
    receiver,
  };
};

export const createState = (context: InitContext): SoccerState => ({
  tick: 0,
  ...kickoff(
    { teams: { p1: startTeam("p1", IDLE), p2: startTeam("p2", IDLE) } },
    context.firstSeat,
    context.rng,
  ),
  goals: { p1: 0, p2: 0 },
  clock: MATCH_TICKS,
  overtime: false,
  pause: 0,
  winner: null,
  events: [],
});

export const isLegal = (state: SoccerState, seat: Seat, action: SoccerAction): boolean => {
  if (state.winner !== null || (seat !== "p1" && seat !== "p2")) return false;
  if (action?.seat !== seat) return false;
  if (action.type === "release") return true;
  return action.type === "steer" && Number.isFinite(action.x) && Number.isFinite(action.y);
};

/** The stick, each axis clamped to -1..1 and the length to 1. */
export const clampStick = (x: number, y: number): { x: number; y: number } => {
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  const length = Math.hypot(cx, cy);
  return length > 1 ? { x: cx / length, y: cy / length } : { x: cx, y: cy };
};

/** A thumb moves (own frame, turned into the world here) or lifts. */
export const applyInput = (state: SoccerState, seat: Seat, action: SoccerAction): SoccerState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`108-mini-soccer: ${seat} sent an input the rules refuse`);
  }
  const own = action.type === "release" ? { x: 0, y: 0 } : clampStick(action.x, action.y);
  const stick = stickToWorld(seat, own.x, own.y);
  const team = state.teams[seat];
  return {
    ...state,
    teams: { ...state.teams, [seat]: { ...team, sx: stick.x, sy: stick.y } },
  };
};

/** One substep of the pieces: players and keepers move and bump, then the ball meets everything. */
const substep = (
  teams: PerSeat<Team>,
  ball: Mover,
  keeperAt: number,
  events: Set<SoccerEvent>,
): { teams: PerSeat<Team>; ball: Mover } => {
  let fields = { p1: moveField(teams.p1.field), p2: moveField(teams.p2.field) };
  const keepers = {
    p1: moveKeeper(teams.p1.keeper, keeperAt),
    p2: moveKeeper(teams.p2.keeper, keeperAt),
  };
  [fields.p1, fields.p2] = collidePlayers(fields.p1, fields.p2);
  for (const seat of SEATS) {
    fields = { ...fields, [seat]: collideKeeper(fields[seat], keepers.p1) };
    fields = { ...fields, [seat]: collideKeeper(fields[seat], keepers.p2) };
  }
  let next = ball;
  next = { ...next, x: next.x + next.vx * SUB_DT, y: next.y + next.vy * SUB_DT };
  for (const seat of SEATS) {
    const kicked = touchPiece(next, fields[seat], PLAYER_RADIUS, true);
    next = kicked.ball;
    if (kicked.hit) events.add("kick");
    const blocked = touchPiece(next, keepers[seat], KEEPER_RADIUS, false);
    next = blocked.ball;
    if (blocked.hit) events.add("kick");
  }
  const walled = bounceWalls(next);
  if (walled.hit) events.add("wall");
  return {
    teams: {
      p1: { ...teams.p1, field: fields.p1, keeper: keepers.p1 },
      p2: { ...teams.p2, field: fields.p2, keeper: keepers.p2 },
    },
    ball: walled.ball,
  };
};

/** Who scored, if the whole ball is past a goal line. */
const scorerOf = (ball: Mover): Seat | null => {
  if (ball.y - BALL_RADIUS > PITCH_HEIGHT) return "p2";
  if (ball.y + BALL_RADIUS < 0) return "p1";
  return null;
};

const decide = (goals: PerSeat<number>): Seat | "draw" => {
  if (goals.p1 === goals.p2) return "draw";
  return goals.p1 > goals.p2 ? "p1" : "p2";
};

/** One fixed step: the pause or play, goals, and the clock with its golden-goal extra time. */
export const stepState = (state: SoccerState, context: { rng: Rng }): SoccerState => {
  const tick = state.tick + 1;
  if (state.winner !== null) return { ...state, tick, events: [] };
  if (state.pause > 0) {
    const pause = state.pause - 1;
    if (pause > 0) return { ...state, tick, pause, events: [] };
    return {
      ...state,
      ...kickoff(state, state.receiver, context.rng),
      tick,
      pause: 0,
      events: ["whistle"],
    };
  }
  const events = new Set<SoccerEvent>();
  const fieldStick = (seat: Seat): Mover => {
    const team = state.teams[seat];
    return steerVelocity(team.field, team.sx, team.sy);
  };
  let teams: PerSeat<Team> = {
    p1: { ...state.teams.p1, field: fieldStick("p1") },
    p2: { ...state.teams.p2, field: fieldStick("p2") },
  };
  let ball = state.ball;
  const keeperAt = state.trail[0] ?? CENTER_X;
  for (let i = 0; i < SUBSTEPS; i += 1) ({ teams, ball } = substep(teams, ball, keeperAt, events));
  ball = roll(ball);
  const trail = [...state.trail.slice(1), ball.x];
  let { goals, pause, overtime, clock, receiver } = state;
  let winner: SoccerState["winner"] = null;
  clock -= 1;
  const scorer = scorerOf(ball);
  if (scorer !== null) {
    goals = { ...goals, [scorer]: goals[scorer] + 1 };
    receiver = otherSeat(scorer);
    pause = PAUSE_TICKS;
    events.add("goal");
    if (overtime) winner = scorer;
  }
  if (winner === null && clock <= 0) {
    if (overtime || goals.p1 !== goals.p2) winner = decide(goals);
    else {
      overtime = true;
      clock = OVERTIME_TICKS;
    }
  }
  return {
    ...state,
    tick,
    ball,
    teams,
    goals,
    clock,
    overtime,
    pause,
    receiver,
    trail,
    winner,
    events: [...events],
  };
};

export const outcome = (state: SoccerState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const score = (state: SoccerState): PerSeat<number> => state.goals;

export const view = (state: SoccerState, seat: Seat): SoccerView => {
  const rival = otherSeat(seat);
  const own = state.teams[seat];
  const other = state.teams[rival];
  return {
    you: seat,
    tick: state.tick,
    ball: moverFromWorld(seat, state.ball),
    own: { field: moverFromWorld(seat, own.field), keeper: moverFromWorld(seat, own.keeper) },
    rival: { field: moverFromWorld(seat, other.field), keeper: moverFromWorld(seat, other.keeper) },
    goals: { own: state.goals[seat], rival: state.goals[rival] },
    timeLeft: state.clock / 60,
    overtime: state.overtime,
    paused: state.pause > 0,
    ended: state.winner !== null,
    events: state.events,
  };
};
