import { dailySeed } from "@web-games/drop-fuse-core";
import { recordGameEvent } from "@web-games/kit";
import { chainBucket } from "../game/chain";
import { type Mode, type Run, restoreRun, startRun } from "../game/run";
import { finishRun, keepRun, type RunSummary, summaryOf } from "./actions";
import type { ProfileService } from "./store";

type RunListener = (summary: RunSummary) => void;

export interface RunService {
  /** The classic game in progress, or null. */
  resume(mode: Mode): Run | null;
  /** Starts a fresh classic game; a classic game in progress is finished (and counted) first. */
  startClassic(): Run;
  /** Today's daily board: resumes it, starts it, or returns null when it was played already. */
  startDaily(): Run | null;
  /** Persists a game in progress after every move. */
  keep(run: Run): void;
  /** Ends a game (game over, or the player gave up) and records its result. */
  finish(run: Run): RunSummary;
  /** G4 seam: called with every finished game (the leaderboard submits finished dailies). */
  subscribe(listener: RunListener): () => void;
  /** Finishes a daily left over from an earlier day. Call once when the app opens. */
  settleStale(): void;
}

export interface RunOptions {
  readonly today: () => string;
  readonly randomSeed?: () => number;
}

const defaultSeed = (): number => Math.floor(Math.random() * 0x1_0000_0000);

export const createRunService = (profiles: ProfileService, options: RunOptions): RunService => {
  const listeners = new Set<RunListener>();
  const seedOf = options.randomSeed ?? defaultSeed;

  const resumeClassic = (): Run | null => {
    const { save, app } = profiles.get();
    if (save.current === null) return null;
    return restoreRun("classic", save.current.seed, null, save.current.moves, app.classic);
  };

  const resumeDaily = (date: string): Run | null => {
    const { app } = profiles.get();
    if (app.dailyRun === null || app.dailyRun.date !== date) return null;
    return restoreRun("daily", dailySeed(date), date, app.dailyRun.moves, app.daily);
  };

  const service: RunService = {
    resume(mode) {
      return mode === "classic" ? resumeClassic() : resumeDaily(options.today());
    },
    startClassic() {
      const old = resumeClassic();
      if (old) service.finish(old);
      const run = startRun("classic", seedOf() >>> 0);
      profiles.update((profile) => keepRun(profile, run));
      return run;
    },
    startDaily() {
      const today = options.today();
      const { save } = profiles.get();
      if (save.daily !== null && save.daily.date === today) return null;
      const resumed = resumeDaily(today);
      if (resumed) return resumed;
      const run = startRun("daily", dailySeed(today), today);
      profiles.update((profile) => keepRun(profile, run));
      return run;
    },
    keep(run) {
      profiles.update((profile) => keepRun(profile, run));
    },
    finish(run) {
      profiles.update((profile) => finishRun(profile, run));
      const summary = summaryOf(run);
      if (summary.moves.length > 0) {
        recordGameEvent("fuse_run_ended", {
          mode: summary.mode,
          best_chain: chainBucket(summary.bestChain),
        });
      }
      for (const listener of [...listeners]) listener(summary);
      return summary;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    settleStale() {
      const run = profiles.get().app.dailyRun;
      if (run === null || run.date >= options.today()) return;
      const stale = resumeDaily(run.date);
      if (stale) service.finish(stale);
      else profiles.update((p) => ({ ...p, app: { ...p.app, dailyRun: null } }));
    },
  };
  return service;
};
