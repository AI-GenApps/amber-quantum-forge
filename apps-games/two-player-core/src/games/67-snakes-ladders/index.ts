import type { GameCore } from "../../match/types";
import { BOT_THINK_TICKS, snakesBot } from "./bot";
import { apply, initialState, isLegal, outcome, view } from "./rules";
import type { SnakesAction, SnakesState, SnakesView } from "./types";

export * from "./board";
export * from "./bot";
export * from "./rules";
export * from "./types";

export const meta = {
  id: 67,
  slug: "snakes-ladders",
  name: "Snakes & Ladders",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

export const snakesLaddersCore: GameCore<SnakesState, SnakesAction, SnakesView> = {
  id: "67-snakes-ladders",
  kind: "turn",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: snakesBot,
  botThinkTicks: BOT_THINK_TICKS,
  init: ({ firstSeat }) => initialState(firstSeat),
  actor: (state) => (state.winner === null ? state.turn : null),
  isLegal,
  apply: (state, seat, _action, { rng }) => apply(state, seat, rng),
  legalActions: (state, seat) => (isLegal(state, seat, { type: "roll" }) ? [{ type: "roll" }] : []),
  outcome,
  score: (state) => state.tokens,
  view,
};

export const core = snakesLaddersCore;
export default snakesLaddersCore;
