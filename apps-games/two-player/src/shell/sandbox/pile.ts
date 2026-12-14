import {
  createMinimaxBot,
  type GameCore,
  otherSeat,
  type SearchModel,
  type Seat,
} from "@web-games/two-player-core";

/**
 * Sandbox game, turn-based: take 1 to 3 from the pile, whoever takes the last one wins. It has the
 * "pass the device" flag set so the hand-over cover can be exercised, and uses the minimax bot.
 */
export type PileAction = { readonly take: 1 | 2 | 3 };

export interface PileState {
  readonly left: number;
  readonly turn: Seat;
  readonly winner: Seat | null;
}

export interface PileView extends PileState {
  readonly you: Seat;
}

export const PILE_START = 15;

const legalTakes = (left: number): readonly PileAction[] =>
  ([1, 2, 3] as const).filter((take) => take <= left).map((take) => ({ take }));

const model: SearchModel<PileView, PileAction> = {
  seatOf: (view) => view.you,
  turnOf: (view) => view.turn,
  actions: (view) => legalTakes(view.left),
  play: (view, action) => {
    const left = view.left - action.take;
    return { ...view, left, turn: otherSeat(view.turn), winner: left === 0 ? view.turn : null };
  },
  terminal: (view, seat) => (view.winner === null ? null : view.winner === seat ? 1 : -1),
  // A pile that is a multiple of 4 is lost for the player to move.
  evaluate: (view, seat) => ((view.turn === seat) !== (view.left % 4 === 0) ? 0.5 : -0.5),
};

export const pileCore: GameCore<PileState, PileAction, PileView> = {
  id: "9002-sandbox-pile",
  kind: "turn",
  match: { pointsToWin: 2, countdownTicks: 60, roundEndTicks: 90 },
  passDevice: true,
  bot: createMinimaxBot(model),
  init: ({ firstSeat }) => ({ left: PILE_START, turn: firstSeat, winner: null }),
  actor: (state) => (state.winner ? null : state.turn),
  isLegal: (state, seat, action) =>
    state.turn === seat && state.winner === null && action.take >= 1 && action.take <= state.left,
  apply: (state, seat, action) => {
    const left = state.left - action.take;
    return { left, turn: otherSeat(seat), winner: left === 0 ? seat : null };
  },
  legalActions: (state) => legalTakes(state.left),
  outcome: (state) => (state.winner ? { winner: state.winner } : null),
  view: (state, seat) => ({ ...state, you: seat }),
};
