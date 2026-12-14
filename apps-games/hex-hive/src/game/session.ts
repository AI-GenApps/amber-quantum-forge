import { IllegalMoveError } from "@web-games/arcade-contract";
import {
  canUndo,
  core,
  type Direction,
  encodeMoves,
  type GameMode,
  type HexEvent,
  type History,
  isOver,
  legalMoves,
  play,
  type Resume,
  startHistory,
  UNDO_LIMIT,
  undo,
} from "@web-games/hex-hive-core";
import { recordGameEvent } from "@web-games/kit";
import type { Feedback } from "../feedback/events";
import { emitFeedback } from "../feedback/move";
import type { Profile } from "../save/profile";
import { createSignal, type Signal } from "../state/signal";
import { describeMove } from "./announce";
import { hasMerge, reaction } from "./reaction";
import type { BurstView, Outcome, SessionState } from "./status";
import { advanceTiles, tilesOf } from "./tiles";

export type { BurstView, Outcome, SessionState } from "./status";

export interface SessionDeps {
  readonly profile: Profile;
  /** The UTC date, `YYYY-MM-DD`. */
  readonly today: () => string;
  readonly newSeed: () => number;
  readonly feedback: Feedback;
  readonly announce: (text: string) => void;
}

type StartResult = "started" | "resumed" | "done" | "used";

export interface Session {
  readonly state: Signal<SessionState | null>;
  /** Starts a classic game from a fresh seed; a daily in progress is ended with its score so far. */
  startClassic(): void;
  /** Today's board: starts it, continues it, or refuses (`done`, `used`): one attempt per day. */
  startDaily(): StartResult;
  /** Continues the saved game; false when there is none. */
  continueSaved(): boolean;
  swipe(direction: Direction): boolean;
  undo(): boolean;
  dismissWin(): void;
  /** Drops the game from memory (the saved game stays). */
  leave(): void;
}

const rebuild = (resume: Resume, undosLeft: number): History | null => {
  const decoded = core.decodeMoves(resume.moves);
  if (!decoded.ok) return null;
  let history = startHistory(core.newGame(resume.seed), undosLeft);
  for (const move of decoded.moves) history = play(history, move).history;
  return history;
};

