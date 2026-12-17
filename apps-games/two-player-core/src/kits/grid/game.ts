import { createMinimaxBot, type MinimaxOptions, type SearchModel } from "../../bot/minimax";
import type { LevelTable } from "../../bot/types";
import type { PerSeat, Seat } from "../../match/seats";
import type { GameCore, InitContext, MatchConfig } from "../../match/types";

/** Every grid-turn state names the seat to move; the rest is the game's own. */
export interface GridState {
  readonly turn: Seat;
}

/** Grid games have no hidden information: a seat sees the whole state plus who it is. */
export type GridView<S extends GridState> = S & { readonly you: Seat };

/** Value of a won position for the minimax bot. Heuristics must stay well below it. */
export const GRID_WIN_SCORE = 1_000_000;

/**
 * The rules of a grid-turn game, written once as pure functions. `createGridGame` turns them into
 * a `GameCore` for the match runner and a minimax bot that searches the same rules, so the bot can
 * only play moves a player could.
 */
export interface GridGameSpec<S extends GridState, A> {
  /** Stable id, `<number>-<slug>`. */
  readonly id: string;
  readonly match?: Partial<MatchConfig>;
  readonly passDevice?: boolean;
  readonly botThinkTicks?: LevelTable<number>;
  /** Search depth and blunder rate per bot level, and the node budget. */
  readonly minimax?: MinimaxOptions;
  /** A fresh round; `context.firstSeat` moves first. */
  init(context: InitContext): S;
  /** Every legal action for `seat`; it must be empty once the round is decided. */
  legalActions(state: S, seat: Seat): readonly A[];
  /** The next state. It must hand the turn over itself (`turn`), and must not change `state`. */
  play(state: S, seat: Seat, action: A): S;
  /** The winner or "draw" once the round is decided, else null. */
  result(state: S): Seat | "draw" | null;
  /** How good an unfinished position is for `seat`; larger is better, below `GRID_WIN_SCORE`. */
  evaluate?(state: S, seat: Seat): number;
  /** In-round standing for display. */
  score?(state: S): PerSeat<number>;
  /** Identity of an action, for checking legality. Defaults to its JSON text. */
  actionKey?(action: A): string;
}

/** The search model a grid spec gives the minimax bot. Exposed so tests can search directly. */
export const createGridSearchModel = <S extends GridState, A>(
  spec: GridGameSpec<S, A>,
): SearchModel<GridView<S>, A> => ({
  seatOf: (view) => view.you,
  turnOf: (view) => view.turn,
  actions: (view) => spec.legalActions(view, view.turn),
  play: (view, action) => ({ ...spec.play(view, view.turn, action), you: view.you }),
  terminal: (view, seat) => {
    const result = spec.result(view);
    if (result === null) return null;
    if (result === "draw") return 0;
    return result === seat ? GRID_WIN_SCORE : -GRID_WIN_SCORE;
  },
  evaluate: (view, seat) => spec.evaluate?.(view, seat) ?? 0,
});

/** Builds the `GameCore` (turn controller plus minimax bot) for a grid-turn game. */
export const createGridGame = <S extends GridState, A>(
  spec: GridGameSpec<S, A>,
): GameCore<S, A, GridView<S>> => {
  const key = spec.actionKey ?? ((action: A) => JSON.stringify(action));
  const core: GameCore<S, A, GridView<S>> = {
    id: spec.id,
    kind: "turn",
    match: spec.match ?? {},
    bot: createMinimaxBot(createGridSearchModel(spec), spec.minimax),
    init: (context) => spec.init(context),
    actor: (state) => (spec.result(state) === null ? state.turn : null),
    isLegal: (state, seat, action) => {
      if (state.turn !== seat || spec.result(state) !== null) return false;
      const wanted = key(action);
      return spec.legalActions(state, seat).some((legal) => key(legal) === wanted);
    },
    apply: (state, seat, action) => spec.play(state, seat, action),
    legalActions: (state, seat) => spec.legalActions(state, seat),
    outcome: (state) => {
      const result = spec.result(state);
      return result === null ? null : { winner: result };
    },
    view: (state, seat) => ({ ...state, you: seat }),
  };
  return {
    ...core,
    ...(spec.passDevice === undefined ? {} : { passDevice: spec.passDevice }),
    ...(spec.botThinkTicks === undefined ? {} : { botThinkTicks: spec.botThinkTicks }),
    ...(spec.score === undefined ? {} : { score: spec.score }),
  };
};
