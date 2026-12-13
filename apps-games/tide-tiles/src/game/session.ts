import {
  applyMove,
  dailySeed,
  encodeMoves,
  isOver,
  isWon,
  MAX_DAILY_ENTRIES,
  type Move,
  newGame,
  RECEDE_TIER,
  type Save,
  type State,
  scoreOf,
  type TideEvent,
} from "@web-games/tide-tiles-core";
import { spokenSwipe } from "../a11y/labels";
import type { FeedbackEvent } from "../feedback/events";
import { UNDO_LIMIT } from "../save/meta";
import { createSignal, type Signal } from "../state/signal";
import { t } from "../strings";
import { movesOf, replayStates } from "./replay";
import { advanceTiles, type Tiles, tilesFromBoard, withoutGhosts } from "./tiles";
import type { Burst, GameView, Mode, RunResult, SessionDeps, Snapshot, TideFx } from "./types";

/** How long a slide takes; ghost tiles are removed and merged tiles pop after it. */
export const SLIDE_MS = 130;
export const BURST_MS = 650;

export interface Session {
  readonly view: Signal<GameView | null>;
  /** Starts or resumes a run. "done" means today's daily board is already banked. */
  open(mode: Mode, resume: boolean): "ok" | "done";
  swipe(move: Move): boolean;
  undo(): boolean;
  /** Ends the current classic run (counted as a finished game) and starts a new one. */
  restart(): void;
  dismissWin(): void;
}

const trimDaily = (daily: Readonly<Record<string, number>>): Record<string, number> =>
  Object.fromEntries(
    Object.entries(daily)
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .slice(0, MAX_DAILY_ENTRIES),
  );

const FEEDBACK_ORDER: readonly FeedbackEvent[] = [
  "gameOver",
  "win",
  "tideRecede",
  "tideRise",
  "bigMerge",
  "merge",
  "move",
];

const feedbackFor = (events: readonly TideEvent[], winNow: boolean): FeedbackEvent => {
  const found = new Set<FeedbackEvent>(["move"]);
  if (winNow) found.add("win");
  for (const event of events) {
    if (event.type === "game-over") found.add("gameOver");
    else if (event.type === "tide-rise") found.add("tideRise");
    else if (event.type === "tide-recede") found.add("tideRecede");
    else if (event.type === "merge") found.add(event.tier >= RECEDE_TIER ? "bigMerge" : "merge");
  }
  return FEEDBACK_ORDER.find((event) => found.has(event)) ?? "move";
};

interface Run {
  mode: Mode;
  date: string | null;
  seed: number;
  moves: Move[];
  state: State;
  tiles: Tiles;
  history: Snapshot[];
  undosLeft: number;
  wonSeen: boolean;
}

