import { describe, expect, it } from "vitest";
import { FAKE_GAME_ID, fakeCore, playGame } from "./fake-core";
import { harness, TODAY } from "./harness";

const G = `/${FAKE_GAME_ID}`;

async function populate(h: ReturnType<typeof harness>, uid: string) {
  const game = playGame(fakeCore.dailySeed(TODAY));
  for (const slug of [FAKE_GAME_ID, "fake-open"]) {
    await h.call(uid, "PUT", `/${slug}/profile`, { displayName: `Name ${slug}` });
    await h.call(uid, "PUT", `/${slug}/save`, {
      baseRevision: 0,
      version: 2,
      payload: { version: 2, coins: 4 },
    });
    await h.call(uid, "POST", `/${slug}/daily`, {
      date: TODAY,
      moves: fakeCore.encodeMoves(game.moves),
    });
  }
}

const hasAnything = async (h: ReturnType<typeof harness>, uid: string, slug: string) => {
  const save = (await h.call(uid, "GET", `/${slug}/save`)).json.save;
  const board = (await h.call(uid, "GET", `/${slug}/daily/leaderboard`)).json;
  const profile = (await h.call(uid, "GET", `/${slug}/profile`)).json.profile;
  return { save, rows: board.total, name: profile.displayName };
};

describe("account deletion", () => {
  it("per game: removes that game's rows and keeps the other game and other players", async () => {
    const h = harness();
    await populate(h, "u1");
    await populate(h, "u2");
    const res = await h.call("u1", "DELETE", `${G}/account`);
    expect(res).toEqual({ status: 200, json: { deleted: true } });
    expect(await hasAnything(h, "u1", FAKE_GAME_ID)).toEqual({ save: null, rows: 1, name: null });
    // rows: 1 is u2's; u1's own result is gone.
    expect((await h.call("u1", "GET", `${G}/daily/leaderboard`)).json.me).toBeNull();
    expect(await hasAnything(h, "u1", "fake-open")).toMatchObject({
      rows: 2,
      name: "Name fake-open",
    });
    expect((await h.call("u2", "GET", `${G}/save`)).json.save.revision).toBe(1);
    expect(h.removed).toEqual([]); // data of another game is left, so the sign-in stays
  });

  it("all games: removes every arcade row and then the identity", async () => {
    const h = harness();
    await populate(h, "u1");
    await populate(h, "u2");
    const res = await h.call("u1", "DELETE", "/account");
    expect(res).toEqual({ status: 200, json: { deleted: true } });
    expect(await h.store.hasAnyData("u1")).toBe(false);
    for (const slug of [FAKE_GAME_ID, "fake-open"]) {
      expect((await h.call("u1", "GET", `/${slug}/daily/leaderboard`)).json.me).toBeNull();
    }
    expect(h.removed).toEqual(["u1"]);
    expect(await h.store.hasAnyData("u2")).toBe(true);
  });

  it("removes the identity after the last game's data is deleted one game at a time", async () => {
    const h = harness();
    await populate(h, "u1");
    await h.call("u1", "DELETE", `${G}/account`);
    expect(h.removed).toEqual([]);
    await h.call("u1", "DELETE", "/fake-open/account");
    expect(h.removed).toEqual(["u1"]);
    expect(await h.store.hasAnyData("u1")).toBe(false);
  });

  it("is idempotent and fine for a player without data", async () => {
    const h = harness();
    expect((await h.call("ghost", "DELETE", "/account")).status).toBe(200);
    await populate(h, "u1");
    expect((await h.call("u1", "DELETE", "/account")).status).toBe(200);
    expect((await h.call("u1", "DELETE", "/account")).status).toBe(200);
  });

  it("reports 503 when the identity cannot be removed, and succeeds on retry", async () => {
    const h = harness({ failIdentityRemoval: true });
    await populate(h, "u1");
    const failed = await h.call("u1", "DELETE", "/account");
    expect(failed.status).toBe(503);
    expect(await h.store.hasAnyData("u1")).toBe(false); // the data is gone already
    h.fail.identity = false;
    expect((await h.call("u1", "DELETE", "/account")).status).toBe(200);
    expect(h.removed).toEqual(["u1"]);
  });

  it("lets a deleted player start over with revision 0", async () => {
    const h = harness();
    await populate(h, "u1");
    await h.call("u1", "DELETE", "/account");
    const res = await h.call("u1", "PUT", `${G}/save`, {
      baseRevision: 0,
      version: 2,
      payload: { version: 2, coins: 1 },
    });
    expect(res.json.save.revision).toBe(1);
  });
});
