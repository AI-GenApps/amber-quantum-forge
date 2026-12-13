import { describe, expect, it } from "vitest";
import type { ArcadeStore, DailyResultRow } from "../store";

const T = Date.UTC(2026, 11, 13, 12, 0, 0);
const at = (seconds: number) => new Date(T + seconds * 1000);

/** Behaviour every `ArcadeStore` must show; run against the in-memory store and the Drizzle one. */
export function describeStoreContract(
  name: string,
  make: () => ArcadeStore,
  options: { skip?: boolean } = {},
) {
  const suite = describe.skipIf(options.skip ?? false);
  suite(`ArcadeStore contract: ${name}`, () => {
    // Postgres runs share one database, so every test works on its own uids and game id.
    const ids = () => {
      const tag = Math.random().toString(36).slice(2, 10);
      return { tag, game: `g-${tag}`, other: `o-${tag}`, u: (n: string) => `u-${n}-${tag}` };
    };
    const result = (
      id: ReturnType<typeof ids>,
      uid: string,
      score: number,
      extra: Partial<DailyResultRow> = {},
    ): DailyResultRow => ({
      uid,
      gameId: id.game,
      date: "2026-12-13",
      seed: 4_000_000_000,
      moves: "ABC",
      score,
      best: 5,
      movesCount: 10,
      createdAt: at(0),
      ...extra,
    });

    it("creates a player once and renames it", async () => {
      const store = make();
      const id = ids();
      const first = await store.ensurePlayer(id.u("a"), id.game, at(0));
      expect(first.displayName).toBeNull();
      expect((await store.ensurePlayer(id.u("a"), id.game, at(5))).createdAt).toEqual(
        first.createdAt,
      );
      const named = await store.setDisplayName(id.u("a"), id.game, "Ada", at(9));
      expect(named.displayName).toBe("Ada");
      expect(named.createdAt).toEqual(first.createdAt);
      expect((await store.setDisplayName(id.u("a"), id.game, null, at(10))).displayName).toBeNull();
      const created = await store.setDisplayName(id.u("b"), id.game, "Bo", at(11));
      expect(created.displayName).toBe("Bo");
    });

    it("writes saves with optimistic concurrency", async () => {
      const store = make();
      const id = ids();
      const u = id.u("a");
      expect(await store.getSave(u, id.game)).toBeNull();
      const first = await store.putSave(
        u,
        id.game,
        0,
        { saveVersion: 3, payload: { a: [1, { b: 2 }] } },
        at(1),
      );
      expect(first).toMatchObject({
        status: "ok",
        save: { revision: 1, saveVersion: 3, payload: { a: [1, { b: 2 }] } },
      });
      expect(
        await store.putSave(u, id.game, 0, { saveVersion: 3, payload: {} }, at(2)),
      ).toMatchObject({
        status: "conflict",
        save: { revision: 1 },
      });
      const second = await store.putSave(
        u,
        id.game,
        1,
        { saveVersion: 4, payload: { n: 2 } },
        at(3),
      );
      expect(second).toMatchObject({ status: "ok", save: { revision: 2, saveVersion: 4 } });
      expect(
        await store.putSave(u, id.game, 1, { saveVersion: 4, payload: {} }, at(4)),
      ).toMatchObject({
        status: "conflict",
        save: { revision: 2, payload: { n: 2 } },
      });
      expect(
        await store.putSave(id.u("z"), id.game, 7, { saveVersion: 1, payload: {} }, at(5)),
      ).toEqual({
        status: "conflict",
        save: null,
      });
      expect((await store.getSave(u, id.game))?.payload).toEqual({ n: 2 });
      expect(await store.getSave(u, id.other)).toBeNull();
    });

    it("lets exactly one of two racing writers win", async () => {
      const store = make();
      const id = ids();
      const u = id.u("a");
      const outcomes = await Promise.all(
        [1, 2, 3, 4].map((n) =>
          store.putSave(u, id.game, 0, { saveVersion: 1, payload: { n } }, at(n)),
        ),
      );
      expect(outcomes.filter((o) => o.status === "ok")).toHaveLength(1);
      await store.putSave(u, id.game, 1, { saveVersion: 1, payload: {} }, at(9));
      const next = await Promise.all(
        [1, 2, 3].map((n) =>
          store.putSave(u, id.game, 2, { saveVersion: 1, payload: { n } }, at(n)),
        ),
      );
      expect(next.filter((o) => o.status === "ok")).toHaveLength(1);
      expect((await store.getSave(u, id.game))?.revision).toBe(3);
    });

    it("keeps only the best daily result of a player and day", async () => {
      const store = make();
      const id = ids();
      const u = id.u("a");
      expect(await store.getDaily(u, id.game, "2026-12-13")).toBeNull();
      expect((await store.submitDaily(result(id, u, 100))).status).toBe("created");
      expect((await store.submitDaily(result(id, u, 100, { moves: "XYZ" }))).status).toBe("kept");
      const lower = await store.submitDaily(result(id, u, 50));
      expect(lower).toMatchObject({ status: "kept", result: { score: 100, moves: "ABC" } });
      const higher = await store.submitDaily(
        result(id, u, 200, { moves: "HIGH", createdAt: at(30) }),
      );
      expect(higher).toMatchObject({ status: "improved", result: { score: 200, moves: "HIGH" } });
      expect(await store.getDaily(u, id.game, "2026-12-13")).toMatchObject({
        score: 200,
        moves: "HIGH",
        seed: 4_000_000_000,
        createdAt: at(30),
      });
      expect((await store.submitDaily(result(id, u, 10, { date: "2026-12-12" }))).status).toBe(
        "created",
      );
    });

    it("lets exactly one of several racing first submissions create the row", async () => {
      const store = make();
      const id = ids();
      const outcomes = await Promise.all(
        [10, 20, 30, 40].map((score) => store.submitDaily(result(id, id.u("a"), score))),
      );
      expect(outcomes.filter((o) => o.status === "created")).toHaveLength(1);
      expect((await store.getDaily(id.u("a"), id.game, "2026-12-13"))?.score).toBe(40);
    });

    it("ranks by score, fewer moves, earlier time, then uid, and joins display names", async () => {
      const store = make();
      const id = ids();
      await store.setDisplayName(id.u("a"), id.game, "Ada", at(0));
      await store.submitDaily(result(id, id.u("e"), 100, { movesCount: 12, createdAt: at(1) }));
      await store.submitDaily(result(id, id.u("a"), 100, { movesCount: 9, createdAt: at(5) }));
      await store.submitDaily(result(id, id.u("b"), 100, { movesCount: 12, createdAt: at(1) }));
      await store.submitDaily(result(id, id.u("c"), 100, { movesCount: 12, createdAt: at(0) }));
      await store.submitDaily(result(id, id.u("d"), 300, { movesCount: 40, createdAt: at(9) }));
      await store.submitDaily(result(id, id.u("f"), 5));
      await store.submitDaily(result(id, id.u("x"), 999, { date: "2026-12-12" }));
      await store.submitDaily(result({ ...id, game: id.other }, id.u("y"), 999));
      const order = [id.u("d"), id.u("a"), id.u("c"), id.u("b"), id.u("e"), id.u("f")];
      const page = await store.leaderboard(id.game, "2026-12-13", 50);
      expect(page.total).toBe(6);
      expect(page.entries.map((e) => e.uid)).toEqual(order);
      expect(page.entries[1]?.displayName).toBe("Ada");
      expect(page.entries[0]?.displayName).toBeNull();
      for (const [index, uid] of order.entries()) {
        expect(await store.rankOf(uid, id.game, "2026-12-13")).toBe(index + 1);
      }
      expect(await store.rankOf(id.u("nobody"), id.game, "2026-12-13")).toBeNull();
      expect(await store.rankOf(id.u("x"), id.game, "2026-12-13")).toBeNull();
      const top = await store.leaderboard(id.game, "2026-12-13", 2);
      expect(top.entries.map((e) => e.uid)).toEqual(order.slice(0, 2));
      expect(top.total).toBe(6);
    });

    it("deletes one game or every game of a player and nothing else", async () => {
      const store = make();
      const id = ids();
      for (const uid of [id.u("a"), id.u("b")]) {
        for (const game of [id.game, id.other]) {
          await store.setDisplayName(uid, game, "N", at(0));
          await store.putSave(uid, game, 0, { saveVersion: 1, payload: {} }, at(1));
          await store.submitDaily(result({ ...id, game }, uid, 10));
        }
      }
      expect(await store.hasAnyData(id.u("a"))).toBe(true);
      await store.deletePlayerData(id.u("a"), id.game);
      expect(await store.getSave(id.u("a"), id.game)).toBeNull();
      expect(await store.getDaily(id.u("a"), id.game, "2026-12-13")).toBeNull();
      expect((await store.leaderboard(id.game, "2026-12-13", 9)).entries.map((e) => e.uid)).toEqual(
        [id.u("b")],
      );
      expect(await store.getSave(id.u("a"), id.other)).not.toBeNull();
      expect(await store.hasAnyData(id.u("a"))).toBe(true);
      await store.deletePlayerData(id.u("a"));
      expect(await store.hasAnyData(id.u("a"))).toBe(false);
      expect(await store.getDaily(id.u("a"), id.other, "2026-12-13")).toBeNull();
      expect(await store.hasAnyData(id.u("b"))).toBe(true);
      await store.deletePlayerData(id.u("a"));
      await store.deletePlayerData(id.u("b"));
      expect(await store.hasAnyData(id.u("b"))).toBe(false);
    });
  });
}
