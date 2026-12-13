import {
  core,
  decodeMoves,
  type FinishedGame,
  type GameMode,
  type Resume,
  recordFinishedGame,
  type Save,
  UNDO_LIMIT,
} from "@web-games/hex-hive-core";
import { createSignal, type Signal } from "../state/signal";
import { defaultMeta, type Meta } from "./meta";
import type { Stores } from "./stores";

export interface ProfileData {
  readonly save: Save;
  readonly meta: Meta;
}

/** `available` to play; `in-progress` to continue; `done` with a result; `used` when the attempt was abandoned. */
export type DailyStatus = "available" | "in-progress" | "done" | "used";

/** A finished game, passed to {@link Profile.onFinish} listeners (the G4 leaderboard queue). */
export interface FinishedRecord {
  readonly mode: GameMode;
  readonly seed: number;
  readonly date: string | null;
  readonly moves: string;
  readonly score: number;
  readonly best: number;
}

export interface Profile {
  readonly signal: Signal<ProfileData>;
  get(): ProfileData;
  /** Loads both stores; settles a daily left over from an earlier UTC day. */
  load(today: string): Promise<void>;
  /** The game to continue, or null. */
  resume(): Resume | null;
  setResume(resume: Resume | null, undosLeft: number): void;
  finishGame(record: FinishedRecord, won: boolean): Save;
  beginDaily(date: string): void;
  dailyStatus(date: string): DailyStatus;
  markOnboarded(): void;
  /** G4 seam: replaces the core save (cloud merge result) and keeps the app state consistent. */
  applySave(save: Save): void;
  onFinish(listener: (record: FinishedRecord) => void): () => void;
  /** Wipes progress but keeps the onboarding flag. */
  reset(): Promise<void>;
  /** Resolves once every queued write is on disk (tests, and before the app is suspended). */
  flush(): Promise<void>;
}

export const createProfile = (stores: Stores): Profile => {
  const signal = createSignal<ProfileData>({ save: core.emptySave(), meta: defaultMeta() });
  const listeners = new Set<(record: FinishedRecord) => void>();
  let writes: Promise<unknown> = Promise.resolve();

  const persist = (): void => {
    const { save, meta } = signal.get();
    writes = writes
      .then(() => Promise.all([stores.save.save(save), stores.meta.save(meta)]))
      .catch(() => undefined);
  };
  const commit = (change: (data: ProfileData) => ProfileData): void => {
    signal.set(change(signal.get()));
    persist();
  };

  const finishGame = (record: FinishedRecord, won: boolean): Save => {
    const finished: FinishedGame =
      record.date === null
        ? { mode: record.mode, score: record.score, best: record.best }
        : { mode: record.mode, score: record.score, best: record.best, date: record.date };
    const moves = decodeMoves(record.moves);
    commit(({ save, meta }) => ({
      save: recordFinishedGame(save, finished),
      meta: {
        ...meta,
        undosLeft: UNDO_LIMIT,
        totalMoves: meta.totalMoves + (moves.ok ? moves.moves.length : 0),
        wins: meta.wins + (won ? 1 : 0),
      },
    }));
    for (const listener of [...listeners]) listener(record);
    return signal.get().save;
  };

  return {
    signal,
    get: signal.get,
    async load(today) {
      const [save, meta] = await Promise.all([stores.save.load(), stores.meta.load()]);
      signal.set({ save: save.data, meta: meta.data });
      const resume = save.data.resume;
      if (resume?.mode === "daily" && resume.date !== null && resume.date < today) {
        const decoded = decodeMoves(resume.moves);
        const played = decoded.ok ? core.replay(resume.seed, decoded.moves) : null;
        if (played?.valid) {
          finishGame(
            {
              mode: "daily",
              seed: resume.seed,
              date: resume.date,
              moves: resume.moves,
              score: played.score,
              best: played.best,
            },
            false,
          );
        } else {
          commit(({ save: s, meta: m }) => ({ save: { ...s, resume: null }, meta: m }));
        }
      }
    },
    resume: () => signal.get().save.resume,
    setResume(resume, undosLeft) {
      commit(({ save, meta }) => ({ save: { ...save, resume }, meta: { ...meta, undosLeft } }));
    },
    finishGame,
    beginDaily(date) {
      commit(({ save, meta }) => ({ save, meta: { ...meta, dailyAttempt: date } }));
    },
    dailyStatus(date) {
      const { save, meta } = signal.get();
      if (save.daily?.date === date) return "done";
      if (save.resume?.mode === "daily" && save.resume.date === date) return "in-progress";
      return meta.dailyAttempt === date ? "used" : "available";
    },
    markOnboarded() {
      commit(({ save, meta }) => ({ save, meta: { ...meta, onboarded: true } }));
    },
    applySave(save) {
      commit(({ meta }) => ({ save, meta }));
    },
    onFinish(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async reset() {
      await writes;
      const { meta } = signal.get();
      signal.set({ save: core.emptySave(), meta: { ...defaultMeta(), onboarded: meta.onboarded } });
      persist();
      await writes;
    },
    async flush() {
      await writes;
    },
  };
};
