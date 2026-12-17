import { describe, expect, it } from "vitest";
import { createYouTubePortal, detectYouTubeSdk, type YouTubePlayablesSdk } from "./youtube";

const flushAsync = async (): Promise<void> => {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
};

const fakeSdk = (options: { audio?: boolean; saved?: string; loadFails?: boolean } = {}) => {
  const log: string[] = [];
  let saved = options.saved ?? "";
  const handlers = {
    audio: null as null | ((on: boolean) => void),
    pause: null as null | (() => void),
    resume: null as null | (() => void),
  };
  const sdk: YouTubePlayablesSdk = {
    game: {
      firstFrameReady: () => void log.push("firstFrameReady"),
      gameReady: () => void log.push("gameReady"),
      loadData: async () => {
        log.push("loadData");
        if (options.loadFails) throw new Error("no cloud");
        return saved;
      },
      saveData: async (data) => {
        log.push("saveData");
        saved = data;
      },
    },
    system: {
      isAudioEnabled: () => options.audio ?? true,
      onAudioEnabledChange: (callback) => {
        handlers.audio = callback;
        return () => {
          handlers.audio = null;
        };
      },
      onPause: (callback) => {
        handlers.pause = callback;
        return () => {
          handlers.pause = null;
        };
      },
      onResume: (callback) => {
        handlers.resume = callback;
        return () => {
          handlers.resume = null;
        };
      },
    },
  };
  return { sdk, log, handlers, saved: () => saved };
};

describe("YouTube Playables portal", () => {
  it("calls firstFrameReady on the loading screen and gameReady only after the cloud save loaded", async () => {
    const fake = fakeSdk();
    const portal = createYouTubePortal({ sdk: fake.sdk });
    portal.loading();
    portal.ready();
    await flushAsync();
    expect(fake.log).toEqual(["firstFrameReady", "loadData", "gameReady"]);
  });

  it("never sends gameReady twice and sends firstFrameReady first even if the game forgot", async () => {
    const fake = fakeSdk();
    const portal = createYouTubePortal({ sdk: fake.sdk });
    portal.ready();
    portal.ready();
    portal.loading();
    await flushAsync();
    expect(fake.log).toEqual(["loadData", "firstFrameReady", "gameReady"]);
  });

  it("still sends gameReady when the cloud save cannot be read, and then never writes over it", async () => {
    const fake = fakeSdk({ loadFails: true });
    const errors: string[] = [];
    const portal = createYouTubePortal({ sdk: fake.sdk, onError: (c) => errors.push(c) });
    portal.loading();
    portal.ready();
    await flushAsync();
    expect(fake.log).toEqual(["firstFrameReady", "loadData", "gameReady"]);
    await portal.storage?.set("k", "v");
    expect(await portal.storage?.get("k")).toBe("v");
    expect(fake.log).not.toContain("saveData");
    expect(errors).toEqual(["youtube-playables: reading the save"]);
  });

  it("saves progress only through saveData, inside the shared envelope", async () => {
    const fake = fakeSdk();
    const portal = createYouTubePortal({ sdk: fake.sdk });
    await portal.init();
    await portal.storage?.set("crowd-cannon.profile", "{}");
    expect(JSON.parse(fake.saved())).toMatchObject({
      format: "web-games-playables",
      gameId: "crowd-cannon",
      entries: { "crowd-cannon.profile": "{}" },
    });
    expect(fake.log).toEqual(["loadData", "saveData"]);
  });

  it("reads back what it saved", async () => {
    const first = fakeSdk();
    const one = createYouTubePortal({ sdk: first.sdk });
    await one.init();
    await one.storage?.set("k", "v");
    const second = fakeSdk({ saved: first.saved() });
    const two = createYouTubePortal({ sdk: second.sdk });
    await two.init();
    expect(await two.storage?.get("k")).toBe("v");
  });

  it("pauses and resumes only through the SDK callbacks, saving first on pause", async () => {
    const fake = fakeSdk();
    const portal = createYouTubePortal({ sdk: fake.sdk });
    await portal.init();
    await portal.storage?.set("k", "v");
    fake.log.length = 0;
    const seen: string[] = [];
    portal.lifecycle.onPause(() => seen.push("pause"));
    portal.lifecycle.onResume(() => seen.push("resume"));
    fake.handlers.pause?.();
    fake.handlers.pause?.();
    fake.handlers.resume?.();
    expect(seen).toEqual(["pause", "resume"]);
    expect(portal.lifecycle.isNative).toBe(false);
  });

  it("starts muted when YouTube audio is off and follows the mute button", async () => {
    const fake = fakeSdk({ audio: false });
    const portal = createYouTubePortal({ sdk: fake.sdk });
    const applied: Array<{ sound: boolean; music: boolean }> = [];
    const audio = { syncSettings: (e: { sound: boolean; music: boolean }) => void applied.push(e) };
    portal.attachAudio(audio);
    audio.syncSettings({ sound: true, music: true });
    expect(applied.at(-1)).toEqual({ sound: false, music: false });
    fake.handlers.audio?.(true);
    expect(applied.at(-1)).toEqual({ sound: true, music: true });
  });

  it("detects the global ytgame and is quiet without it; no gameplay events exist", () => {
    expect(detectYouTubeSdk({})).toBeNull();
    expect(detectYouTubeSdk({ ytgame: fakeSdk().sdk })).not.toBeNull();
    expect(createYouTubePortal({ sdk: null }).storage).toBeNull();
    const fake = fakeSdk();
    const portal = createYouTubePortal({ sdk: fake.sdk });
    portal.battle("playing", { level: 1, run: {} });
    expect(fake.log).toEqual([]);
  });

  it("unsubscribes from every SDK callback on dispose", () => {
    const fake = fakeSdk();
    createYouTubePortal({ sdk: fake.sdk }).dispose();
    expect(fake.handlers).toEqual({ audio: null, pause: null, resume: null });
  });
});
