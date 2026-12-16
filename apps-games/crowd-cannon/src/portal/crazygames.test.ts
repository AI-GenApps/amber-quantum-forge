import { describe, expect, it } from "vitest";
import {
  CRAZYGAMES_SAVE_KEY,
  type CrazyGamesSdk,
  createCrazyGamesPortal,
  detectCrazyGamesSdk,
} from "./crazygames";

const flushAsync = async (): Promise<void> => {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
};

const fakeSdk = (
  options: { environment?: string; muteAudio?: boolean; saved?: string | null } = {},
) => {
  const log: string[] = [];
  const data = new Map<string, string>(options.saved ? [[CRAZYGAMES_SAVE_KEY, options.saved]] : []);
  let listener: ((settings: { muteAudio?: boolean }) => void) | null = null;
  const sdk: CrazyGamesSdk = {
    environment: options.environment ?? "crazygames",
    init: async () => void log.push("init"),
    game: {
      settings: { muteAudio: options.muteAudio ?? false },
      loadingStart: () => void log.push("loadingStart"),
      loadingStop: () => void log.push("loadingStop"),
      gameplayStart: () => void log.push("gameplayStart"),
      gameplayStop: () => void log.push("gameplayStop"),
      addSettingsChangeListener: (next) => {
        listener = next;
      },
      removeSettingsChangeListener: () => {
        listener = null;
      },
    },
    data: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
    },
  };
  return {
    sdk,
    log,
    data,
    change: (settings: { muteAudio?: boolean }) => listener?.(settings),
    hasListener: () => listener !== null,
  };
};

describe("CrazyGames portal", () => {
  it("sends init, loadingStart, loadingStop in that order, even though the game asks at once", async () => {
    const fake = fakeSdk();
    const portal = createCrazyGamesPortal({ sdk: fake.sdk });
    portal.loading();
    portal.ready();
    await portal.init();
    await flushAsync();
    expect(fake.log).toEqual(["init", "loadingStart", "loadingStop"]);
  });

  it("sends gameplayStart and gameplayStop around play, once per change", async () => {
    const fake = fakeSdk();
    const portal = createCrazyGamesPortal({ sdk: fake.sdk });
    await portal.init();
    const run = {};
    portal.battle("playing", { level: 1, run });
    portal.battle("playing", { level: 1, run });
    portal.battle("paused", { level: 1, run });
    portal.battle("playing", { level: 1, run });
    portal.battle("won", { level: 1, run });
    portal.battle("left", { level: 1, run });
    const retry = {};
    portal.battle("playing", { level: 2, run: retry });
    portal.battle("left", { level: null, run: retry });
    await flushAsync();
    expect(fake.log).toEqual([
      "init",
      "gameplayStart",
      "gameplayStop",
      "gameplayStart",
      "gameplayStop",
      "gameplayStart",
      "gameplayStop",
    ]);
  });

  it("starts muted when the SDK says muteAudio, and follows setting changes", async () => {
    const fake = fakeSdk({ muteAudio: true });
    const portal = createCrazyGamesPortal({ sdk: fake.sdk });
    const applied: Array<{ sound: boolean; music: boolean }> = [];
    const audio = { syncSettings: (e: { sound: boolean; music: boolean }) => void applied.push(e) };
    portal.attachAudio(audio);
    await portal.init();
    audio.syncSettings({ sound: true, music: true });
    expect(applied.at(-1)).toEqual({ sound: false, music: false });
    fake.change({ muteAudio: false });
    expect(applied.at(-1)).toEqual({ sound: true, music: true });
    portal.dispose();
    expect(fake.hasListener()).toBe(false);
  });

  it("saves through the Data module as one bundle", async () => {
    const fake = fakeSdk({ saved: JSON.stringify({ k: "old" }) });
    const portal = createCrazyGamesPortal({ sdk: fake.sdk });
    await portal.init();
    expect(await portal.storage?.get("k")).toBe("old");
    await portal.storage?.set("k", "new");
    expect(JSON.parse(fake.data.get(CRAZYGAMES_SAVE_KEY) ?? "{}")).toEqual({ k: "new" });
  });

  it("makes no SDK calls off CrazyGames (environment disabled) and still saves on the device", async () => {
    const fake = fakeSdk({ environment: "disabled" });
    const portal = createCrazyGamesPortal({ sdk: fake.sdk });
    portal.loading();
    portal.ready();
    portal.battle("playing", { level: 1, run: {} });
    await portal.init();
    await flushAsync();
    expect(fake.log).toEqual(["init"]);
    await portal.storage?.set("k", "v");
    expect(await portal.storage?.get("k")).toBe("v");
    expect(fake.data.size).toBe(0);
  });

  it("does not wait for an SDK that never answers", async () => {
    const fake = fakeSdk({ environment: "uninitialized" });
    fake.sdk.init = () => new Promise<void>(() => undefined);
    const portal = createCrazyGamesPortal({ sdk: fake.sdk, initWaitMs: 10 });
    await expect(portal.init()).resolves.toBeUndefined();
  });

  it("works on localhost and survives an init that throws", async () => {
    const fake = fakeSdk({ environment: "local" });
    const portal = createCrazyGamesPortal({ sdk: fake.sdk });
    portal.loading();
    await portal.init();
    await flushAsync();
    expect(fake.log).toEqual(["init", "loadingStart"]);
    const broken = fakeSdk();
    broken.sdk.init = async () => {
      throw new Error("boom");
    };
    const errors: string[] = [];
    await expect(
      createCrazyGamesPortal({ sdk: broken.sdk, onError: (c) => errors.push(c) }).init(),
    ).resolves.toBeUndefined();
    expect(errors).toEqual(["crazygames: init"]);
  });

  it("detects the global SDK and is quiet without it", () => {
    expect(detectCrazyGamesSdk({})).toBeNull();
    expect(detectCrazyGamesSdk({ CrazyGames: { SDK: fakeSdk().sdk } })).not.toBeNull();
    const portal = createCrazyGamesPortal({ sdk: null });
    expect(portal.storage).toBeNull();
    expect(() => portal.battle("playing", { level: 1, run: {} })).not.toThrow();
  });
});
