import { describe, expect, it, vi } from "vitest";
import { createMemoryAdapter } from "../save";
import { createConsent } from "./consent";
import { webStream } from "./stream";

const sink = () => ({ enable: vi.fn(), disable: vi.fn(), send: vi.fn() });

describe("per-game gameplay statistics", () => {
  it("drops pre-consent events and remembers a choice for only one game", async () => {
    const storage = createMemoryAdapter();
    const stream = sink();
    const store = createConsent("hive", storage, stream);
    store.record("boot", {});
    await store.ready;
    await store.choose(false);
    store.record("declined", {});
    expect(stream.enable).not.toHaveBeenCalled();
    await store.choose(true);
    store.record("bee_reaction_shown", { pose: "happy" });
    expect(stream.send).toHaveBeenCalledExactlyOnceWith("bee_reaction_shown", {
      pose: "happy",
      game_slug: "hive",
      design_version: "v1",
    });
    const another = createConsent("other", storage, stream);
    await another.ready;
    expect(another.snapshot().allowed).toBe(false);
    const restored = createConsent("hive", storage, stream);
    await restored.ready;
    expect(restored.snapshot().allowed).toBe(true);
    const saving = restored.choose(false);
    restored.record("after_revoke", {});
    await saving;
    expect(stream.send).toHaveBeenCalledTimes(1);
    expect(storage.entries.size).toBe(0);
  });

  it("stops other tabs on revocation, including during startup and storage clear", async () => {
    const storage = createMemoryAdapter({ "hive.usage.v1": "allow" });
    const stream = sink();
    const store = createConsent("hive", storage, stream);
    const revoked = { key: "hive.usage.v1", newValue: null };
    store.onStorage(revoked);
    await store.ready;
    expect(stream.enable).not.toHaveBeenCalled();
    await store.choose(true);
    store.onStorage({ key: "other.usage.v1", newValue: null });
    expect(store.snapshot().allowed).toBe(true);
    store.onStorage(revoked);
    store.record("after_revoke", {});
    expect(store.snapshot().allowed).toBe(false);
    await store.choose(true);
    store.onStorage({ key: null, newValue: null });
    store.record("after_clear", {});
    expect(stream.send).not.toHaveBeenCalled();
    expect(store.snapshot().allowed).toBe(false);
  });

  it("defaults to off on corrupt or unavailable storage", async () => {
    const storage = createMemoryAdapter({ "hive.usage.v1": "true" });
    const stream = sink();
    const store = createConsent("hive", storage, stream);
    await store.ready;
    storage.set = vi.fn().mockRejectedValue(new Error("quota"));
    await store.choose(true);
    expect(store.snapshot()).toMatchObject({ allowed: false, failed: true });
    expect(stream.enable).not.toHaveBeenCalled();
  });

  it("does not start a pending tag after revocation or replay dropped events", () => {
    const append = vi.spyOn(document.head, "appendChild").mockImplementation((node) => node);
    const stream = webStream("G-TEST12345");
    const layer: IArguments[] = [];
    Reflect.set(window, "dataLayer", layer);
    stream.enable();
    const script = append.mock.calls[0]?.[0];
    append.mockRestore();
    expect(script).toBeTruthy();
    stream.send("waiting", {});
    stream.disable();
    script?.dispatchEvent(new Event("load"));
    expect(layer).toHaveLength(0);
    stream.enable();
    stream.send("accepted", {});
    stream.disable();
    stream.send("revoked", {});
    expect(layer.map((item) => item[0])).toEqual(["js", "config", "event"]);
    expect(layer[1]?.[2]).toMatchObject({ allow_google_signals: false, send_page_view: false });
    expect(Reflect.get(window, "ga-disable-G-TEST12345")).toBe(true);
    Reflect.deleteProperty(window, "dataLayer");
  });
});
