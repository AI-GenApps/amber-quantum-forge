import type { Bot } from "../../bot/types";
import type { GameCore } from "../../match/types";
import { apply, initialState, isLegal, outcome, step } from "./rules";
import type { PuttAction, PuttConfig, PuttState, PuttView } from "./types";
import { scoreOf, view } from "./view";

/** A handful of representative actions for a seat, for tests: aim samples and the controls. */
const legalActions = (state: PuttState, seat: "p1" | "p2"): readonly PuttAction[] => {
  const aims: PuttAction[] = [-1, 0, 1].flatMap((dx) =>
    [-1, 1].map((dy): PuttAction => ({ type: "aim", dx: dx * 30, dy: dy * 30 })),
  );
  const controls: PuttAction[] = [{ type: "hold" }, { type: "release" }, { type: "cancel" }];
  return [...aims, ...controls].filter((action) => isLegal(state, seat, action));
};

/**
 * The putt-family core for a configuration: one engine, three games. `kind` is real-time because
 * balls fly and roll on fixed steps; `actor` is the seat whose turn it is.
 */
export const createPuttCore = (
  config: PuttConfig,
  bot: Bot<PuttView, PuttAction | null>,
): GameCore<PuttState, PuttAction, PuttView> => ({
  id: config.id,
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot,
  init: (context) => initialState(config, context),
  actor: (state) => (state.stage === "over" ? null : state.turn),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  legalActions,
  outcome,
  score: scoreOf,
  view,
});
