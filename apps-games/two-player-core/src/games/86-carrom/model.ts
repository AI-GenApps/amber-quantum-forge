import type { Rng } from "@web-games/kit";
import { otherSeat, type Seat } from "../../match/seats";
import { POCKETS, SIZE } from "./constants";
import { baselineY } from "./layout";
import { launchFromPull } from "./rules";
import { finishStrike } from "./strike";
import { rollOut, type SimOptions } from "./table";
import type { CarromState, CarromView, Piece } from "./types";

/**
 * What a bot knows, as a game state in its own frame: it is seat 1 and strikes up from the bottom.
 * Own pucks belong to "p1" and the rival's to "p2", whichever real seat the bot sits in.
 */
export const modelFromView = (view: CarromView): CarromState => {
  const rival = otherSeat(view.you);
  const mine = (seat: Seat | null): Seat | null =>
    seat === null ? null : seat === view.you ? "p1" : "p2";
  const pieces: Piece[] = view.pieces.map((p) => ({
    id: p.id,
    kind: p.kind,
    owner: p.kind === "queen" ? null : p.own ? "p1" : "p2",
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
    down: p.down,
  }));
  return {
    tick: 0,
    turn: "p1",
    stage: "aim",
    stageTick: 0,
    pieces,
    striker: view.striker === null ? null : { x: view.striker.x, y: view.striker.y, vx: 0, vy: 0 },
    held: null,
    queen: { status: view.queen.status, by: mine(view.queen.by) },
    strikes: { p1: view.strikes[view.you], p2: view.strikes[rival] },
    potted: [],
    strikerDown: false,
    last: null,
    winner: null,
    draw: false,
  };
};

/** The same position seen by the rival: the board turned half a turn and the two seats swapped. */
export const mirrorModel = (state: CarromState): CarromState => {
  const swap = (seat: Seat | null): Seat | null => (seat === null ? null : otherSeat(seat));
  return {
    ...state,
    turn: "p1",
    stage: "aim",
    striker: null,
    held: null,
    pieces: state.pieces.map((p) => ({
      ...p,
      owner: swap(p.owner),
      x: SIZE - p.x,
      y: SIZE - p.y,
    })),
    queen: { status: state.queen.status, by: swap(state.queen.by) },
    strikes: { p1: state.strikes.p2, p2: state.strikes.p1 },
    potted: [],
    strikerDown: false,
  };
};

/** Plays a strike from the model's position on a copy and returns the position the rules leave. */
export const playShot = (
  model: CarromState,
  x: number,
  dx: number,
  dy: number,
  rng: Rng,
  sim: SimOptions,
  maxTicks: number,
): CarromState => {
  const launch = launchFromPull(dx, dy);
  if (launch === null) return finishStrike({ ...model, stage: "roll", striker: null }, true);
  const striker = { x, y: baselineY("p1"), vx: launch.vx, vy: launch.vy };
  const rolled = rollOut(model.pieces, striker, rng, maxTicks, sim);
  return finishStrike({
    ...model,
    stage: "roll",
    pieces: rolled.pieces,
    striker: null,
    potted: rolled.potted,
    strikerDown: rolled.strikerDown,
  });
};

/** Distance from a point to the nearest pocket. */
export const pocketDistance = (p: { x: number; y: number }): number =>
  Math.min(...POCKETS.map((pocket) => Math.hypot(p.x - pocket.x, p.y - pocket.y)));
