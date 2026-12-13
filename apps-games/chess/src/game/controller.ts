import {
  createGame,
  flagResult,
  type Game,
  type GameResultToken,
  getPersona,
  hintMove,
  isGameOver,
  type Move,
  type Position,
  START_FEN,
} from "@web-games/chess-core";
import { spokenMove } from "../a11y/labels";
import type { GameInProgress } from "../save/types";
import { createSignal } from "../state/signal";
import { t } from "../strings";
import { createCaptureHistoryCache } from "./capture-history";
import { createClockDriver, initialClock } from "./clock-driver";
import {
  buildView,
  drawReply,
  finishedViewOf,
  savedGameOf,
  undoAllowed,
  watchEvalBar,
} from "./controller-view";
import {
  finishEvent,
  MAX_HINTS,
  moveEvent,
  NO_SLIDES,
  resultForResign,
  resultLine,
  type Slides,
  slidesOf,
  startingColor,
  statusReason,
  TICK_MS,
  TICK_WARNING_MS,
} from "./helpers";
import { customNames } from "./names";
import type {
  ControllerDeps,
  FinishedView,
  FinishReason,
  GameController,
  GameSetup,
  GameView,
  SquarePair,
} from "./view-types";

export { startingColor };

export const createGameController = (
  deps: ControllerDeps,
  setup: GameSetup,
  resume: GameInProgress | null,
): GameController => {
  const game: Game = createGame(resume?.initialFen ?? setup.startFen ?? START_FEN);
  let hintsUsed = resume?.hintsUsed ?? 0;
  let takebacks = resume?.takebacks ?? 0;
  let thinking = false;
  let disposed = false;
  let finished: FinishedView | null = null;
  let slideKey = 0;
  let resetKey = 0;
  let hint: SquarePair | null = null;
  let note: string | null = null;
  let slides: Slides = NO_SLIDES;
  const vsAi = setup.mode === "ai" && setup.opponent !== null;
  const captures = createCaptureHistoryCache(game.initialFen);
  // Casual and crownless once the evaluation bar was on at any point.
  let assisted =
    vsAi && ((resume?.assisted ?? false) || deps.state.save.get().settings.showEvalBar);
  let stopSettings: () => void = () => undefined;

  for (const san of resume?.moves ?? []) game.play(san);

  const clock = createClockDriver(
    initialClock(setup.time, resume?.clock ?? null, game.position().turn),
    deps.now,
  );
  let paused = resume !== null && clock.timed();
  let stopTimer: () => void = () => undefined;
  let lastWarning = -1;

  const humanTurn = (): boolean =>
    setup.mode === "pass" || game.position().turn === setup.playerColor;

  const compute = (): GameView => {
    const history = game.history();
    return buildView(game, {
      history,
      captures: captures(history),
      finished,
      thinking,
      paused,
      humanTurn: humanTurn(),
      canUndo: canUndo(),
      hintsUsed,
      takebacks,
      hint,
      note,
      ...slides,
      resetKey,
      clock: clock.state(),
      vsAi,
      assisted,
    });
  };

  const view = createSignal<GameView>(compute());
  const refresh = (): void => view.set(compute());

  function canUndo(): boolean {
    if (finished !== null || thinking) return false;
    return undoAllowed(setup.mode, game.history().length, humanTurn());
  }

  const used = () => ({ hintsUsed, takebacks, assisted });

  const persist = (): void => {
    deps.state.setGame(savedGameOf(setup, game, { ...used(), clock: clock.snapshot() }));
  };

  const markAssisted = (): void => {
    if (assisted || finished !== null || disposed) return;
    assisted = true;
    persist();
    refresh();
  };

  const finish = (token: GameResultToken, reason: FinishReason): void => {
    stopTimer();
    clock.pause();
    finished = finishedViewOf(deps.state, { game, setup, token, reason, vsAi, ...used() });
    hint = null;
    deps.emit(finishEvent(token, vsAi, setup.playerColor));
    const result = resultLine(token, vsAi, setup.playerColor, customNames(setup.names));
    deps.announce(t("say.result", { result }));
  };

  const afterPly = (move: Move, mover: Position): void => {
    const status = game.status();
    const suffix =
      status.kind === "check" ? "check" : status.kind === "checkmate" ? "checkmate" : null;
    deps.announce(spokenMove(mover, move, suffix));
    deps.emit(moveEvent(move, suffix !== null));
    slideKey += 1;
    slides = slidesOf(move, mover, slideKey);
    hint = null;
    note = null;
    const reason = statusReason(status);
    if (reason !== null) finish(game.result(), reason);
    else persist();
  };

  const tick = (): void => {
    if (finished !== null || disposed) return;
    const expired = clock.expired();
    if (expired !== null) {
      const token = flagResult(game.position(), expired);
      finish(token, token === "1/2-1/2" ? "timeout-draw" : "timeout");
      refresh();
      return;
    }
    if (!clock.running() || !humanTurn()) return;
    const left = clock.remaining(game.position().turn);
    const second = Math.ceil(left / 1000);
    if (left < TICK_WARNING_MS && second !== lastWarning) {
      lastWarning = second;
      deps.emit("select");
    }
  };

  const playMove = (move: Move): boolean => {
    const expired = clock.expired();
    if (expired !== null) {
      tick();
      return false;
    }
    const before = game.position();
    const result = game.play(move);
    if (!result.ok) return false;
    clock.press();
    afterPly(move, before);
    refresh();
    return true;
  };

  const aiTurn = async (): Promise<void> => {
    const opponent = setup.opponent;
    if (!vsAi || opponent === null || finished !== null || humanTurn() || disposed) return;
    if (paused || thinking) return;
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
      if (finished !== null || thinking || paused || !humanTurn()) return false;
      const ok = playMove(move);
      if (ok) void aiTurn();
      return ok;
    },
    undo() {
      if (!canUndo()) return false;
      const count = setup.mode === "pass" ? 1 : 2;
      for (let i = 0; i < count; i += 1) game.undo();
      clock.switchTo(game.position().turn);
      takebacks += 1;
      hint = null;
      slides = NO_SLIDES;
      resetKey += 1;
      persist();
      deps.announce(t("say.undo"));
      refresh();
      return true;
    },
    requestHint() {
      if (finished !== null || thinking || paused || !humanTurn()) return false;
      if (hintsUsed >= MAX_HINTS) return false;
      const found = hintMove(game.position(), setup.seed);
      if (found === null) return false;
      hintsUsed += 1;
      hint = { from: found.move.from, to: found.move.to };
      persist();
      deps.announce(t("say.hint", { san: found.san, reason: found.reason }));
      refresh();
      return true;
    },
    resign(side) {
      if (finished !== null) return;
      const resigning = setup.mode === "pass" ? (side ?? game.position().turn) : setup.playerColor;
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
      if (setup.opponent === null || !humanTurn()) return "declined";
      const reply = drawReply(deps.runner.evaluateForAi, setup, game.position(), game.hashes());
      if (reply.accept) finish("1/2-1/2", "agreed");
      else note = reply.note;
      refresh();
      return reply.accept ? "accepted" : "declined";
    },
    pause() {
      if (finished !== null || paused) return;
      paused = true;
      clock.pause();
      persist();
      refresh();
    },
    resume() {
      if (finished !== null || !paused) return;
      paused = false;
      clock.resume();
      refresh();
      void aiTurn();
    },
    checkpoint() {
      if (finished === null && !disposed) persist();
    },
    async start() {
      if (finished !== null) return;
      if (resume === null) {
        clock.resume();
        persist();
      }
      if (clock.timed()) stopTimer = deps.every(tick, TICK_MS);
      if (vsAi) stopSettings = watchEvalBar(deps.state, markAssisted);
      refresh();
      await aiTurn();
    },
    dispose() {
      disposed = true;
      stopTimer();
      stopSettings();
    },
  };
};
