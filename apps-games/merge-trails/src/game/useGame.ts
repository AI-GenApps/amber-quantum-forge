import type { Move, State } from "@web-games/merge-trails-core";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { describeMove } from "../a11y/describe";
import { useApp } from "../app/AppContext";
import { useReducedMotion } from "../app/hooks";
import type { GameParams } from "../app/routes";
import { useTileAnimation } from "../board/useTileAnimation";
import {
  canUndoNow,
  endRun,
  isFinished,
  play,
  type Session,
  stateOfSession,
  undoMove,
} from "../model/session";
import { reportFinished } from "../online";
import { clearRun, saveSession } from "../save/persist";
import { feedbackFor } from "./describe";
import { freshSession } from "./open";

export type Sheet = "none" | "menu" | "result" | "end";

/** Delay before the result sheet opens, so the last slide is seen first. */
export const RESULT_DELAY_MS = 520;

export interface Game {
  readonly session: Session;
  readonly state: State;
  readonly finished: boolean;
  readonly sheet: Sheet;
  readonly anim: ReturnType<typeof useTileAnimation>;
  setSheet(sheet: Sheet): void;
  move(direction: Move): void;
  undo(): void;
  /** Starts the same level or a new endless run. */
  restart(): void;
  /** Ends the run on purpose; its score counts. */
  end(): void;
  /** Stores a finished lost level as left (so Continue never offers it). */
  leave(): void;
}

/** The live game: plays moves, animates them, stores them and opens the result sheet. */
export function useGame(initial: Session, params: GameParams): Game {
  const env = useApp();
  const { services, feedback, announcer, online } = env;
  const reduced = useReducedMotion();
  const [session, setSessionState] = useState<Session>(initial);
  const [sheet, setSheet] = useState<Sheet>(isFinished(initial) ? "result" : "none");
  const latest = useRef(session);
  const anim = useTileAnimation(initial.history.present.cells);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setSession = useCallback((next: Session) => {
    latest.current = next;
    setSessionState(next);
  }, []);

  useEffect(() => {
    services.update((profile) => saveSession(profile, latest.current));
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [services]);

  const settle = useCallback(
    (next: Session) => {
      services.update((profile) => saveSession(profile, next));
      if (!isFinished(next)) return;
      void reportFinished(online, next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setSheet("result"), reduced ? 0 : RESULT_DELAY_MS);
    },
    [services, online, reduced],
  );

  const move = useCallback(
    (direction: Move) => {
      if (sheet !== "none") return;
      const step = play(latest.current, direction);
      if (!step) return;
      setSession(step.session);
      const state = stateOfSession(step.session);
      anim.apply(step.events, state.cells, !reduced);
      for (const event of feedbackFor(step.events)) feedback.emit(event);
      announcer.say(describeMove(direction, step.events, state));
      settle(step.session);
    },
    [sheet, reduced, anim, feedback, announcer, setSession, settle],
  );

  const undo = useCallback(() => {
    const current = latest.current;
    if (!canUndoNow(current)) return;
    const next = undoMove(current);
    if (timer.current) clearTimeout(timer.current);
    setSession(next);
    setSheet("none");
    anim.reset(stateOfSession(next).cells);
    feedback.emit({ type: "undo" });
    announcer.say("Undid the last move.");
    services.update((profile) => saveSession(profile, next));
  }, [anim, feedback, announcer, services, setSession]);

  const restart = useCallback(() => {
    const next = freshSession(params, () => Math.floor(services.clock.random() * 2 ** 32));
    if (!next) return;
    if (timer.current) clearTimeout(timer.current);
    setSession(next);
    setSheet("none");
    anim.reset(stateOfSession(next).cells);
    feedback.emit({ type: "button" });
    announcer.say("New game.");
    services.update((profile) => saveSession(profile, next));
  }, [params, anim, feedback, announcer, services, setSession]);

  const end = useCallback(() => {
    const next = endRun(latest.current);
    setSession(next);
    services.update((profile) => saveSession(profile, next));
    setSheet("result");
    void reportFinished(online, next);
  }, [services, online, setSession]);

  const leave = useCallback(() => {
    if (isFinished(latest.current)) services.update(clearRun);
  }, [services]);

  const state = stateOfSession(session);
  return {
    session,
    state,
    finished: isFinished(session),
    sheet,
    anim,
    setSheet,
    move,
    undo,
    restart,
    end,
    leave,
  };
}
