import type { ArcadeSaveRecord } from "@web-games/arcade-contract";
import { createSync, type SyncAdapter } from "@web-games/arcade-online";
import { core, type Direction, type Save, validateSave } from "@web-games/hex-hive-core";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { mergeHexSaves } from "../src/online/merge";

const save = (patch: Partial<Save> = {}): Save => ({ ...core.emptySave(), ...patch });
const resume = (moves: Direction[], seed = 77): NonNullable<Save["resume"]> => ({
  mode: "classic",
  seed,
  date: null,
  moves: core.encodeMoves(moves),
});

/** The real createSync over Hex Hive's own merge and progress number, with a one-save cloud. */
const harness = (initial: Save) => {
  const box = { local: initial };
  let cloud: ArcadeSaveRecord | null = null;
  const adapter: SyncAdapter<Save> = {
    saveVersion: core.saveVersion,
    load: async () => box.local,
    store: async (value) => {
      box.local = value;
    },
    validate: validateSave,
    merge: mergeHexSaves,
    progressOf: (value) => value.gamesPlayed,
  };
  const sync = createSync({
    configured: true,
    api: {
      getSave: async () => cloud,
      putSave: async (request) => {
        if (request.baseRevision !== (cloud?.revision ?? 0)) {
          return { status: "conflict", save: cloud as ArcadeSaveRecord };
        }
        cloud = {
          revision: (cloud?.revision ?? 0) + 1,
          version: request.version,
          payload: request.payload,
          updatedAt: "x",
        };
        return { status: "ok", save: cloud };
      },
    },
    auth: { token: async () => "t", uid: () => "guest-1" },
    storage: createMemoryAdapter(),
    metaKey: "meta",
    adapter,
    now: () => 1,
  });
  return { box, sync, cloud: () => cloud?.payload as Save | undefined };
};

describe("Hex Hive keeps the local game in progress when the player changes it", () => {
  it("a new classic game replaces the game in progress (no moves yet, same games played)", async () => {
    const h = harness(save({ gamesPlayed: 2, resume: resume([0, 1, 2, 3]) }));
    await h.sync.run();
    expect(h.cloud()?.resume?.moves).toBe(core.encodeMoves([0, 1, 2, 3]));
    h.box.local = save({ gamesPlayed: 2, resume: resume([], 99) });
    await h.sync.run();
    expect(h.box.local.resume?.seed).toBe(99);
    expect(h.cloud()?.resume?.seed).toBe(99);
  });

  it("an undo (fewer moves in the same game) stays undone", async () => {
    const h = harness(save({ gamesPlayed: 2, resume: resume([0, 1, 2, 3]) }));
    await h.sync.run();
    h.box.local = save({ gamesPlayed: 2, resume: resume([0, 1, 2]) });
    await h.sync.run();
    expect(h.box.local.resume?.moves).toBe(core.encodeMoves([0, 1, 2]));
    expect(h.cloud()?.resume?.moves).toBe(core.encodeMoves([0, 1, 2]));
  });

  it("a reset save (fewer games played than the cloud) still gets the cloud copy back", async () => {
    const h = harness(save({ gamesPlayed: 5, bestScore: 900 }));
    await h.sync.run();
    h.box.local = save();
    await h.sync.run();
    expect(h.box.local).toMatchObject({ gamesPlayed: 5, bestScore: 900 });
    expect(h.cloud()).toMatchObject({ gamesPlayed: 5, bestScore: 900 });
  });
});
