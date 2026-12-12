import {
  type ClockState,
  type Game,
  getPersona,
  type HistoryEntry,
  isGameOver,
  isRated,
  type Position,
} from "@web-games/chess-core";
import type { GameInProgress } from "../save/types";
import { t } from "../strings";
import { DRAW_MAX_CENTIPAWNS, DRAW_MIN_FULLMOVE, type ThinkInput } from "./ai-runner";
import type { CapturedPiece } from "./capture-history";
import { checkedKing, MAX_HINTS } from "./helpers";
import type { FinishedView, GameSetup, GameView, SquarePair } from "./view-types";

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
  readonly resetKey: number;
  readonly clock: ClockState | null;
  readonly vsAi: boolean;
}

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
    lastMove: last ? { from: last.move.from, to: last.move.to } : null,
    checkSquare: checkedKing(position, status),
    legal: over || s.thinking || s.paused ? [] : game.legalMoves(),
    thinking: s.thinking,
    interactive: !over && !s.thinking && !s.paused && s.humanTurn,
    hintsLeft: MAX_HINTS - s.hintsUsed,
    hint: s.hint,
    canUndo: s.canUndo,
    rated: isRated({ vsAi: s.vsAi, hintsUsed: s.hintsUsed, takebacks: s.takebacks }),
    finished: s.finished,
    slide: s.slide,
    note: s.note,
    resetKey: s.resetKey,
    clock: s.clock,
    paused: s.paused,
  };
};

export const savedGameOf = (
  setup: GameSetup,
  game: Game,
  extras: Pick<GameInProgress, "hintsUsed" | "takebacks" | "clock">,
): GameInProgress => ({
  mode: setup.mode,
  opponent: setup.opponent,
  playerColor: setup.playerColor,
  initialFen: game.initialFen,
  moves: game.history().map((entry) => entry.san),
  seed: setup.seed,
  startedOn: setup.startedOn,
  faceToFace: setup.faceToFace,
  ...extras,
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
