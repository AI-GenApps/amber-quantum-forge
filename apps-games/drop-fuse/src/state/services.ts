import { utcDateOf } from "@web-games/arcade-contract";
import { createDefaultAdapter, type StorageAdapter } from "@web-games/kit";
import { markOnboarded, resetProgress } from "./actions";
import { createRunService, type RunService } from "./runs";
import { createSettingsService, type SettingsService } from "./settings";
import { createProfileService, type ProfileService } from "./store";

export interface Services {
  readonly adapter: StorageAdapter;
  readonly profile: ProfileService;
  readonly settings: SettingsService;
  readonly runs: RunService;
  /** Today's UTC date (the daily board changes at 00:00 UTC for everyone). */
  today(): string;
  start(): Promise<void>;
  finishOnboarding(): void;
  /** Wipes the save (statistics, streak, games in progress) but not the settings. */
  resetProgress(): Promise<void>;
}

export interface ServiceOptions {
  readonly adapter?: StorageAdapter;
  readonly now?: () => number;
  readonly randomSeed?: () => number;
}

export const createServices = (options: ServiceOptions = {}): Services => {
  const adapter = options.adapter ?? createDefaultAdapter();
  const now = options.now ?? Date.now;
  const today = (): string => utcDateOf(now());
  const profile = createProfileService(adapter);
  const settings = createSettingsService(adapter);
  const runs = createRunService(
    profile,
    options.randomSeed ? { today, randomSeed: options.randomSeed } : { today },
  );
  return {
    adapter,
    profile,
    settings,
    runs,
    today,
    async start() {
      await Promise.all([profile.load(), settings.load()]);
      runs.settleStale();
    },
    finishOnboarding() {
      profile.update(markOnboarded);
    },
    async resetProgress() {
      profile.update(() => resetProgress());
      await profile.flush();
    },
  };
};
