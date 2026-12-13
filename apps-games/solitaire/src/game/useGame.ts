import {
  autoCompleteMoves,
  canAutoComplete,
  canRedo,
  canUndo,
  useHint as consumeHint,
  dateFromUtcMs,
  encodeMoves,
  hint as findHint,
  type Hint,
  hiddenCount,
  isStuck,
  isWon,
  type Move,
  nextAutoMove,
  optionsKey,
  playMove,
  redo,
  restart,
  type Session,
  startSession,
  undo,
} from "@web-games/solitaire-core";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { moveText } from "../a11y/labels";
import { useEnv } from "../app/AppContext";
import type { GameParams } from "../app/routes";
import type { Source } from "../table/input";
import { tapChoice } from "../table/input";
import {
  abandonGame,
  applyWin,
  sessionFromSaved,
  setSavedGame,
  toSavedGame,
  type WinSummary,
} from "./engine";

export interface GameController {
  readonly session: Session;
  readonly seconds: number;
  readonly hint: Hint | null;
  readonly shownHint: Move | null;
  readonly won: WinSummary | null;
  readonly celebrating: boolean;
  readonly autoRunning: boolean;
  readonly canAuto: boolean;
  readonly stuck: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly dailyDate: string | null;
  readonly notice: string | null;
  move(move: Move): void;
  tap(source: Source): void;
  reject(): void;
  pick(): void;
  undo(): void;
  redo(): void;
  showHint(): void;
  autoComplete(): void;
  restart(): void;
  pause(paused: boolean): void;
  say(text: string): void;
}

const AUTO_STEP_MS = 150;
const DOUBLE_TAP_MS = 260;
const CELEBRATION_MS = 2600;

