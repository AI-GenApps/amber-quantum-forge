import {
  advanceProgress,
  checkPuzzleMove,
  createGame,
  type Game,
  isGameOver,
  type Move,
  MoveFlag,
  moveFromCoordinate,
  type Position,
  type Puzzle,
  type PuzzleAttempt,
  type PuzzleProgress,
  puzzleReply,
  type Square,
  START_PROGRESS,
  starsFor,
} from "@web-games/chess-core";
import { spokenMove } from "../a11y/labels";
import type { FeedbackEvent } from "../feedback/feedback";
import { createSignal, type Signal } from "../state/signal";
import { t } from "../strings";

export type PuzzleStatus = "playing" | "solved" | "showing";

export interface PuzzleView {
  readonly position: Position;
  readonly legal: readonly Move[];
  readonly lastMove: { readonly from: Square; readonly to: Square } | null;
  readonly checkSquare: Square | null;
  readonly hintFrom: Square | null;
  readonly hintTo: Square | null;
  readonly hintsUsed: number;
  readonly status: PuzzleStatus;
  readonly locked: boolean;
  readonly message: "wrong" | "right" | null;
  readonly wrongMoves: number;
  readonly stars: 1 | 2 | 3;
  readonly slide: { readonly from: Square; readonly to: Square; readonly key: number } | null;
  readonly resetKey: number;
  readonly shownSolution: boolean;
}

export interface PuzzleDeps {
  readonly announce: (text: string) => void;
  readonly emit: (event: FeedbackEvent) => void;
  readonly wait: (ms: number) => Promise<void>;
  readonly replyDelayMs: number;
  readonly stepMs: number;
  readonly nowMs: () => number;
  readonly onSolved: (attempt: PuzzleAttempt) => void;
}

export interface PuzzleSession {
  readonly view: Signal<PuzzleView>;
  play(move: Move): boolean;
  hint(): boolean;
  restart(): void;
  showSolution(): Promise<void>;
  dispose(): void;
}

export const createPuzzleSession = (puzzle: Puzzle, deps: PuzzleDeps): PuzzleSession => {
  let game: Game = createGame(puzzle.fen);
  let progress: PuzzleProgress = START_PROGRESS;
  let status: PuzzleStatus = "playing";
  let locked = false;
  let hintsUsed = 0;
  let hintFrom: Square | null = null;
  let hintTo: Square | null = null;
  let wrongMoves = 0;
  let shown = false;
  let message: PuzzleView["message"] = null;
  let slideKey = 0;
  let slide: PuzzleView["slide"] = null;
  let resetKey = 0;
  let disposed = false;
  const startedAt = deps.nowMs();

  const lastOf = (): PuzzleView["lastMove"] => {
    const entry = game.history().at(-1);
    return entry ? { from: entry.move.from, to: entry.move.to } : null;
  };

  const compute = (): PuzzleView => {
    const position = game.position();
    const check = game.status().kind === "check" || game.status().kind === "checkmate";
    return {
      position,
      legal:
        status === "playing" && !locked && position.turn === puzzle.side ? game.legalMoves() : [],
      lastMove: lastOf(),
      checkSquare: check ? (position.kings[position.turn] ?? null) : null,
      hintFrom,
      hintTo,
      hintsUsed,
      status,
      locked,
      message,
      wrongMoves,
      stars: starsFor(hintsUsed, shown),
      slide,
      resetKey,
      shownSolution: shown,
    };
  };

  const view = createSignal<PuzzleView>(compute());
  const refresh = (): void => view.set(compute());

  const apply = (move: Move): void => {
    const before = game.position();
    const result = game.play(move);
    if (!result.ok) return;
    progress = advanceProgress(puzzle, progress, before, move);
    slideKey += 1;
    slide = { from: move.from, to: move.to, key: slideKey };
    const state = game.status().kind;
    deps.announce(
      spokenMove(
        before,
        move,
        state === "check" ? "check" : state === "checkmate" ? "checkmate" : null,
      ),
    );
    deps.emit(move.flags & (MoveFlag.Capture | MoveFlag.EnPassant) ? "capture" : "move");
  };

  const complete = (): void => {
    status = "solved";
    locked = false;
    message = "right";
    hintFrom = null;
    hintTo = null;
    deps.emit("puzzle-solved");
    deps.announce(t("say.puzzleSolved", { stars: starsFor(hintsUsed, shown) }));
    deps.onSolved({
      solved: true,
      hints: hintsUsed,
      shownSolution: shown,
      seconds: Math.max(0, (deps.nowMs() - startedAt) / 1000),
      wrongMoves,
    });
  };

  const respond = async (): Promise<void> => {
    locked = true;
    refresh();
    await deps.wait(deps.replyDelayMs);
    if (disposed) return;
    const reply = puzzleReply(puzzle, game.position(), progress);
    locked = false;
    if (reply.move === null) {
      refresh();
      return;
    }
    apply(reply.move);
    if (reply.solved || isGameOver(game.status())) complete();
    refresh();
  };

  const candidate = (position: Position): Move | null => {
    const authored = puzzle.solution[progress.movesPlayed * 2];
    const wanted = authored === undefined ? null : moveFromCoordinate(position, authored);
    if (wanted !== null && checkPuzzleMove(puzzle, position, wanted, progress).status !== "wrong") {
      return wanted;
    }
    for (const move of game.legalMoves()) {
      const verdict = checkPuzzleMove(puzzle, position, move, progress).status;
      if (verdict === "accepted" || verdict === "solved") return move;
    }
    return null;
  };

  return {
    view,
    play(move) {
      if (status !== "playing" || locked || game.position().turn !== puzzle.side) return false;
      const verdict = checkPuzzleMove(puzzle, game.position(), move, progress).status;
      if (verdict === "illegal") return false;
      message = null;
      hintFrom = null;
      hintTo = null;
      if (verdict === "wrong") {
        wrongMoves += 1;
        message = "wrong";
        deps.emit("puzzle-wrong");
        deps.announce(t("puzzle.wrong"));
        refresh();
        return false;
      }
      apply(move);
      if (verdict === "solved") {
        complete();
        refresh();
        return true;
      }
      refresh();
      void respond();
      return true;
    },
    hint() {
      if (status !== "playing" || locked) return false;
      const found = candidate(game.position());
      if (found === null) return false;
      hintsUsed += 1;
      hintFrom = found.from;
      hintTo = hintsUsed >= 2 ? found.to : null;
      message = null;
      deps.announce(t(hintsUsed >= 2 ? "say.hintArrow" : "say.hintPiece"));
      refresh();
      return true;
    },
    restart() {
      if (status === "showing") return;
      game = createGame(puzzle.fen);
      progress = START_PROGRESS;
      status = "playing";
      locked = false;
      hintFrom = null;
      hintTo = null;
      message = null;
      slide = null;
      resetKey += 1;
      refresh();
    },
    async showSolution() {
      if (status !== "playing" || locked) return;
      shown = true;
      status = "showing";
      game = createGame(puzzle.fen);
      progress = START_PROGRESS;
      hintFrom = null;
      hintTo = null;
      message = null;
      resetKey += 1;
      refresh();
      for (const text of puzzle.solution) {
        await deps.wait(deps.stepMs);
        if (disposed) return;
        const move = moveFromCoordinate(game.position(), text);
        if (move === null) break;
        apply(move);
        refresh();
      }
      complete();
      refresh();
    },
    dispose() {
      disposed = true;
    },
  };
};