export const createSession = (deps: SessionDeps): Session => {
  const { save, meta } = deps.services;
  const view = createSignal<GameView | null>(null);
  let run: Run | null = null;
  let token = 0;
  let nextBurst = 1;
  let bursts: readonly Burst[] = [];
  let tideFx: TideFx | null = null;
  let winPrompt = false;
  let result: RunResult | null = null;
  let lastMove: Move | null = null;
  let cancelTimers: Array<() => void> = [];

  const clearTimers = (): void => {
    for (const cancel of cancelTimers) cancel();
    cancelTimers = [];
  };

  const publish = (): void => {
    if (run === null) {
      view.set(null);
      return;
    }
    const current = run;
    const over = isOver(current.state);
    view.set({
      mode: current.mode,
      date: current.date,
      state: current.state,
      tiles: current.tiles.list,
      bursts,
      tideFx,
      token,
      over,
      winPrompt,
      undosLeft: current.undosLeft,
      canUndo:
        current.mode === "classic" && !over && current.history.length > 0 && current.undosLeft > 0,
      best: Math.max(save.get().bestScore, scoreOf(current.state)),
      result,
      lastMove,
    });
  };

  const persist = (): void => {
    if (run === null) return;
    const current = run;
    const encoded = encodeMoves(current.moves);
    const over = isOver(current.state);
    if (current.mode === "classic") {
      save.update((s) => ({
        ...s,
        run: over ? null : { seed: current.seed, moves: encoded },
      }));
      meta.update((m) => ({ ...m, undosLeft: current.undosLeft }));
    } else if (current.date !== null) {
      const date = current.date;
      meta.update((m) => ({ ...m, dailyRun: { date, moves: encoded, finished: over } }));
    }
  };

  /** Books a finished (or abandoned) run into the core save. */
  const finish = (current: Run, abandoned: boolean): RunResult | null => {
    const score = scoreOf(current.state);
    const outcome: RunResult = {
      mode: current.mode,
      date: current.date,
      score,
      tier: current.state.top,
      swipes: current.state.swipes,
      newBest: score > 0 && score > save.get().bestScore,
    };
    if (current.state.swipes === 0) return outcome;
    save.update((s): Save => {
      const daily =
        current.mode === "daily" && !abandoned && current.date !== null
          ? trimDaily({ ...s.daily, [current.date]: score })
          : s.daily;
      return {
        ...s,
        bestScore: Math.max(s.bestScore, score),
        bestTier: Math.max(s.bestTier, current.state.top),
        gamesPlayed: s.gamesPlayed + 1,
        totalSwipes: s.totalSwipes + current.state.swipes,
        daily,
        run: current.mode === "classic" ? null : s.run,
      };
    });
    const banked = current.mode === "daily" && !abandoned && current.date !== null;
    deps.onRunEnded?.(
      banked && current.date !== null
        ? { date: current.date, moves: encodeMoves(current.moves) }
        : null,
    );
    return outcome;
  };

  const begin = (next: Run): void => {
    clearTimers();
    run = next;
    token += 1;
    bursts = [];
    tideFx = null;
    winPrompt = false;
    result = null;
    lastMove = null;
    publish();
  };

  const fresh = (mode: Mode, date: string | null, seed: number): Run => {
    const state = newGame(seed);
    return {
      mode,
      date,
      seed,
      moves: [],
      state,
      tiles: tilesFromBoard(state.board),
      history: [],
      undosLeft: mode === "classic" ? UNDO_LIMIT : 0,
      wonSeen: false,
    };
  };

  const resumed = (
    mode: Mode,
    date: string | null,
    seed: number,
    encoded: string,
    undosLeft: number,
  ): Run | null => {
    const states = replayStates(seed, encoded);
    const last = states?.[states.length - 1];
    if (!states || !last || isOver(last)) return null;
    const history = states
      .slice(-1 - UNDO_LIMIT, -1)
      .map((state): Snapshot => ({ state, tiles: tilesFromBoard(state.board) }));
    return {
      mode,
      date,
      seed,
      moves: movesOf(encoded),
      state: last,
      tiles: tilesFromBoard(last.board),
      history,
      undosLeft: mode === "classic" ? undosLeft : 0,
      wonSeen: isWon(last),
    };
  };

  const startClassic = (resume: boolean): void => {
    const saved = save.get().run;
    const again =
      resume && saved !== null
        ? resumed("classic", null, saved.seed, saved.moves, meta.get().undosLeft)
        : null;
    if (again) {
      begin(again);
      return;
    }
    if (!resume && saved !== null) {
      // Starting over abandons the saved run: it still counts as a played game.
      const prior = resumed("classic", null, saved.seed, saved.moves, 0);
      if (prior) finish(prior, true);
    }
    meta.update((m) => ({ ...m, undosLeft: UNDO_LIMIT }));
    begin(fresh("classic", null, deps.services.randomSeed()));
    persist();
  };

  const startDaily = (): "ok" | "done" => {
    const today = deps.services.today();
    const saved = meta.get().dailyRun;
    if (save.get().daily[today] !== undefined) return "done";
    const seed = dailySeed(today);
    const again =
      saved !== null && saved.date === today && !saved.finished
        ? resumed("daily", today, seed, saved.moves, 0)
        : null;
    begin(again ?? fresh("daily", today, seed));
    if (again === null) persist();
    return "ok";
  };

  const swipe = (move: Move): boolean => {
    const current = run;
    if (current === null || result !== null || isOver(current.state)) return false;
    let step: ReturnType<typeof applyMove>;
    try {
      step = applyMove(current.state, move);
    } catch {
      deps.emit("illegal");
      deps.say(t("say.illegal"));
      return false;
    }
    const reduced = deps.reduced();
    const before = current.state;
    current.history = [...current.history, { state: before, tiles: current.tiles }].slice(
      -UNDO_LIMIT,
    );
    current.moves = [...current.moves, move];
    current.state = step.state;
    const advanced = advanceTiles(current.tiles, step.events, step.state.board);
    current.tiles = reduced ? withoutGhosts(advanced) : advanced;
    lastMove = move;
    token += 1;
    const own = token;

    const winNow = !current.wonSeen && isWon(step.state);
    if (winNow) {
      current.wonSeen = true;
      winPrompt = true;
    }
    const risen = step.events.find((event) => event.type === "tide-rise");
    const receded = step.events.find((event) => event.type === "tide-recede");
    const fxKind = receded ? "recede" : risen ? "rise" : null;
    tideFx = fxKind ? { kind: fxKind, token: own } : null;
    bursts = reduced
      ? []
      : step.events.flatMap((event) =>
          event.type === "merge"
            ? [
                {
                  id: nextBurst++,
                  cell: event.at,
                  tier: event.tier,
                  big: event.tier >= RECEDE_TIER,
                },
              ]
            : [],
        );

    if (isOver(step.state)) result = finish(current, false);
    persist();
    deps.emit(feedbackFor(step.events, winNow));
    deps.say(spokenSwipe(move, step.events, step.state, winNow));
    publish();

    if (!reduced) {
      cancelTimers.push(
        deps.after(SLIDE_MS + 30, () => {
          if (run !== current || token !== own) return;
          current.tiles = withoutGhosts(current.tiles);
          publish();
        }),
      );
      if (bursts.length > 0) {
        cancelTimers.push(
          deps.after(BURST_MS, () => {
            if (run !== current) return;
            bursts = [];
            publish();
          }),
        );
      }
    }
    return true;
  };

  return {
    view,
    open(mode, resume) {
      if (mode === "daily") return startDaily();
      startClassic(resume);
      return "ok";
    },
    swipe,
    undo() {
      const current = run;
      if (current === null || current.mode !== "classic" || result !== null) return false;
      const previous = current.history[current.history.length - 1];
      if (!previous || current.undosLeft <= 0) {
        deps.emit("illegal");
        return false;
      }
      clearTimers();
      current.history = current.history.slice(0, -1);
      current.moves = current.moves.slice(0, -1);
      current.state = previous.state;
      current.tiles = previous.tiles;
      current.undosLeft -= 1;
      bursts = [];
      tideFx = null;
      lastMove = null;
      token += 1;
      persist();
      deps.emit("undo");
      deps.say(t("say.undo", { left: current.undosLeft }));
      publish();
      return true;
    },
    restart() {
      if (run === null || run.mode !== "classic") return;
      startClassic(false);
    },
    dismissWin() {
      winPrompt = false;
      publish();
    },
  };
};
