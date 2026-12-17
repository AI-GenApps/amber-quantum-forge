import { afterEach, describe, expect, it } from "vitest";
import {
  createPlaygamaPortal,
  detectPlaygamaBridge,
  PLAYGAMA_SAVE_KEY,
  type PlaygamaBridge,
  type PlaygamaOptions,
} from "./playgama";
import type { Portal } from "./types";

const created: Portal[] = [];
const make = (options: PlaygamaOptions): Portal => {
  const portal = createPlaygamaPortal(options);
  created.push(portal);
  return portal;
};
afterEach(() => {
  for (const portal of created.splice(0)) portal.dispose();
});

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
    const portal = make({ bridge: fake.bridge });
    portal.loading();
    portal.ready();
    await portal.init();
    await flushAsync();
    expect(fake.log).toEqual(["initialize", "game_ready"]);
  });

  it("sends the level messages with the campaign level, in order, and skips repeats", async () => {
    const fake = fakeBridge();
    const portal = make({ bridge: fake.bridge });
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
    const portal = make({ bridge: fake.bridge });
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
    const portal = make({ bridge: fake.bridge });
    await portal.init();
    expect(await portal.storage?.get("crowd-cannon.profile")).toBe("old");
    await portal.storage?.set("crowd-cannon.profile", "new");
    expect(JSON.parse(String(fake.stored.get(PLAYGAMA_SAVE_KEY)))).toEqual({
      "crowd-cannon.profile": "new",
    });
  });

  it("starts muted when the platform has sound off, and follows later audio events", async () => {
    const fake = fakeBridge({ audio: false });
    const portal = make({ bridge: fake.bridge });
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
    const portal = make({ bridge: fake.bridge });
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
    const portal = make({
      bridge: fake.bridge,
      onError: (context) => errors.push(context),
    });
    await expect(portal.init()).resolves.toBeUndefined();
    expect(errors).toContain("playgama: initialize");
  });

  it("detects the global bridge and falls back to a quiet portal without it", () => {
    expect(detectPlaygamaBridge({})).toBeNull();
    expect(detectPlaygamaBridge({ bridge: fakeBridge().bridge })).not.toBeNull();
    const portal = make({ bridge: null });
    expect(portal.storage).toBeNull();
    expect(() => portal.ready()).not.toThrow();
  });

  it("stops listening when disposed", async () => {
    const fake = fakeBridge();
    const portal = make({ bridge: fake.bridge });
    await portal.init();
    expect(fake.listeners.size).toBe(3);
    portal.dispose();
    expect(fake.listeners.size).toBe(0);
  });

  it("pauses and mutes when the page itself is hidden, even without the Bridge event (rule 3.3.5)", async () => {
    const fake = fakeBridge();
    const portal = make({ bridge: fake.bridge });
    const applied: Array<{ sound: boolean; music: boolean }> = [];
    const audio = { syncSettings: (e: { sound: boolean; music: boolean }) => void applied.push(e) };
    portal.attachAudio(audio);
    await portal.init();
    const seen: string[] = [];
    portal.lifecycle.onPause(() => seen.push("pause"));
    portal.lifecycle.onResume(() => seen.push("resume"));
    const setHidden = (hidden: boolean): void => {
      Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    try {
      setHidden(true);
      audio.syncSettings({ sound: true, music: true });
      expect(seen).toEqual(["pause"]);
      expect(applied.at(-1)).toEqual({ sound: false, music: false });
      setHidden(false);
      audio.syncSettings({ sound: true, music: true });
      expect(seen).toEqual(["pause", "resume"]);
      expect(applied.at(-1)).toEqual({ sound: true, music: true });
      // The Bridge event still works and the two do not undo each other.
      fake.emit("visibility_state_changed", "hidden");
      setHidden(true);
      setHidden(false);
      expect(seen).toEqual(["pause", "resume", "pause"]);
      fake.emit("visibility_state_changed", "visible");
      expect(seen).toEqual(["pause", "resume", "pause", "resume"]);
    } finally {
      Reflect.deleteProperty(document, "hidden");
      portal.dispose();
    }
  });

  it("ignores the Escape key completely, so nothing else sees it (rule 1.5.2)", async () => {
    const fake = fakeBridge();
    const portal = make({ bridge: fake.bridge });
    const seen: string[] = [];
    const onKey = (event: KeyboardEvent): void => void seen.push(event.key);
    document.addEventListener("keydown", onKey);
    try {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "p", bubbles: true }));
      expect(seen).toEqual(["p"]);
      portal.dispose();
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(seen).toEqual(["p", "Escape"]);
    } finally {
      document.removeEventListener("keydown", onKey);
    }
  });
});
