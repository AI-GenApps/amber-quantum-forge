import { describe, expect, it } from "vitest";
import {
  createPlaygamaPortal,
  detectPlaygamaBridge,
  PLAYGAMA_SAVE_KEY,
  type PlaygamaBridge,
} from "./playgama";

const flushAsync = async (): Promise<void> => {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
};

const fakeBridge = (options: { audio?: boolean; saved?: unknown } = {}) => {
  const log: string[] = [];
  const messages: Array<[string, unknown]> = [];
  const stored = new Map<string, unknown>(
    options.saved === undefined ? [] : [[PLAYGAMA_SAVE_KEY, options.saved]],
  );
  const listeners = new Map<string, (value: never) => void>();
  const bridge: PlaygamaBridge = {
    initialize: async () => void log.push("initialize"),
    platform: {
      isAudioEnabled: options.audio ?? true,
      sendMessage: (message, opts) => {
        log.push(message);
        messages.push([message, opts]);
      },
      on: (event, listener) => void listeners.set(event, listener as (value: never) => void),
      off: (event) => void listeners.delete(event),
    },
    game: {
      visibilityState: "visible",
      on: (event, listener) => void listeners.set(event, listener as (value: never) => void),
      off: (event) => void listeners.delete(event),
    },
    storage: {
      get: async (key) => stored.get(key) ?? null,
      set: async (key, value) => void stored.set(key, value),
    },
  };
  const emit = (event: string, value: unknown): void =>
    (listeners.get(event) as (v: unknown) => void)(value);
  return { bridge, log, messages, stored, emit, listeners };
};

describe("Playgama portal", () => {
  it("initializes the Bridge first and sends game_ready last, once the first screen is up", async () => {
    const fake = fakeBridge();
    const portal = createPlaygamaPortal({ bridge: fake.bridge });
    portal.loading();
    portal.ready();
    await portal.init();
    await flushAsync();
    expect(fake.log).toEqual(["initialize", "game_ready"]);
  });

  it("sends the level messages with the campaign level, in order, and skips repeats", async () => {
    const fake = fakeBridge();
    const portal = createPlaygamaPortal({ bridge: fake.bridge });
    await portal.init();
    const run = {};
    portal.battle("playing", { level: 3, run });
    portal.battle("playing", { level: 3, run });
    portal.battle("paused", { level: 3, run });
    portal.battle("playing", { level: 3, run });
    portal.battle("won", { level: 3, run });
    portal.battle("left", { level: 3, run });
    await flushAsync();
    expect(fake.messages).toEqual([
      ["level_started", { world: "campaign", level: "3" }],
      ["level_paused", { world: "campaign", level: "3" }],
      ["level_resumed", { world: "campaign", level: "3" }],
      ["level_completed", { world: "campaign", level: "3" }],
    ]);
  });

  it("sends no level for a daily or practice run, and level_failed for a loss", async () => {
    const fake = fakeBridge();
    const portal = createPlaygamaPortal({ bridge: fake.bridge });
    await portal.init();
    const run = {};
    portal.battle("playing", { level: null, run });
    portal.battle("lost", { level: null, run });
    await flushAsync();
    expect(fake.messages).toEqual([
      ["level_started", undefined],
      ["level_failed", undefined],
    ]);
  });

  it("reads the save through Bridge storage and writes one bundle under save_v1", async () => {
    const fake = fakeBridge({ saved: JSON.stringify({ "crowd-cannon.profile": "old" }) });
    const portal = createPlaygamaPortal({ bridge: fake.bridge });
    await portal.init();
    expect(await portal.storage?.get("crowd-cannon.profile")).toBe("old");
    await portal.storage?.set("crowd-cannon.profile", "new");
    expect(JSON.parse(String(fake.stored.get(PLAYGAMA_SAVE_KEY)))).toEqual({
      "crowd-cannon.profile": "new",
    });
  });

  it("starts muted when the platform has sound off, and follows later audio events", async () => {
    const fake = fakeBridge({ audio: false });
    const portal = createPlaygamaPortal({ bridge: fake.bridge });
    const applied: Array<{ sound: boolean; music: boolean }> = [];
    const audio = { syncSettings: (e: { sound: boolean; music: boolean }) => void applied.push(e) };
    portal.attachAudio(audio);
    await portal.init();
    audio.syncSettings({ sound: true, music: true });
    expect(applied.at(-1)).toEqual({ sound: false, music: false });
    fake.emit("audio_state_changed", true);
    expect(applied.at(-1)).toEqual({ sound: true, music: true });
    fake.emit("audio_state_changed", false);
    expect(applied.at(-1)).toEqual({ sound: false, music: false });
  });

  it("pauses on the platform's pause state and when the game page is hidden", async () => {
    const fake = fakeBridge();
    const portal = createPlaygamaPortal({ bridge: fake.bridge });
    await portal.init();
    const seen: string[] = [];
    portal.lifecycle.onPause(() => seen.push("pause"));
    portal.lifecycle.onResume(() => seen.push("resume"));
    fake.emit("pause_state_changed", true);
    fake.emit("visibility_state_changed", "hidden");
    fake.emit("pause_state_changed", false);
    expect(seen).toEqual(["pause"]);
    fake.emit("visibility_state_changed", "visible");
    expect(seen).toEqual(["pause", "resume"]);
  });

  it("does not use the Bridge before initialize resolves and never throws when it fails", async () => {
    const fake = fakeBridge();
    const errors: string[] = [];
    fake.bridge.initialize = async () => {
      throw new Error("blocked");
    };
    const portal = createPlaygamaPortal({
      bridge: fake.bridge,
      onError: (context) => errors.push(context),
    });
    await expect(portal.init()).resolves.toBeUndefined();
    expect(errors).toContain("playgama: initialize");
  });

  it("detects the global bridge and falls back to a quiet portal without it", () => {
    expect(detectPlaygamaBridge({})).toBeNull();
    expect(detectPlaygamaBridge({ bridge: fakeBridge().bridge })).not.toBeNull();
    const portal = createPlaygamaPortal({ bridge: null });
    expect(portal.storage).toBeNull();
    expect(() => portal.ready()).not.toThrow();
  });

  it("stops listening when disposed", async () => {
    const fake = fakeBridge();
    const portal = createPlaygamaPortal({ bridge: fake.bridge });
    await portal.init();
    expect(fake.listeners.size).toBe(3);
    portal.dispose();
    expect(fake.listeners.size).toBe(0);
  });
});
