import type { Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";
import { createRagBot } from "./bot";
import { MATCH } from "./constants";
import { applyInput, initialState, isLegalInput, outcomeOf, stepRag } from "./rules";
import type { RagAction, RagState, RagView } from "./types";
import { viewOf } from "./view";

export { createRagBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 62. */
export const metadata = {
  id: 62,
  slug: "rag-kick",
  name: "Rag Kick",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Both hops, when the seat's avatar is ready. */
const legalActions = (state: RagState, seat: Seat): readonly RagAction[] =>
  ([1, -1] as const)
    .map((dir): RagAction => ({ type: "hop", dir }))
    .filter((action) => isLegalInput(state, seat, action));

/**
 * Hop to hit the ball with a foot, knee or head and lift it over the low wall at the rival's end.
 * Every goal is a round: first to 3 wins, at most 5 rounds. A round with no goal in 40 s is drawn.
 */
export const core: GameCore<RagState, RagAction, RagView> = {
  id: "62-rag-kick",
  kind: "realtime",
  match: MATCH,
  bot: createRagBot(),
  init: initialState,
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalInput,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: (state, { rng }) => stepRag(state, rng),
  legalActions,
  outcome: outcomeOf,
  score: (state) => ({
    p1: state.result === "p1" ? 1 : 0,
    p2: state.result === "p2" ? 1 : 0,
  }),
  view: viewOf,
};

export const ragKickCore = core;
export const ragKickMetadata = metadata;