export const createSession = (deps: SessionDeps): Session => {
  const state = createSignal<SessionState | null>(null);
  let ids = 0;
  const nextId = (): number => {
    ids += 1;
    return ids;
  };

  const make = (
    mode: GameMode,
    seed: number,
    date: string | null,
    history: History,
    seq: number,
  ): SessionState => ({
    mode,
    seed,
    date,
    history,
    tiles: tilesOf(history.present.cells, nextId),
    ghosts: [],
    bursts: [],
    seq,
    over: false,
    pose: reaction(false, legalMoves(history.present).length, false),
    won: history.present.won,
    winPending: false,
    outcome: null,
  });

  const save = (current: SessionState): void => {
    deps.profile.setResume(
      {
        mode: current.mode,
        seed: current.seed,
        date: current.date,
        moves: encodeMoves(current.history.moves),
      },
      current.history.undosLeft,
    );
  };

  const finish = (current: SessionState): Outcome => {
    const before = deps.profile.get().save;
    const { present } = current.history;
    const after = deps.profile.finishGame(
      {
        mode: current.mode,
        seed: current.seed,
        date: current.date,
        moves: encodeMoves(current.history.moves),
        score: present.score,
        best: present.best,
      },
      present.won,
    );
    return {
      mode: current.mode,
      date: current.date,
      score: present.score,
      bestTier: present.best,
      moves: present.moves,
      won: present.won,
      newBestScore: present.score > before.bestScore,
      newBestTier: present.best > before.bestTier,
      streak: after.streak.count,
    };
  };

  /** Ends the saved daily with its score so far: starting another game gives the attempt up. */
  const settleSavedDaily = (): void => {
    const resume = deps.profile.resume();
    if (resume?.mode !== "daily") return;
    const history = rebuild(resume, 0);
    if (!history) {
      deps.profile.setResume(null, UNDO_LIMIT);
      return;
    }
    const { present } = history;
    deps.profile.finishGame(
      {
        mode: "daily",
        seed: resume.seed,
        date: resume.date,
        moves: resume.moves,
        score: present.score,
        best: present.best,
      },
      present.won,
    );
  };

  const begin = (mode: GameMode, seed: number, date: string | null): void => {
    const history = startHistory(core.newGame(seed));
    const next = make(mode, seed, date, history, (state.get()?.seq ?? 0) + 1);
    state.set(next);
    save(next);
    deps.announce(
      mode === "daily" ? `Daily hive for ${date}. Three tiles on the board.` : "New game.",
    );
  };

  const bursts = (events: readonly HexEvent[]): BurstView[] =>
    events.flatMap((event): BurstView[] => {
      if (event.type === "merge" && event.tier >= 5) {
        return [{ cell: event.to, tier: event.tier, big: false }];
      }
      return [];
    });

  const api: Session = {
    state,
    startClassic() {
      settleSavedDaily();
      begin("classic", deps.newSeed(), null);
    },
    startDaily() {
      const date = deps.today();
      const status = deps.profile.dailyStatus(date);
      if (status === "done" || status === "used") return status;
      if (status === "in-progress") return api.continueSaved() ? "resumed" : "used";
      deps.profile.beginDaily(date);
      begin("daily", core.dailySeed(date), date);
      return "started";
    },
    continueSaved() {
      const resume = deps.profile.resume();
      if (!resume) return false;
      const history = rebuild(resume, deps.profile.get().meta.undosLeft);
      if (!history || isOver(history.present)) return false;
      state.set(make(resume.mode, resume.seed, resume.date, history, (state.get()?.seq ?? 0) + 1));
      deps.announce(`Game restored. Score ${history.present.score}.`);
      return true;
    },
    swipe(direction) {
      const current = state.get();
      if (!current || current.over) return false;
      let step: ReturnType<typeof play>;
      try {
        step = play(current.history, direction);
      } catch (error) {
        if (!(error instanceof IllegalMoveError)) throw error;
        deps.feedback.emit("illegal");
        deps.announce("Nothing moves that way.");
        return false;
      }
      const { tiles, ghosts } = advanceTiles(current.tiles, step.events, nextId);
      const present = step.history.present;
      const over = step.events.some((event) => event.type === "gameOver");
      const winEvent = step.events.some((event) => event.type === "win");
      const next: SessionState = {
        ...current,
        history: step.history,
        tiles,
        ghosts,
        bursts: bursts(step.events),
        seq: current.seq + 1,
        over,
        pose:
          winEvent && !over
            ? "crowned"
            : reaction(
                current.pose === "concerned",
                legalMoves(present).length,
                hasMerge(step.events),
              ),
        won: present.won,
        winPending: current.winPending || winEvent,
        outcome: null,
      };
      deps.announce(describeMove(direction, step.events, present.score));
      emitFeedback(deps.feedback, step.events);
      if (over) {
        state.set({ ...next, outcome: finish(next) });
        recordGameEvent("hive_run_ended", { mode: next.mode, top_tier: present.best });
      } else {
        state.set(next);
        save(next);
      }
      return true;
    },
    undo() {
      const current = state.get();
      if (!current || current.over || !canUndo(current.history)) return false;
      const history = undo(current.history);
      const next: SessionState = {
        ...current,
        history,
        tiles: tilesOf(history.present.cells, nextId),
        pose: reaction(false, legalMoves(history.present).length, false),
        ghosts: [],
        bursts: [],
        seq: current.seq + 1,
        winPending: false,
      };
      state.set(next);
      save(next);
      deps.feedback.emit("undo");
      deps.announce(
        `Move undone. ${history.undosLeft} undos left. Score ${history.present.score}.`,
      );
      return true;
    },
    dismissWin() {
      const current = state.get();
      if (current?.winPending) state.set({ ...current, winPending: false, pose: "idle" });
    },
    leave() {
      state.set(null);
    },
  };
  return api;
};

const UNDOS_PER_GAME = UNDO_LIMIT;
