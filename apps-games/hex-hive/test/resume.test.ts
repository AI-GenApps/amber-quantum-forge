import { legalMoves } from "@web-games/hex-hive-core";
import { describe, expect, it } from "vitest";
import { makeEnv } from "./helpers/env";
import { live } from "./helpers/play";

describe("save and resume", () => {
  it("restores the exact game after a reload", async () => {
    const first = makeEnv({ seeds: [31337] });
    await first.env.boot();
    first.env.session.startClassic();
    for (let i = 0; i < 25; i += 1) {
      const state = live(first.env.session);
      first.env.session.swipe(
        legalMoves(state.history.present)[i % legalMoves(state.history.present).length] as 0,
      );
    }
    first.env.session.undo();
    const before = live(first.env.session);
    await first.env.profile.flush();

    // A reload: new services over the same storage.
    const second = makeEnv({ adapter: first.adapter });
    await second.env.boot();
    expect(second.env.profile.resume()).not.toBeNull();
    expect(second.env.session.continueSaved()).toBe(true);
    const after = live(second.env.session);
    expect(after.history.present).toEqual(before.history.present);
    expect(after.history.moves).toEqual(before.history.moves);
    expect(after.history.undosLeft).toBe(before.history.undosLeft);
    expect(after.mode).toBe("classic");
    expect(after.tiles.map((tile) => [tile.cell, tile.tier])).toEqual(
      before.tiles
        .map((tile) => [tile.cell, tile.tier])
        .sort((a, b) => (a[0] as number) - (b[0] as number)),
    );
    // And play goes on from there, one move further.
    const next = legalMoves(after.history.present)[0] as 0;
    expect(second.env.session.swipe(next)).toBe(true);
    expect(second.env.session.state.get()?.history.present.moves).toBe(
      before.history.present.moves + 1,
    );
  });

  it("has nothing to continue on a fresh install", async () => {
    const test = makeEnv();
    await test.env.boot();
    expect(test.env.session.continueSaved()).toBe(false);
  });

  it("discards a corrupt save instead of crashing", async () => {
    const test = makeEnv();
    test.adapter.entries.set("hex-hive.save", "{not json");
    await test.env.boot();
    expect(test.env.profile.get().save.gamesPlayed).toBe(0);
    expect(await test.env.adapter.get("hex-hive.save.corrupt")).toBe("{not json");
  });

  it("rejects a tampered resume (an impossible move list)", async () => {
    const test = makeEnv();
    test.adapter.entries.set(
      "hex-hive.save",
      JSON.stringify({
        v: 1,
        data: {
          version: 2,
          bestScore: 0,
          bestTier: 0,
          gamesPlayed: 0,
          daily: null,
          streak: { count: 0, lastDate: null },
          resume: { mode: "classic", seed: 1, date: null, moves: "zzzzzzzz" },
        },
      }),
    );
    await test.env.boot();
    expect(test.env.profile.resume()).toBeNull();
  });

  it("writes the resume after every move", async () => {
    const test = makeEnv({ seeds: [5] });
    await test.env.boot();
    test.env.session.startClassic();
    const state = live(test.env.session);
    test.env.session.swipe(legalMoves(state.history.present)[0] as 0);
    await test.env.profile.flush();
    const raw = JSON.parse((await test.adapter.get("hex-hive.save")) ?? "{}") as {
      data: { resume: { moves: string } };
    };
    expect(raw.data.resume.moves).toHaveLength(1);
  });
});
