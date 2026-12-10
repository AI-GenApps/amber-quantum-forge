import {
  BLACK,
  type Color,
  createGame,
  type Game,
  type GameResultToken,
  type GameStatus,
  getPersona,
  hintMove,
  isGameOver,
  isRated,
  type Move,
  MoveFlag,
  type Position,
  type Square,
  START_FEN,
  WHITE,
} from "@web-games/chess-core";
import { spokenMove } from "../a11y/labels";
import type { GameInProgress } from "../save/types";
import { createSignal } from "../state/signal";
import { t } from "../strings";
import { DRAW_MAX_CENTIPAWNS, DRAW_MIN_FULLMOVE } from "./ai-runner";
import type {
  ControllerDeps,
  FinishedView,
  FinishReason,
  GameController,
  GameSetup,
  GameView,
  SquarePair,
} from "./view-types";

export const MAX_HINTS = 3;

const statusReason = (status: GameStatus): FinishReason | null => {
  if (status.kind === "checkmate") return "checkmate";
  if (status.kind === "stalemate") return "stalemate";
  if (status.kind === "draw") return status.reason;
  return null;
};

const checkedKing = (position: Position, status: GameStatus): Square | null =>
  status.kind === "check" || status.kind === "checkmate"
    ? (position.kings[position.turn] ?? null)
    : null;

export const resultForResign = (resigning: Color): GameResultToken =>
  resigning === WHITE ? "0-1" : "1-0";

