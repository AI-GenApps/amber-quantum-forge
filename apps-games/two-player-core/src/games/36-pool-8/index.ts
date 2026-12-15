import type { GameCore } from "../../match/types";
import { createPoolBot } from "./bot";
import { MATCH } from "./constants";
import { apply, initialState, isLegal, outcome } from "./rules";
import { ballsLeft } from "./shot";
import { step } from "./step";
import type { PoolAction, PoolState, PoolView } from "./types";
import { view } from "./view";

export * from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 36. */
export const metadata = {
  id: 36,
  slug: "pool-8",
  name: "Pool 8",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** The cue ball in hand (placed anywhere free), then a few aim pulls: what a player could send. */
const legalActions = (state: PoolState, seat: "p1" | "p2"): readonly PoolAction[] => {
  const all: PoolAction[] = [{ type: "release" }, { type: "cancel" }];
  if (state.stage === "place")
    all.push({ type: "place", x: 50, y: 140 }, { type: "place", x: 30, y: 120 });
  for (const dx of [-30, 0, 30]) all.push({ type: "aim", dx, dy: 24 });
  return all.filter((action) => isLegal(state, seat, action));
};

/**
 * Realtime because the balls roll on steps; `actor` is the seat to shoot. Pot your seven balls
 * (seat 1 coral, seat 2 blue), then the black. One scoring match decides it.
 */
export const core: GameCore<PoolState, PoolAction, PoolView> = {
  id: "36-pool-8",
  kind: "realtime",
  match: MATCH,
  bot: createPoolBot(),
  init: initialState,
  actor: (state) => (state.stage === "over" ? null : state.turn),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  legalActions,
  outcome,
  score: (state) => ({ p1: ballsLeft(state.balls, "p1"), p2: ballsLeft(state.balls, "p2") }),
  view,
};

export const pool8Core = core;
export const pool8Metadata = metadata;
