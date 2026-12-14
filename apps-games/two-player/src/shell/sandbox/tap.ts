import {
  createReactorBot,
  type GameCore,
  type PerSeat,
  type Seat,
} from "@web-games/two-player-core";

/**
 * Sandbox game, real-time: tap your half as fast as you can; first to the target takes the round.
 * It exists to exercise the shell, the match runner, the split screen, multi-touch input and the
 * reactor bot before any real game exists. It is not part of the catalog.
 */
export type TapAction = { readonly type: "tap" };

export interface TapState {
  readonly tick: number;
  readonly taps: PerSeat<number>;
  readonly target: number;
  readonly winner: Seat | null;
}

export interface TapView {
  readonly you: Seat;
  readonly tick: number;
  readonly taps: PerSeat<number>;
  readonly target: number;
}

export const TAP_TARGET = 10;

const reactor = createReactorBot<TapView, TapAction>({
  // A new cue each time the bot's own count changes, so it keeps tapping at its own pace.
  cue: (view) => String(view.taps[view.you]),
  tick: (view) => view.tick,
  respond: () => ({ type: "tap" }),
});

export const tapCore: GameCore<TapState, TapAction, TapView> = {
  id: "9001-sandbox-tap",
  kind: "realtime",
  match: { pointsToWin: 2, countdownTicks: 90, roundEndTicks: 90 },
  bot: reactor,
  init: () => ({ tick: 0, taps: { p1: 0, p2: 0 }, target: TAP_TARGET, winner: null }),
  actor: (state) => (state.winner ? null : "both"),
  isLegal: (state) => state.winner === null,
  apply(state, seat) {
    const count = state.taps[seat] + 1;
    return {
      ...state,
      taps: { ...state.taps, [seat]: count },
      winner: count >= state.target ? seat : null,
    };
  },
  step: (state) => ({ ...state, tick: state.tick + 1 }),
  outcome: (state) => (state.winner ? { winner: state.winner } : null),
  score: (state) => state.taps,
  view: (state, seat) => ({ you: seat, tick: state.tick, taps: state.taps, target: state.target }),
};
