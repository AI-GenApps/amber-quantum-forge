import { describe, expect, it } from "vitest";
import { onlineKeys } from "../src/keys";
import { createArcadeOnline } from "../src/online";
import { createSync } from "../src/sync";
import type { SyncAdapter } from "../src/sync-merge";
import { CONFIGURED, GAME, makeOnline, paths, type TestSave } from "./helpers";

const keys = onlineKeys(GAME);
const save = (games: number, note?: string): TestSave => ({
  version: 1,
  games,
  ...(note === undefined ? {} : { note }),
});
const puts = (m: ReturnType<typeof makeOnline>) => m.server.callsTo("PUT", paths.save);

describe("cloud sync", () => {
  it("uploads the local save the first time (base revision 0) and remembers the revision", async () => {
    const m = makeOnline({ local: save(5) });
    const state = await m.online.sync.run();
    expect(state.status).toBe("synced");
    expect(state.lastSyncedAtMs).toBe(m.now());
    expect(puts(m)[0]?.body).toEqual({ baseRevision: 0, version: 1, payload: save(5) });
    expect(m.server.player("guest-1").save?.revision).toBe(1);
    expect(JSON.parse(m.storage.entries.get(keys.syncMeta) ?? "{}")).toMatchObject({
      uid: "guest-1",
      revision: 1,
    });
  });

  it("does nothing when neither side changed, and pushes only local changes afterwards", async () => {
    const m = makeOnline({ local: save(5) });
    await m.online.sync.run();
    await m.online.sync.run();
    expect(puts(m)).toHaveLength(1);
    m.box.save = save(6);
    await m.online.sync.run();
    expect(puts(m)).toHaveLength(2);
    expect(puts(m)[1]?.body).toMatchObject({ baseRevision: 1, payload: save(6) });
  });

  it("a new device with an empty save takes the cloud save and does not upload", async () => {
    const m = makeOnline({ local: save(0) });
    m.server.writeSave("guest-1", save(12));
    const state = await m.online.sync.run();
    expect(state.status).toBe("synced");
    expect(m.box.save).toEqual(save(12));
    expect(puts(m)).toHaveLength(0);
    await m.online.sync.run();
    expect(puts(m)).toHaveLength(0);
  });

  it("a device with more progress than the cloud keeps its save and uploads it", async () => {
    const m = makeOnline({ local: save(20) });
    m.server.writeSave("guest-1", save(3));
    await m.online.sync.run();
    expect(m.box.save).toEqual(save(20));
    expect(puts(m)[0]?.body).toMatchObject({ baseRevision: 1, payload: save(20) });
    expect(m.server.player("guest-1").save?.payload).toEqual(save(20));
  });

  it("answers a 409 with a merge: another device wrote first and the cloud copy wins", async () => {
    const m = makeOnline({ local: save(5) });
    await m.online.sync.run();
    m.box.save = save(6);
    m.server.beforePut = () => {
      m.server.beforePut = null;
      m.server.writeSave("guest-1", save(30));
    };
    const state = await m.online.sync.run();
    expect(state.status).toBe("synced");
    expect(puts(m)).toHaveLength(2);
    expect(m.box.save).toEqual(save(30));
    expect(m.server.player("guest-1").save?.payload).toEqual(save(30));
  });

  it("a 409 where the local save is ahead retries on top of the new revision", async () => {
    const m = makeOnline({ local: save(5) });
    await m.online.sync.run();
    m.box.save = save(40);
    m.server.beforePut = () => {
      m.server.beforePut = null;
      m.server.writeSave("guest-1", save(7));
    };
    await m.online.sync.run();
    expect(puts(m)).toHaveLength(3);
    expect(puts(m)[2]?.body).toMatchObject({ baseRevision: 2, payload: save(40) });
    expect(m.server.player("guest-1").save?.payload).toEqual(save(40));
    expect(m.online.sync.state.get().status).toBe("synced");
  });

  it("reads the cloud copy with a GET when a 409 carries none", async () => {
    const m = makeOnline({ local: save(5) });
    await m.online.sync.run();
    m.box.save = save(40);
    m.server.bareConflict = true;
    m.server.beforePut = () => {
      m.server.beforePut = null;
      m.server.writeSave("guest-1", save(7));
    };
    const gets = m.server.callsTo("GET", paths.save).length;
    await m.online.sync.run();
    m.server.bareConflict = false;
    expect(m.server.callsTo("GET", paths.save).length).toBeGreaterThan(gets + 1);
    expect(m.server.player("guest-1").save?.payload).toEqual(save(40));
  });

  it("treats the revision 0 the server answers for a deleted cloud save as no copy", async () => {
    const m = makeOnline({ local: save(5) });
    const stored: unknown[] = [];
    const sync = createSync({
      configured: true,
      api: {
        getSave: async () => ({ revision: 2, version: 1, payload: save(1), updatedAt: "" }),
        putSave: async (request) => {
          stored.push(request);
          return request.baseRevision === 2
            ? {
                status: "conflict",
                save: { revision: 0, version: 1, payload: save(0), updatedAt: "" },
              }
            : {
                status: "ok",
                save: { revision: 1, version: 1, payload: request.payload, updatedAt: "" },
              };
        },
      },
      auth: { token: async () => "t", uid: () => "guest-1" },
      storage: m.storage,
      metaKey: keys.syncMeta,
      adapter: m.adapter,
      now: m.now,
    });
    expect((await sync.run()).status).toBe("synced");
    expect(stored).toMatchObject([{ baseRevision: 2 }, { baseRevision: 0, payload: save(5) }]);
  });

  it("uses the merge the game supplies, and stores and uploads the merged save", async () => {
    const m = makeOnline({ local: save(5, "local") });
    m.server.writeSave("guest-1", save(8, "cloud"));
    const adapter: SyncAdapter<TestSave> = {
      ...m.adapter,
      merge: (local, server) => ({
        choice: "merged",
        save: { version: 1, games: local.games + server.games },
      }),
    };
    const online = createArcadeOnline({
      gameId: GAME,
      config: CONFIGURED,
      storage: m.storage,
      fetch: m.fetchSpy,
      now: m.now,
      save: adapter,
      identity: m.firebase.identity,
    });
    expect((await online.sync.run()).status).toBe("synced");
    expect(m.box.save).toEqual(save(13));
    expect(m.server.player("guest-1").save?.payload).toEqual(save(13));
  });

  it("asks the player when the default merge is ambiguous, without blocking play or asking twice", async () => {
    const m = makeOnline({ local: save(5, "phone") });
    m.server.writeSave("guest-1", save(5, "tablet"));
    const state = await m.online.sync.run();
    expect(state.status).toBe("conflict");
    expect(state.conflict).toEqual({ localSummary: "5 games", serverSummary: "5 games" });
    expect(puts(m)).toHaveLength(0);
    expect(m.box.save.note).toBe("phone");
    const before = m.fetchSpy.mock.calls.length;
    expect((await m.online.sync.run()).status).toBe("conflict");
    expect(m.fetchSpy.mock.calls.length).toBe(before);
  });

  it("resolving the conflict with the device uploads it; with the cloud it replaces the local save", async () => {
    const local = makeOnline({ local: save(5, "phone") });
    local.server.writeSave("guest-1", save(5, "tablet"));
    await local.online.sync.run();
    expect((await local.online.sync.resolveConflict("local")).status).toBe("synced");
    expect(local.server.player("guest-1").save?.payload).toEqual(save(5, "phone"));
    expect(local.box.save.note).toBe("phone");

    const cloud = makeOnline({ local: save(5, "phone") });
    cloud.server.writeSave("guest-1", save(5, "tablet"));
    await cloud.online.sync.run();
    expect((await cloud.online.sync.resolveConflict("server")).status).toBe("synced");
    expect(cloud.box.save.note).toBe("tablet");
    expect(puts(cloud)).toHaveLength(0);
    expect(cloud.online.sync.state.get().conflict).toBeNull();
  });

  it("resolveConflict outside a conflict is a no-op", async () => {
    const m = makeOnline({ local: save(1) });
    expect((await m.online.sync.resolveConflict("local")).status).toBe("idle");
    expect(m.fetchSpy).not.toHaveBeenCalled();
  });

  it("goes offline without throwing or touching the local save, then recovers", async () => {
    const m = makeOnline({ local: save(5) });
    m.server.offline = true;
    const state = await m.online.sync.run();
    expect(state).toMatchObject({ status: "offline", errorCode: "network_error" });
    expect(m.box.save).toEqual(save(5));
    m.server.offline = false;
    expect((await m.online.sync.run()).status).toBe("synced");
  });

  it("treats a server fault as offline and a refused session as an error", async () => {
    const m = makeOnline({ local: save(5) });
    m.server.down = true;
    expect((await m.online.sync.run()).status).toBe("offline");
    m.server.down = false;
    m.server.rejectTokens = true;
    const state = await m.online.sync.run();
    expect(state.status).toBe("error");
    expect(state.errorCode).toBe("unauthorized");
  });

  it("never overwrites a cloud save it cannot read", async () => {
    const m = makeOnline({ local: save(5) });
    m.server.writeSave("guest-1", { nonsense: true });
    const state = await m.online.sync.run();
    expect(state).toMatchObject({ status: "error", errorCode: "server_save_invalid" });
    expect(puts(m)).toHaveLength(0);
    expect(m.box.save).toEqual(save(5));
  });

  it("gives up with an error when two devices keep winning the race", async () => {
    const m = makeOnline({ local: save(5) });
    await m.online.sync.run();
    m.box.save = save(6);
    m.server.beforePut = () => m.server.writeSave("guest-1", save(5, "racing"));
    const state = await m.online.sync.run();
    expect(state).toMatchObject({ status: "error", errorCode: "conflict_retry_exhausted" });
  });

  it("ignores bookkeeping that belongs to another uid", async () => {
    const m = makeOnline({ local: save(5) });
    await m.online.sync.run();
    await m.storage.set(
      keys.syncMeta,
      JSON.stringify({ uid: "someone-else", revision: 1, digest: "x" }),
    );
    m.server.writeSave("guest-1", save(5));
    // Same content: adopts the revision instead of looping or asking.
    const state = await m.online.sync.run();
    expect(state.status).toBe("synced");
    expect(JSON.parse(m.storage.entries.get(keys.syncMeta) ?? "{}").uid).toBe("guest-1");
  });

  it("coalesces overlapping runs and runs one more pass for the late caller", async () => {
    const m = makeOnline({ local: save(5) });
    const first = m.online.sync.run();
    m.box.save = save(9);
    const second = m.online.sync.run();
    await Promise.all([first, second]);
    expect(m.server.player("guest-1").save?.payload).toEqual(save(9));
    expect(m.online.sync.state.get().status).toBe("synced");
  });

  it("forget drops what is known about the cloud, keeping the local save", async () => {
    const m = makeOnline({ local: save(5) });
    await m.online.sync.run();
    await m.online.sync.forget();
    expect(m.storage.entries.has(keys.syncMeta)).toBe(false);
    expect(m.online.sync.state.get().status).toBe("idle");
    expect(m.box.save).toEqual(save(5));
  });

  it("reports unavailable and sends nothing when not configured", async () => {
    const m = makeOnline({
      local: save(5),
      config: { apiBase: "", firebase: null, fakeAuth: false },
    });
    const state = await m.online.sync.run();
    expect(state.status).toBe("unavailable");
    expect((await m.online.sync.resolveConflict("local")).status).toBe("unavailable");
    await m.online.sync.forget();
    expect(m.fetchSpy).not.toHaveBeenCalled();
  });
});
