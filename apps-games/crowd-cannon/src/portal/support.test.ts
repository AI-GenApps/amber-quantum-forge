import type { StorageAdapter } from "@web-games/kit";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { attachSystemMute } from "./audio";
import { createBundleStorage, envelopeCodec, plainCodec } from "./bundle";
import { gateFrames } from "./frames";
import { createManualLifecycle } from "./lifecycle";
import { createTransitions } from "./transitions";
import type { BattleInfo } from "./types";

const run = { a: 1 };
const info = (level: number | null = 1, token: unknown = run): BattleInfo => ({
  level,
  run: token,
});

describe("battle transitions", () => {
  const record = () => {
    const log: string[] = [];
    const sink = (name: string) => () => void log.push(name);
    const feed = createTransitions({
      started: sink("started"),
      paused: sink("paused"),
      resumed: sink("resumed"),
      completed: sink("completed"),
      failed: sink("failed"),
      abandoned: sink("abandoned"),
    });
    return { log, feed };
  };

  it("reports a start, a pause, a resume and a win once each", () => {
    const { log, feed } = record();
    feed("playing", info());
    feed("playing", info());
    feed("paused", info());
    feed("paused", info());
    feed("playing", info());
    feed("won", info());
    feed("left", info());
    expect(log).toEqual(["started", "paused", "resumed", "completed"]);
  });

  it("reads a retry as a new start, also from the pause sheet", () => {
    const { log, feed } = record();
    feed("playing", info());
    feed("lost", info());
    const second = { b: 1 };
    feed("playing", info(1, second));
    feed("paused", info(1, second));
    feed("playing", info(1, { c: 1 }));
    expect(log).toEqual(["started", "failed", "started", "paused", "abandoned", "started"]);
  });

  it("reports leaving mid-battle, and nothing for leaving after a result", () => {
    const first = record();
    first.feed("playing", info());
    first.feed("left", info());
    expect(first.log).toEqual(["started", "abandoned"]);
    const second = record();
    second.feed("playing", info());
    second.feed("won", info());
    second.feed("left", info());
    expect(second.log).toEqual(["started", "completed"]);
  });

  it("ignores a result or a pause that has no battle in play", () => {
    const { log, feed } = record();
    feed("paused", info());
    feed("won", info());
    expect(log).toEqual([]);
  });
});

describe("bundle storage", () => {
  const backend = (initial: string | null) => {
    const state = { text: initial, saves: [] as string[], loadFails: false, saveFails: false };
    return {
      state,
      api: {
        load: async () => {
          if (state.loadFails) throw new Error("offline");
          return state.text;
        },
        save: async (text: string) => {
          if (state.saveFails) throw new Error("full");
          state.saves.push(text);
          state.text = text;
        },
      },
    };
  };
  const make = (
    initial: string | null,
    extra: { fallback?: StorageAdapter; maxBytes?: number } = {},
  ) => {
    const fake = backend(initial);
    const errors: string[] = [];
    const storage = createBundleStorage({
      name: "test",
      backend: fake.api,
      codec: plainCodec,
      maxBytes: extra.maxBytes ?? 1000,
      fallback: extra.fallback ?? createMemoryAdapter(),
      onError: (context) => errors.push(context),
    });
    return { fake, storage, errors };
  };

  it("loads the slot, writes the whole bundle on each change and flushes", async () => {
    const { fake, storage } = make(JSON.stringify({ a: "1" }));
    expect(await storage.get("a")).toBe("1");
    expect(await storage.get("missing")).toBeNull();
    await storage.set("b", "2");
    await storage.remove("a");
    await storage.flush();
    expect(JSON.parse(fake.state.text ?? "{}")).toEqual({ b: "2" });
    expect(fake.state.saves).toHaveLength(2);
  });

  it("starts empty for an empty or unreadable slot", async () => {
    expect(await make(null).storage.get("a")).toBeNull();
    expect(await make("").storage.get("a")).toBeNull();
    expect(await make("{{not json").storage.get("a")).toBeNull();
  });

  it("uses the fallback and never writes when the slot cannot be read", async () => {
    const fallback = createMemoryAdapter({ kept: "yes" });
    const { fake, storage, errors } = make(null, { fallback });
    fake.state.loadFails = true;
    expect(await storage.get("kept")).toBe("yes");
    await storage.set("x", "1");
    expect(await fallback.get("x")).toBe("1");
    expect(fake.state.saves).toEqual([]);
    expect(errors).toEqual(["test: reading the save"]);
  });

  it("keeps a too-big save in memory and reports it", async () => {
    const { fake, storage, errors } = make(null, { maxBytes: 20 });
    await storage.set("k", "x".repeat(100));
    expect(fake.state.saves).toEqual([]);
    expect(await storage.get("k")).toBe("x".repeat(100));
    expect(errors).toEqual(["test: save too big"]);
  });

  it("retries a failed write with the next change", async () => {
    const { fake, storage, errors } = make(null);
    fake.state.saveFails = true;
    await storage.set("k", "1");
    expect(errors).toEqual(["test: writing the save"]);
    fake.state.saveFails = false;
    await storage.flush();
    expect(JSON.parse(fake.state.text ?? "{}")).toEqual({ k: "1" });
  });
});

