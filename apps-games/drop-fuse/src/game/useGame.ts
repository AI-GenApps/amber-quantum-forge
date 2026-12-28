import { IllegalMoveError } from "@web-games/arcade-contract";
import type { DropFuseEvent } from "@web-games/drop-fuse-core";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { spokenMove } from "../a11y/labels";
import { type AppEnv, usePlayablesPaused } from "../app/env";
import { createBoardPlayer } from "../board/player";
import { tierName } from "../board/tiers";
import { fuseRate } from "../feedback/feedback";
import type { RunSummary } from "../state/actions";
import { t } from "../strings";
import { type Chain, resolveChain, trackChain } from "./chain";
import { canUndo, dropInto, type Mode, type Run, undoRun } from "./run";

export type Sheet = "menu" | "win" | "result" | "confirm-new" | "confirm-end" | null;

export interface GameResult {
  readonly summary: RunSummary;
  readonly newBest: boolean;
  readonly chainRecord: boolean;
}

const RESULT_DELAY_MS = 900;

/** The game screen's brain: one run, its board animation, undo, and the end of the game. */
export const useGame = (env: AppEnv, mode: Mode) => {
  const { services, feedback, announcer } = env;
  const playablesPaused = usePlayablesPaused();
  const [run, setRun] = useState<Run | null>(() => services.runs.resume(mode));
  const [sheet, setSheet] = useState<Sheet>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [chain, setChain] = useState<Chain | null>(null);
  const runRef = useRef(run);
  runRef.current = run;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const player = useMemo(
    () =>
      createBoardPlayer({
        reducedMotion: env.reducedMotion,
        onFrame: (index, timeline) => {
          const frame = timeline.frames[index];
          if (frame === undefined) return;
          if (index === 0) feedback.emit("drop");
          for (const fx of frame.fx) {
            if (fx.kind === "points") {
              feedback.emit("fuse", { rate: fuseRate(fx.tier, fx.link) });
            } else if (fx.kind === "chain") feedback.emit("chain");
            else if (fx.kind === "milestone") feedback.emit("milestone");
          }
        },
      }),
    [env, feedback],
  );

  useEffect(() => {
    if (runRef.current) player.reset(runRef.current.state.cols);
    return () => {
      player.dispose();
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [player]);

  useEffect(() => {
    if (!playablesPaused) {
      player.resume();
      return;
    }
    player.pause();
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
      if (result !== null) setSheet("result");
    }
  }, [playablesPaused, player, result]);

  const end = (finished: Run): void => {
    const before = services.profile.get().save;
    const summary = services.runs.finish(finished);
    setResult({
      summary,
      newBest: summary.score > before.bestScore,
      chainRecord: resolveChain(
        summary.bestChain,
        before.longestChain,
        before.longestChain >= 2 ? 0 : finished.firstChain,
      ).record,
    });
    const open = (): void => setSheet("result");
    if (env.reducedMotion()) open();
    else timer.current = setTimeout(open, RESULT_DELAY_MS);
  };

  const drop = (column: number): void => {
    const current = runRef.current;
    if (current === null || current.state.over || sheet !== null) return;
    player.skip();
    let step: ReturnType<typeof dropInto>;
    try {
      step = dropInto(current, column);
    } catch (error) {
      if (error instanceof IllegalMoveError) return;
      throw error;
    }
    const cue = resolveChain(
      step.run.state.lastChain,
      services.profile.get().save.longestChain,
      current.state.bestChain,
    );
    setChain(cue);
    trackChain(mode, cue);
    runRef.current = step.run;
    setRun(step.run);
    player.play(step.events);
    announcer.say(spokenMove(step.events, step.run.state.score, cue.record));
    handleEvents(step.events, step.run);
  };

  const handleEvents = (events: readonly DropFuseEvent[], next: Run): void => {
    if (next.state.over) {
      feedback.emit("over");
      end(next);
      return;
    }
    services.runs.keep(next);
    if (events.some((event) => event.type === "win")) {
      feedback.emit("win");
      setSheet("win");
    }
  };

  const undo = (): void => {
    const current = runRef.current;
    if (current === null || !canUndo(current) || sheet !== null) return;
    const next = undoRun(current);
    runRef.current = next;
    setRun(next);
    services.runs.keep(next);
    setChain(null);
    player.reset(next.state.cols);
    feedback.emit("undo");
    announcer.say(t("say.undo"));
  };

  /** Gives the game up: a classic game is replaced, a daily run is recorded as it stands. */
  const giveUp = (): void => {
    const current = runRef.current;
    if (current === null) return;
    setSheet(null);
    end(current);
  };

  const announceStart = (): void => {
    const current = runRef.current;
    if (current) {
      announcer.say(t("say.new", { tile: tierName(current.state.queue[0] as number) }));
    }
  };

  return { run, chain, player, sheet, setSheet, result, drop, undo, giveUp, announceStart };
};
