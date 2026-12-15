import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  CALM_SPEED,
  CALM_STEPS,
  FALL_Y,
  HOVER_GAP,
  HOVER_MAX_X,
  HOVER_MIN_X,
  PIECE_CAP,
  SETTLE_CAP_STEPS,
  SLIDE_SPEED,
  TURN_ANGLE_STEPS,
  TURN_STEPS,
  WORLD_WIDTH,
} from "./constants";
import { towerTop } from "./geometry";
import { HULLS } from "./hulls";
import { hullAt } from "./sequence";
import { stepPieces } from "./solver";
import type {
  Hover,
  Piece,
  StackAction,
  StackConfig,
  StackEvent,
  StackState,
  StackView,
} from "./types";

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** The next piece, hovering at the middle above the tower. */
const dealHover = (state: Pick<StackState, "dealt" | "sequence" | "pieces">): Hover => {
  const hull = hullAt(state.sequence, state.dealt);
  const y = towerTop(state.pieces) - HOVER_GAP - HULLS[hull].reach;
  return { hull, x: WORLD_WIDTH / 2, y, targetX: WORLD_WIDTH / 2, turns: 0 };
};

export const createState = (config: StackConfig, { rng, firstSeat }: InitContext): StackState => {
  const base = {
    pieces: [],
    dealt: 0,
    sequence: (rng.int(0x7fffffff) ^ config.seedSalt) >>> 0,
  };
  return {
    tick: 0,
    phase: "turn",
    active: firstSeat,
    pieces: base.pieces,
    hover: dealHover(base),
    dealt: 1,
    sequence: base.sequence,
    turnSteps: 0,
    settleSteps: 0,
    calmSteps: 0,
    dropped: { p1: 0, p2: 0 },
    lastDropper: null,
    impulses: {},
    loser: null,
    capped: false,
    events: [],
  };
};

export const actor = (state: StackState): Seat | null =>
  state.phase === "turn" ? state.active : null;

export const isLegal = (state: StackState, seat: Seat, action: StackAction): boolean => {
  if (state.phase !== "turn" || state.hover === null || seat !== state.active) return false;
  switch (action?.type) {
    case "slide":
      return Number.isFinite(action.x);
    case "rotate":
    case "drop":
      return true;
    default:
      return false;
  }
};

const dropHover = (state: StackState): StackState => {
  const hover = state.hover as Hover;
  const piece: Piece = {
    id: state.dealt - 1,
    hull: hover.hull,
    owner: state.active,
    x: hover.x,
    y: hover.y,
    angle: (hover.turns * 2 * Math.PI) / TURN_ANGLE_STEPS,
    vx: 0,
    vy: 0,
    w: 0,
  };
  return {
    ...state,
    phase: "settle",
    hover: null,
    pieces: [...state.pieces, piece],
    settleSteps: 0,
    calmSteps: 0,
    lastDropper: state.active,
    dropped: { ...state.dropped, [state.active]: state.dropped[state.active] + 1 },
    events: [...state.events, "drop"],
  };
};

export const apply = (state: StackState, seat: Seat, action: StackAction): StackState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`stack: ${seat} sent an input the rules refuse`);
  }
  const hover = state.hover as Hover;
  if (action.type === "slide") {
    const targetX = clamp(action.x, HOVER_MIN_X, HOVER_MAX_X);
    return { ...state, hover: { ...hover, targetX }, events: [...state.events, "slide"] };
  }
  if (action.type === "rotate") {
    const turns = (hover.turns + 1) % TURN_ANGLE_STEPS;
    return { ...state, hover: { ...hover, turns }, events: [...state.events, "rotate"] };
  }
  return dropHover(state);
};

const isCalm = (pieces: readonly Piece[]): boolean =>
  pieces.every((p) => {
    const reach = HULLS[p.hull].reach;
    return Math.hypot(p.vx, p.vy) < CALM_SPEED && Math.abs(p.w) * reach < CALM_SPEED;
  });

/** The settle is over: hand the turn to the other seat, or call the cap. */
const endSettle = (state: StackState): StackState => {
  if (state.pieces.length >= PIECE_CAP) {
    return { ...state, phase: "done", capped: true, events: [...state.events, "cap"] };
  }
  const next = {
    ...state,
    phase: "turn" as const,
    active: otherSeat(state.active),
    turnSteps: 0,
    dealt: state.dealt + 1,
    events: [...state.events, "land" as StackEvent],
  };
  return { ...next, hover: dealHover(state) };
};

/** One fixed step: the hover slides, the pieces fall and settle, a fall ends the round. */
export const step = (state: StackState): StackState => {
  const tick = state.tick + 1;
  if (state.phase === "done") return { ...state, tick, events: [] };
  let current: StackState = { ...state, tick, events: [] };
  if (current.hover !== null) {
    const hover = current.hover;
    const reach = SLIDE_SPEED / 60;
    const x = hover.x + clamp(hover.targetX - hover.x, -reach, reach);
    current = { ...current, hover: { ...hover, x }, turnSteps: current.turnSteps + 1 };
    if (current.turnSteps >= TURN_STEPS) current = dropHover(current);
  }
  const stepped = stepPieces(current.pieces, current.impulses);
  const pieces = stepped.pieces;
  current = { ...current, pieces, impulses: stepped.impulses };
  if (pieces.some((p) => p.y > FALL_Y)) {
    const loser = current.lastDropper ?? current.active;
    return { ...current, phase: "done", loser, events: [...current.events, "fall"] };
  }
  if (current.phase !== "settle") return current;
  const calmSteps = isCalm(pieces) ? current.calmSteps + 1 : 0;
  const settleSteps = current.settleSteps + 1;
  current = { ...current, calmSteps, settleSteps };
  return calmSteps >= CALM_STEPS || settleSteps >= SETTLE_CAP_STEPS ? endSettle(current) : current;
};

export const outcome = (state: StackState): RoundOutcome | null => {
  if (state.loser !== null) return { winner: otherSeat(state.loser) };
  return state.capped ? { winner: "draw" } : null;
};

/** In-round standing: pieces each seat has placed. */
export const score = (state: StackState) => state.dropped;

export const view = (state: StackState, seat: Seat): StackView => ({
  you: seat,
  tick: state.tick,
  phase: state.phase,
  active: state.active,
  pieces: state.pieces,
  hover: state.hover,
  next: hullAt(state.sequence, state.dealt),
  turn: state.dealt,
  turnLeft: state.phase === "turn" ? TURN_STEPS - state.turnSteps : 0,
  dropped: state.dropped,
  top: towerTop(state.pieces),
  loser: state.loser,
  capped: state.capped,
  events: state.events,
});

/** Rotate, drop, and a slide to nine evenly spaced spots: what a player could do now. */
export const legalActions = (state: StackState, seat: Seat): readonly StackAction[] => {
  if (!isLegal(state, seat, { type: "drop" })) return [];
  const slides = Array.from(
    { length: 9 },
    (_, i): StackAction => ({
      type: "slide",
      x: HOVER_MIN_X + ((HOVER_MAX_X - HOVER_MIN_X) * i) / 8,
    }),
  );
  return [{ type: "rotate" }, { type: "drop" }, ...slides];
};