describe("codecs", () => {
  it("keeps the shared Playables envelope fields, so the shared kit can read the save", () => {
    const codec = envelopeCodec("crowd-cannon");
    const text = codec.encode({ k: "v" });
    expect(JSON.parse(text)).toEqual({
      format: "web-games-playables",
      version: 1,
      gameId: "crowd-cannon",
      entries: { k: "v" },
    });
    expect(codec.decode(text)).toEqual({ k: "v" });
  });

  it("keeps a slot that does not match as a backup instead of dropping it", () => {
    const codec = envelopeCodec("crowd-cannon");
    expect(codec.decode("hello")).toEqual({});
    expect(JSON.parse(codec.encode({})).backup).toBe("hello");
  });

  it("refuses a save from a newer version", () => {
    const newer = JSON.stringify({
      format: "web-games-playables",
      version: 2,
      gameId: "crowd-cannon",
      entries: {},
    });
    expect(() => envelopeCodec("crowd-cannon").decode(newer)).toThrow(/newer/);
  });

  it("drops values that are not strings in the plain bundle", () => {
    expect(plainCodec.decode(JSON.stringify({ a: 1 }))).toEqual({});
    expect(plainCodec.decode(JSON.stringify({ a: "1" }))).toEqual({ a: "1" });
  });
});

describe("portal mute", () => {
  it("applies the portal switch over the player's settings and restores them", () => {
    const applied: Array<{ sound: boolean; music: boolean }> = [];
    const audio = {
      syncSettings: (enabled: { sound: boolean; music: boolean }) => void applied.push(enabled),
    };
    const mute = attachSystemMute(audio, false);
    audio.syncSettings({ sound: true, music: true });
    expect(applied.at(-1)).toEqual({ sound: false, music: false });
    mute.setEnabled(true);
    expect(applied.at(-1)).toEqual({ sound: true, music: true });
    audio.syncSettings({ sound: true, music: false });
    mute.setEnabled(false);
    expect(applied.at(-1)).toEqual({ sound: false, music: false });
    mute.setEnabled(true);
    expect(applied.at(-1)).toEqual({ sound: true, music: false });
    mute.detach();
    audio.syncSettings({ sound: true, music: true });
    expect(applied.at(-1)).toEqual({ sound: true, music: true });
  });
});

describe("manual lifecycle", () => {
  it("flushes before the pause listeners run and ignores repeats", () => {
    const order: string[] = [];
    const lifecycle = createManualLifecycle(async () => void order.push("flush"));
    lifecycle.onPause(() => order.push("pause"));
    lifecycle.onResume(() => order.push("resume"));
    lifecycle.setPaused(true);
    lifecycle.setPaused(true);
    lifecycle.setPaused(false);
    expect(order).toEqual(["flush", "pause", "resume"]);
    expect(lifecycle.paused).toBe(false);
  });
});

describe("frame gate", () => {
  it("holds frames while paused and delivers them again on resume", () => {
    const queue: Array<(now: number) => void> = [];
    const base = (callback: (now: number) => void) => {
      queue.push(callback);
      return () => void queue.splice(queue.indexOf(callback), 1);
    };
    const lifecycle = createManualLifecycle();
    const seen: number[] = [];
    const frames = gateFrames(base, lifecycle);
    frames((now) => void seen.push(now));
    queue.shift()?.(1);
    expect(seen).toEqual([1]);
    frames((now) => void seen.push(now));
    lifecycle.setPaused(true);
    queue.shift()?.(2);
    expect(seen).toEqual([1]);
    expect(queue).toHaveLength(0);
    lifecycle.setPaused(false);
    queue.shift()?.(3);
    expect(seen).toEqual([1, 3]);
  });

  it("a cancelled frame is never delivered", () => {
    const queue: Array<(now: number) => void> = [];
    const base = (callback: (now: number) => void) => {
      queue.push(callback);
      return () => void queue.splice(queue.indexOf(callback), 1);
    };
    const lifecycle = createManualLifecycle();
    const callback = vi.fn();
    const cancel = gateFrames(base, lifecycle)(callback);
    lifecycle.setPaused(true);
    queue.shift()?.(1);
    cancel();
    lifecycle.setPaused(false);
    expect(queue).toHaveLength(0);
    expect(callback).not.toHaveBeenCalled();
  });
});