export const createGameController = (
  deps: ControllerDeps,
  setup: GameSetup,
  resume: GameInProgress | null,
): GameController => {
  const game: Game = createGame(resume?.initialFen ?? START_FEN);
  let hintsUsed = resume?.hintsUsed ?? 0;
  let takebacks = resume?.takebacks ?? 0;
  let thinking = false;
  let disposed = false;
  let finished: FinishedView | null = null;
  let slideKey = 0;
  let resetKey = 0;
  let hint: SquarePair | null = null;
  let note: string | null = null;
  let slide: GameView["slide"] = null;
  const vsAi = setup.mode === "ai" && setup.opponent !== null;

  for (const san of resume?.moves ?? []) game.play(san);

  const humanTurn = (): boolean =>
    setup.mode === "pass" || game.position().turn === setup.playerColor;

  const lastOf = (): SquarePair | null => {
    const entry = game.history().at(-1);
    return entry ? { from: entry.move.from, to: entry.move.to } : null;
  };

  const compute = (): GameView => {
    const position = game.position();
    const status = game.status();
    const over = isGameOver(status) || finished !== null;
    return {
      position,
      sans: game.history().map((entry) => entry.san),
      turn: position.turn,
      status,
      lastMove: lastOf(),
      checkSquare: checkedKing(position, status),
      legal: over || thinking ? [] : game.legalMoves(),
      thinking,
      interactive: !over && !thinking && humanTurn(),
      hintsLeft: MAX_HINTS - hintsUsed,
      hint,
      canUndo: canUndo(),
      rated: isRated({ vsAi, hintsUsed, takebacks }),
      finished,
      slide,
      note,
      resetKey,
    };
  };

  const view = createSignal<GameView>(compute());
  const refresh = (): void => view.set(compute());

  function canUndo(): boolean {
    if (finished !== null || thinking) return false;
    const plies = game.history().length;
    if (setup.mode === "pass") return plies > 0;
    return humanTurn() && plies >= 2;
  }

  const persist = (): void => {
    deps.state.setGame({
      mode: setup.mode,
      opponent: setup.opponent,
      playerColor: setup.playerColor,
      initialFen: game.initialFen,
      moves: game.history().map((entry) => entry.san),
      hintsUsed,
      takebacks,
      seed: setup.seed,
      startedOn: setup.startedOn,
    });
  };

  const finish = (token: GameResultToken, reason: FinishReason): void => {
    const outcome = deps.state.finishGame({
      game,
      result: token,
      opponent: setup.opponent,
      playerColor: setup.playerColor,
      hintsUsed,
      takebacks,
    });
    finished = {
      token,
      reason,
      rated: outcome.rated,
      ratingDelta: outcome.ratingDelta,
      rating: outcome.rated ? deps.state.save.get().rating.rating : null,
      moves: Math.ceil(game.history().length / 2),
    };
    hint = null;
    const humanWon = vsAi && token === (setup.playerColor === WHITE ? "1-0" : "0-1");
    const humanLost = vsAi && token === (setup.playerColor === WHITE ? "0-1" : "1-0");
    deps.emit(humanWon ? "win" : humanLost ? "lose" : token === "1/2-1/2" ? "draw" : "win");
    deps.announce(t("say.result", { result: resultLine(token) }));
  };

  const resultLine = (token: GameResultToken): string => {
    if (token === "1/2-1/2") return t("result.draw");
    if (!vsAi) return token === "1-0" ? t("result.whiteWins") : t("result.blackWins");
    const human = token === (setup.playerColor === WHITE ? "1-0" : "0-1");
    return human ? t("result.youWon") : t("result.youLost");
  };

  const afterPly = (move: Move, mover: Position): void => {
    const status = game.status();
    const suffix =
      status.kind === "check" ? "check" : status.kind === "checkmate" ? "checkmate" : null;
    deps.announce(spokenMove(mover, move, suffix));
    const capture = (move.flags & (MoveFlag.Capture | MoveFlag.EnPassant)) !== 0;
    deps.emit(
      suffix === "check" || suffix === "checkmate"
        ? "check"
        : move.promotion !== 0
          ? "promote"
          : move.flags & MoveFlag.Castle
            ? "castle"
            : capture
              ? "capture"
              : "move",
    );
    slideKey += 1;
    slide = { from: move.from, to: move.to, key: slideKey };
    hint = null;
    note = null;
    const reason = statusReason(status);
    if (reason !== null) finish(game.result(), reason);
    else persist();
  };

  const playMove = (move: Move): boolean => {
    const before = game.position();
    const result = game.play(move);
    if (!result.ok) return false;
    afterPly(move, before);
    refresh();
    return true;
  };

  const aiTurn = async (): Promise<void> => {
    const opponent = setup.opponent;
    if (!vsAi || opponent === null || finished !== null || humanTurn() || disposed) return;
    if (isGameOver(game.status())) return;
    thinking = true;
    refresh();
    const persona = getPersona(opponent);
    const move = await deps.runner.think({
      position: game.position(),
      persona,
      seed: setup.seed,
      history: game.hashes(),
    });
    thinking = false;
    if (disposed || finished !== null) return;
    if (move === null || !playMove(move)) refresh();
  };

  return {
    view,
    setup,
    play(move) {
      if (finished !== null || thinking || !humanTurn()) return false;
      const ok = playMove(move);
      if (ok) void aiTurn();
      return ok;
    },
    undo() {
      if (!canUndo()) return false;
      const count = setup.mode === "pass" ? 1 : 2;
      for (let i = 0; i < count; i += 1) game.undo();
      takebacks += 1;
      hint = null;
      slide = null;
      resetKey += 1;
      persist();
      deps.announce(t("say.undo"));
      refresh();
      return true;
    },
    requestHint() {
      if (finished !== null || thinking || !humanTurn() || hintsUsed >= MAX_HINTS) return false;
      const found = hintMove(game.position(), setup.seed);
      if (found === null) return false;
      hintsUsed += 1;
      hint = { from: found.move.from, to: found.move.to };
      persist();
      deps.announce(t("say.hint", { san: found.san, reason: found.reason }));
      refresh();
      return true;
    },
    resign() {
      if (finished !== null) return;
      const resigning = setup.mode === "pass" ? game.position().turn : setup.playerColor;
      finish(resultForResign(resigning), "resign");
      refresh();
    },
    offerDraw() {
      if (finished !== null || thinking) return "declined";
      if (setup.mode === "pass") {
        finish("1/2-1/2", "agreed");
        refresh();
        return "accepted";
      }
      const opponent = setup.opponent;
      if (opponent === null || !humanTurn()) return "declined";
      const position = game.position();
      if (position.fullmove < DRAW_MIN_FULLMOVE) {
        note = t("draw.tooEarly");
        refresh();
        return "declined";
      }
      const score = deps.runner.evaluateForAi({
        position,
        persona: getPersona(opponent),
        seed: setup.seed,
        history: game.hashes(),
      });
      if (score <= DRAW_MAX_CENTIPAWNS) {
        finish("1/2-1/2", "agreed");
        refresh();
        return "accepted";
      }
      note = t("draw.declined", { name: getPersona(opponent).name });
      refresh();
      return "declined";
    },
    async start() {
      if (finished !== null) return;
      if (resume === null) persist();
      refresh();
      await aiTurn();
    },
    dispose() {
      disposed = true;
    },
  };
};

export const startingColor = (side: "white" | "black" | "random", seed: number): Color =>
  side === "white" ? WHITE : side === "black" ? BLACK : ((seed & 1) as Color);
