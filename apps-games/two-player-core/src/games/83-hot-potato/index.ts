import { createPotatoBot } from "./bot";
import { ROUND_END_TICKS } from "./config";
import { apply, initialState, isLegal, legalActions, outcome, step, view } from "./rules";
import type { PotatoCore } from "./types";

export {
  createPotatoBot,
  crossings,
  halfZoneTicks,
  POTATO_BOT_LEVELS,
  type PotatoBotLevel,
  planThrow,
} from "./bot";
export {
  BASE_PERIOD_TICKS,
  BASE_ZONE,
  FLIGHT_TICKS,
  FUMBLE_LOCK_TICKS,
  FUSE_MAX_TICKS,
  FUSE_MIN_TICKS,
  MIN_PERIOD_TICKS,
  MIN_ZONE,
  ROUND_END_TICKS,
} from "./config";
export {
  inZoneAfter,
  markerPos,
  meterView,
  newMeter,
  periodFor,
  zoneWidthFor,
} from "./meter";
export { heatOf } from "./rules";
export type {
  Flight,
  Heat,
  Meter,
  MeterView,
  PotatoCore,
  PotatoState,
  PotatoView,
  ThrowAction,
} from "./types";

/** Catalog metadata for game 83. */
export const metadata = {
  id: 83,
  slug: "hot-potato",
  name: "Hot Potato",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

export const meta = metadata;

/** A fresh core with its own bot, so two seats (or two tests) never share a timing plan. */
export const createPotatoCore = (): PotatoCore => ({
  id: "83-hot-potato",
  kind: "realtime",
  match: { roundEndTicks: ROUND_END_TICKS },
  bot: createPotatoBot(),
  init: ({ rng, firstSeat }) => initialState(rng, firstSeat),
  actor: (state) => (state.loser === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  legalActions,
  outcome,
  score: (state) => state.throws,
  view,
});

export const core = createPotatoCore();