export const useGame = (params: GameParams): GameController => {
  const env = useEnv();
  const variant = params.deal.options.variant;
  const [initial] = useState(() => {
    const save = env.profile.get();
    const saved = save.games[variant];
    if (params.resume && saved) {
      const resumed = sessionFromSaved(saved);
      if (resumed) return { session: resumed, seconds: saved.seconds, dailyDate: saved.dailyDate };
    }
    env.profile.update((current) => abandonGame(current, variant));
    return {
      session: startSession(params.deal),
      seconds: 0,
      dailyDate: params.dailyDate,
    };
  });

  const [session, setSession] = useState<Session>(initial.session);
  const [seconds, setSeconds] = useState(Math.floor(initial.seconds));
  const [shown, setShown] = useState<Hint | null>(null);
  const [won, setWon] = useState<WinSummary | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const sessionRef = useRef(session);
  const secondsRef = useRef(initial.seconds);
  const hintFor = useRef<Session["state"] | null>(null);
  const pausedRef = useRef(false);
  const finished = useRef(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const tapPending = useRef<{ key: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  /** The pile that just took an immediate tap. The card it exposed sits under the finger, so a second tap on the pile inside the window is the tail of a double-tap. */
  const lastTap = useRef<{ pile: string; at: number } | null>(null);
  const cancelAuto = useRef(false);
  const dailyDate = initial.dailyDate;

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  }, []);

  useEffect(() => {
    const all = timers.current;
    return () => {
      for (const timer of all) clearTimeout(timer);
      all.clear();
    };
  }, []);

  const setCurrent = useCallback((next: Session) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const persist = useCallback(
    (next: Session) => {
      const state = next.state;
      env.profile.update((save) =>
        next.log.length === 0 || isWon(state)
          ? setSavedGame(save, state.options.variant, null)
          : setSavedGame(
              save,
              state.options.variant,
              toSavedGame(next, secondsRef.current, dailyDate),
            ),
      );
    },
    [env.profile, dailyDate],
  );

  const reducedMotion = useCallback(
    (): boolean => env.profile.get().settings.reducedMotion || env.systemReducedMotion(),
    [env],
  );

  const finish = useCallback(
    (done: Session) => {
      if (finished.current) return;
      finished.current = true;
      const result = applyWin(env.profile.get(), {
        session: done,
        seconds: secondsRef.current,
        dailyDate,
        today: dateFromUtcMs(env.now()),
      });
      env.profile.update(() => result.save);
      // Optional online: queue a daily win for the leaderboard and sync the save. Fire and forget.
      env.online.gameWon(
        dailyDate === null
          ? null
          : {
              date: dailyDate,
              variant: done.state.options.variant,
              moves: encodeMoves(done.log),
              moveCount: done.log.length,
              seconds: secondsRef.current,
              seed: done.deal.seed,
              optionsKey: optionsKey(done.deal.options),
            },
      );
      setWon(result.summary);
      setCelebrating(true);
      env.feedback.fire("win");
      env.announcer.say(
        `You won in ${result.summary.moves} moves. ${result.summary.stars} ${result.summary.stars === 1 ? "star" : "stars"}.`,
      );
      later(() => setCelebrating(false), reducedMotion() ? 500 : CELEBRATION_MS);
    },
    [env, dailyDate, later, reducedMotion],
  );

  const refreshStuck = useCallback(
    (next: Session): boolean => !isWon(next.state) && isStuck(next.state),
    [],
  );
  const [stuck, setStuck] = useState(false);

  const runAuto = useCallback(
    (steps: readonly Move[] | null) => {
      const list = steps === null ? null : [...steps];
      const step = (): void => {
        if (cancelAuto.current) {
          cancelAuto.current = false;
          setAutoRunning(false);
          return;
        }
        const current = sessionRef.current;
        const m = list ? list.shift() : nextAutoMove(current.state);
        if (!m) {
          setAutoRunning(false);
          return;
        }
        const next = playMove(current, m);
        if (!next) {
          setAutoRunning(false);
          return;
        }
        commitRef.current(next, current, m, true);
        if (isWon(next.state)) {
          setAutoRunning(false);
          return;
        }
        later(step, reducedMotion() ? 30 : AUTO_STEP_MS);
      };
      setAutoRunning(true);
      later(step, reducedMotion() ? 30 : AUTO_STEP_MS);
    },
    [later, reducedMotion],
  );

  const commitRef = useRef<(next: Session, before: Session, m: Move, auto: boolean) => void>(
    () => undefined,
  );

  commitRef.current = (next, before, m, auto) => {
    setCurrent(next);
    setShown(null);
    hintFor.current = null;
    setNotice(null);
    const kind = m.kind;
    const foundation = kind === "tf" || kind === "wf" || kind === "cf";
    const completedRun =
      next.state.options.variant === "spider" &&
      next.state.foundation.length > before.state.foundation.length;
    if (kind === "draw" || kind === "recycle") {
      env.feedback.fire(next.state.options.variant === "spider" ? "deal" : "draw");
    } else if (foundation || completedRun) env.feedback.fire("foundation");
    else env.feedback.fire("place");
    if (hiddenCount(next.state) < hiddenCount(before.state)) env.feedback.fire("flip");
    env.announcer.say(
      completedRun
        ? "Completed a run"
        : `${moveText(before.state, m)}${auto ? " (automatic)" : ""}`,
    );
    persist(next);
    if (isWon(next.state)) {
      finish(next);
      return;
    }
    setStuck(refreshStuck(next));
    const settings = env.profile.get().settings;
    if (auto) return;
    if (settings.autoComplete && canAutoComplete(next.state)) {
      const steps = autoCompleteMoves(next.state);
      if (steps) runAuto(steps);
      return;
    }
    if (settings.autoMove && next.state.options.variant !== "spider" && nextAutoMove(next.state)) {
      runAuto(null);
    }
  };

  const reject = useCallback(() => {
    env.feedback.fire("illegal");
  }, [env]);

  const move = useCallback(
    (m: Move) => {
      if (won !== null || celebrating) return;
      cancelAuto.current = autoRunning;
      const before = sessionRef.current;
      const next = playMove(before, m);
      if (next === null) {
        reject();
        return;
      }
      commitRef.current(next, before, m, false);
    },
    [won, celebrating, autoRunning, reject],
  );

  const doTap = useCallback(
    (source: Source, preferFoundation: boolean) => {
      const state = sessionRef.current.state;
      const choice = tapChoice(state, source);
      const chosen = preferFoundation ? (choice.foundation ?? choice.primary) : choice.primary;
      if (chosen === null) {
        if (source.pile !== "stock" || state.stock.length > 0) reject();
        else {
          setNotice("Fill every column before dealing a new row.");
          env.announcer.say("Fill every column before dealing a new row.");
          reject();
        }
        return;
      }
      move(chosen);
    },
    [move, reject, env.announcer],
  );

  const tap = useCallback(
    (source: Source) => {
      if (won !== null || celebrating) return;
      if (autoRunning) {
        cancelAuto.current = true;
        return;
      }
      const key = `${source.pile}:${source.index}`;
      const pending = tapPending.current;
      if (pending && pending.key === key) {
        clearTimeout(pending.timer);
        timers.current.delete(pending.timer);
        tapPending.current = null;
        doTap(source, true);
        return;
      }
      if (pending) {
        clearTimeout(pending.timer);
        tapPending.current = null;
      }
      const now = Date.now();
      const recent = lastTap.current;
      lastTap.current = null;
      if (
        recent &&
        recent.pile === source.pile &&
        source.pile !== "stock" &&
        now - recent.at < DOUBLE_TAP_MS
      ) {
        // The first tap of this double-tap already moved; do not move the card it exposed.
        return;
      }
      const state = sessionRef.current.state;
      const choice = tapChoice(state, source);
      if (choice.ambiguous) {
        const timer = setTimeout(() => {
          tapPending.current = null;
          timers.current.delete(timer);
          doTap(source, false);
        }, DOUBLE_TAP_MS);
        timers.current.add(timer);
        tapPending.current = { key, timer };
        return;
      }
      lastTap.current = { pile: source.pile, at: now };
      doTap(source, false);
    },
    [won, celebrating, autoRunning, doTap],
  );

  const doUndo = useCallback(() => {
    const current = sessionRef.current;
    if (!canUndo(current) || won !== null) return;
    cancelAuto.current = true;
    setAutoRunning(false);
    const next = undo(current);
    setCurrent(next);
    setShown(null);
    setStuck(false);
    env.feedback.fire("undo");
    env.announcer.say("Undid the last move");
    persist(next);
  }, [won, env, setCurrent, persist]);

  const doRedo = useCallback(() => {
    const current = sessionRef.current;
    if (!canRedo(current) || won !== null) return;
    const next = redo(current);
    setCurrent(next);
    setShown(null);
    env.feedback.fire("place");
    env.announcer.say("Redid the move");
    persist(next);
    if (isWon(next.state)) finish(next);
  }, [won, env, setCurrent, persist, finish]);

  const showHint = useCallback(() => {
    const current = sessionRef.current;
    if (won !== null || env.profile.get().settings.hintLevel === "off") return;
    if (shown && hintFor.current === current.state) return;
    const found = findHint(current.state);
    if (found === null) {
      setNotice("No moves are left. Undo, or start a new deal.");
      env.announcer.say("No moves are left");
      env.feedback.fire("illegal");
      return;
    }
    const counted = consumeHint(current);
    setCurrent(counted);
    hintFor.current = current.state;
    setShown(found);
    env.feedback.fire("hint");
    env.announcer.say(found.text);
    persist(counted);
  }, [won, shown, env, setCurrent, persist]);

  const doAuto = useCallback(() => {
    const current = sessionRef.current;
    const steps = autoCompleteMoves(current.state);
    if (steps && !autoRunning) runAuto(steps);
  }, [autoRunning, runAuto]);

  const doRestart = useCallback(() => {
    const next = restart(sessionRef.current);
    secondsRef.current = 0;
    setSeconds(0);
    finished.current = false;
    setWon(null);
    setStuck(false);
    setCurrent(next);
    setShown(null);
    persist(next);
    env.announcer.say("Deal restarted");
  }, [env, setCurrent, persist]);

  useEffect(() => {
    const id = setInterval(() => {
      if (pausedRef.current || finished.current || sessionRef.current.log.length === 0) return;
      if (typeof document !== "undefined" && document.hidden) return;
      secondsRef.current += 1;
      setSeconds(Math.floor(secondsRef.current));
      if (secondsRef.current % 10 === 0) persist(sessionRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [persist]);

  useEffect(() => {
    const flush = (): void => {
      if (!finished.current) persist(sessionRef.current);
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", flush);
    };
  }, [persist]);

  const hintLevel = env.profile.get().settings.hintLevel;
  const shownMove = shown && hintLevel !== "off" ? shown.move : null;

  return {
    session,
    seconds,
    hint: shown,
    shownHint: shownMove,
    won,
    celebrating,
    autoRunning,
    canAuto: !won && canAutoComplete(session.state),
    stuck,
    canUndo: canUndo(session),
    canRedo: canRedo(session),
    dailyDate,
    notice,
    move,
    tap,
    reject,
    pick: () => env.feedback.fire("pick"),
    undo: doUndo,
    redo: doRedo,
    showHint,
    autoComplete: doAuto,
    restart: doRestart,
    pause: (paused) => {
      pausedRef.current = paused;
    },
    say: (text) => env.announcer.say(text),
  };
};
