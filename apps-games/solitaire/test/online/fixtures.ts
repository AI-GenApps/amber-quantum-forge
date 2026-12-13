import { createMemoryAdapter, type StorageAdapter } from "@web-games/kit";
import {
  dailyDeal,
  defaultSave,
  encodeMoves,
  klondikeOptions,
  optionsKey,
  parseDate,
  recordGame,
  recordWinStars,
  type SolitaireSave,
  type VariantId,
  winnableDeal,
} from "@web-games/solitaire-core";
import { certifiedSolution } from "@web-games/solitaire-core/certified";
import { createOnline, type OnlineServices } from "../../src/online/service";
import { createProfileStore, type ProfileStore } from "../../src/state/profile";
import { MockBackend, MockIdentity, NOW } from "./backend";

/** A save with played games: `played` Klondike draw 1 games, `won` of them won. */
export const savedProgress = (played: number, won: number, base = defaultSave()): SolitaireSave => {
  let stats = base.stats;
  for (let index = 0; index < played; index++) {
    stats = recordGame(stats, {
      options: klondikeOptions(1),
      won: index < won,
      seconds: 100 + index,
      moves: 90 + index,
      score: 1000,
    });
  }
  return { ...base, stats };
};

export const withStars = (save: SolitaireSave, seed: number): SolitaireSave => ({
  ...save,
  stars: recordWinStars(save.stars, `${optionsKey(klondikeOptions(1))}:${seed}`, 0),
});

/** A game in progress: the first `count` moves of the certified line of winnable Klondike deal `index`. */
export const gameInProgress = (index: number, count: number, seconds = 30) => {
  const deal = winnableDeal(klondikeOptions(1), index);
  if (!deal) throw new Error("no winnable deal");
  const line = certifiedSolution(deal) ?? [];
  return {
    key: optionsKey(deal.options),
    seed: deal.seed,
    moves: encodeMoves(line.slice(0, count)),
    seconds,
    hints: 0,
    undos: 0,
    dailyDate: null,
  };
};

export const withGame = (
  save: SolitaireSave,
  variant: VariantId,
  game: ReturnType<typeof gameInProgress> | null,
): SolitaireSave => ({ ...save, games: { ...save.games, [variant]: game } });

/** The certified winning line of the daily deal of `variant` on `date`. */
export const dailyWin = (variant: VariantId, date: string) => {
  const parsed = parseDate(date);
  const daily = parsed === null ? null : dailyDeal(variant, parsed);
  if (daily === null) throw new Error("no daily deal");
  const line = certifiedSolution(daily.deal) ?? [];
  return { daily, line, moves: encodeMoves(line) };
};

export interface Rig {
  readonly backend: MockBackend;
  readonly identity: MockIdentity;
  readonly storage: StorageAdapter;
  readonly profile: ProfileStore;
  readonly online: OnlineServices;
  readonly scheduled: Array<{ run: () => void; delayMs: number }>;
  /** A second app instance on the same device storage, as after a restart. */
  restart(): Rig;
}

/** The factory `createEnv` takes: online services on a mock backend, sharing the app's own profile store. */
export const onlineFor =
  (
    backend: MockBackend,
    identity: MockIdentity,
    scheduled: Rig["scheduled"] = [],
    noLinker = false,
  ) =>
  (context: { readonly storage: StorageAdapter; readonly profile: ProfileStore }): OnlineServices =>
    createOnline({
      config: { apiBase: "https://api.test", firebase: null, fakeAuth: true },
      storage: context.storage,
      profileStore: context.profile,
      fetch: backend.fetch,
      now: () => backend.now,
      identity,
      linker: noLinker ? undefined : identity,
      schedule: (run, delayMs) => {
        const entry = { run, delayMs };
        scheduled.push(entry);
        return () => void scheduled.splice(scheduled.indexOf(entry), 1);
      },
    });

export interface RigOptions {
  readonly backend?: MockBackend;
  readonly identity?: MockIdentity;
  readonly storage?: StorageAdapter;
  readonly save?: SolitaireSave;
  readonly uid?: string;
  readonly noLinker?: boolean;
}

/** The online services wired to a mock backend and mock Firebase, on an in-memory device. */
export const makeRig = async (options: RigOptions = {}): Promise<Rig> => {
  const backend = options.backend ?? new MockBackend();
  const identity = options.identity ?? new MockIdentity(backend, options.uid ?? "uid-1");
  const storage = options.storage ?? createMemoryAdapter();
  const profile = createProfileStore(storage);
  await profile.load();
  if (options.save) profile.update(() => options.save as SolitaireSave);
  const scheduled: Rig["scheduled"] = [];
  const online = onlineFor(
    backend,
    identity,
    scheduled,
    options.noLinker === true,
  )({
    storage,
    profile,
  });
  return {
    backend,
    identity,
    storage,
    profile,
    online,
    scheduled,
    restart: () => {
      throw new Error("use restartRig");
    },
  };
};

export const restartRig = async (rig: Rig, save?: SolitaireSave): Promise<Rig> => {
  await rig.profile.flush();
  return makeRig({
    backend: rig.backend,
    identity: rig.identity,
    storage: rig.storage,
    ...(save ? { save } : {}),
  });
};

export { NOW };
