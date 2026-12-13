import {
  type ClockState,
  castleSquares,
  type Game,
  type GameResultToken,
  getPersona,
  type HistoryEntry,
  isGameOver,
  isRated,
  type Move,
  MoveFlag,
  opposite,
  outcomeFor,
  type Position,
} from "@web-games/chess-core";
import { DEFAULT_NAMES, type GameInProgress, type GameMode } from "../save/types";
import type { ChessState } from "../state/chess-state";
import { t } from "../strings";
import { DRAW_MAX_CENTIPAWNS, DRAW_MIN_FULLMOVE, type ThinkInput } from "./ai-runner";
import type { CapturedPiece } from "./capture-history";
import { computeCrowns } from "./crowns";
import { checkedKing, MAX_HINTS } from "./helpers";
import type { FinishedView, FinishReason, GameSetup, GameView, SquarePair } from "./view-types";

export interface ViewState {
  readonly history: readonly HistoryEntry[];
  readonly captures: readonly CapturedPiece[];
  readonly finished: FinishedView | null;
  readonly thinking: boolean;
  readonly paused: boolean;
  readonly humanTurn: boolean;
  readonly canUndo: boolean;
  readonly hintsUsed: number;
  readonly takebacks: number;
  readonly hint: SquarePair | null;
  readonly note: string | null;
  readonly slide: GameView["slide"];
  readonly rookSlide: GameView["rookSlide"];
  readonly resetKey: number;
  readonly clock: ClockState | null;
  readonly vsAi: boolean;
  /** The evaluation bar was on at some point: the game is casual. */
  readonly assisted: boolean;
}

/** Highlights a castle by the squares the king travels, not by the rook it "takes" in Chess960. */
const lastMoveOf = (position: Position, move: Move): SquarePair => {
  if ((move.flags & MoveFlag.Castle) === 0) return { from: move.from, to: move.to };
  const squares = castleSquares(position, move, opposite(position.turn));
  return { from: squares.kingFrom, to: squares.kingTo };
};

export const buildView = (game: Game, s: ViewState): GameView => {
  const position = game.position();
  const status = game.status();
  const over = isGameOver(status) || s.finished !== null;
  const last = s.history.at(-1);
  return {
    position,
    captures: s.captures,
    sans: s.history.map((entry) => entry.san),
    turn: position.turn,
    status,
    lastMove: last ? lastMoveOf(position, last.move) : null,
    checkSquare: checkedKing(position, status),
    legal: over || s.thinking || s.paused ? [] : game.legalMoves(),
    thinking: s.thinking,
    interactive: !over && !s.thinking && !s.paused && s.humanTurn,
    hintsLeft: MAX_HINTS - s.hintsUsed,
    hint: s.hint,
    canUndo: s.canUndo,
    rated: isRated({ vsAi: s.vsAi && !s.assisted, hintsUsed: s.hintsUsed, takebacks: s.takebacks }),
    finished: s.finished,
    slide: s.slide,
    rookSlide: s.rookSlide,
    note: s.note,
    resetKey: s.resetKey,
    clock: s.clock,
    paused: s.paused,
  };
};

export const savedGameOf = (
  setup: GameSetup,
  game: Game,
  {
    assisted,
    ...extras
  }: Pick<GameInProgress, "hintsUsed" | "takebacks" | "clock"> & {
    readonly assisted?: boolean;
  },
): GameInProgress => ({
  mode: setup.mode,
  opponent: setup.opponent,
  playerColor: setup.playerColor,
  initialFen: game.initialFen,
  moves: game.history().map((entry) => entry.san),
  seed: setup.seed,
  startedOn: setup.startedOn,
  faceToFace: setup.faceToFace,
  ...(setup.time === null ? {} : { timeSetting: setup.time }),
  ...(setup.mode === "pass"
    ? {
        playerNames: setup.names ?? DEFAULT_NAMES,
        startMode: setup.startMode ?? "standard",
        flipAfterTurn: !setup.faceToFace,
      }
    : {}),
  ...extras,
  ...(assisted === true ? { assisted: true } : {}),
});

export interface DrawReply {
  readonly accept: boolean;
  readonly note: string | null;
}

export const drawReply = (
  evaluate: (input: ThinkInput) => number,
  setup: GameSetup,
  position: Position,
  history: readonly number[],
): DrawReply => {
  if (setup.opponent === null) return { accept: false, note: null };
  if (position.fullmove < DRAW_MIN_FULLMOVE) return { accept: false, note: t("draw.tooEarly") };
  const persona = getPersona(setup.opponent);
  const score = evaluate({ position, persona, seed: setup.seed, history });
  if (score <= DRAW_MAX_CENTIPAWNS) return { accept: true, note: null };
  return { accept: false, note: t("draw.declined", { name: persona.name }) };
};

export interface FinishFacts {
  readonly game: Game;
  readonly setup: GameSetup;
  readonly token: GameResultToken;
  readonly reason: FinishReason;
  readonly vsAi: boolean;
  readonly hintsUsed: number;
  readonly takebacks: number;
  readonly assisted: boolean;
}

/**
 * Records the finished game (rating, history, best crowns) and builds the result view.
 * Crowns exist only for a win against the computer: Pass and Play never gets any.
 */
export const finishedViewOf = (state: ChessState, facts: FinishFacts): FinishedView => {
  const { game, setup, token, reason, vsAi, hintsUsed, takebacks, assisted } = facts;
  const won = vsAi && outcomeFor(token, setup.playerColor) === "win";
  const crowns = vsAi
    ? computeCrowns({ won, hintsUsed, undosUsed: takebacks, timed: setup.time !== null, assisted })
    : null;
  const outcome = state.finishGame({
    game,
    result: token,
    opponent: setup.opponent,
    playerColor: setup.playerColor,
    hintsUsed,
    takebacks,
    timeControl: setup.time,
    assisted,
    crowns,
    names: setup.mode === "pass" ? (setup.names ?? null) : null,
    termination: reason === "timeout" || reason === "timeout-draw" ? "time forfeit" : null,
  });
  return {
    token,
    reason,
    rated: outcome.rated,
    ratingDelta: outcome.ratingDelta,
    rating: outcome.rated ? state.save.get().rating.rating : null,
    moves: Math.ceil(game.history().length / 2),
    timeControl: setup.time,
    hintsUsed,
    undosUsed: takebacks,
    assisted,
    crowns: won ? crowns : null,
    newBest: won && outcome.newBest,
  };
};

/** Pass and Play can take back any ply; against the computer only your own full turn. */
export const undoAllowed = (mode: GameMode, plies: number, humanTurn: boolean): boolean =>
  mode === "pass" ? plies > 0 : humanTurn && plies >= 2;

/** Calls `onOn` whenever the settings show the evaluation bar on. Returns the unsubscribe. */
export const watchEvalBar = (state: ChessState, onOn: () => void): (() => void) =>
  state.save.subscribe((save) => {
    if (save.settings.showEvalBar) onOn();
  });
