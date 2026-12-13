import { describe, expect, it } from "vitest";
import { build, dailySolution, sampleSave, TODAY } from "./test-helpers";

const populate = async (h: ReturnType<typeof build>, uid: string) => {
  await h.call(uid, "PUT", "/profile", { displayName: `Name ${uid}` });
  await h.call(uid, "PUT", "/save", { baseRevision: 0, schemaVersion: 2, payload: sampleSave() });
  for (const variant of ["klondike", "freecell"] as const) {
    const res = await h.call(uid, "POST", "/daily/result", {
      date: TODAY,
      variant,
      moves: dailySolution(variant, TODAY),
      timeMs: 90_000,
    });
    expect(res.status).toBe(201);
  }
};

describe("DELETE /account", () => {
  it("removes every Solitaire row of the caller and nothing of anyone else", async () => {
    const h = build();
    await populate(h, "leaving");
    await populate(h, "staying");
    const memory = h.memory;
    expect(memory?.players.size).toBe(2);
    expect(memory?.saves.size).toBe(2);
    expect(memory?.results.size).toBe(4);

    const res = await h.call("leaving", "DELETE", "/account");
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ deleted: true });
    expect(h.removed).toEqual(["leaving"]);

    expect([...(memory?.players.keys() ?? [])]).toEqual(["staying"]);
    expect([...(memory?.saves.keys() ?? [])]).toEqual(["staying"]);
    expect([...(memory?.results.values() ?? [])].map((r) => r.uid)).toEqual(["staying", "staying"]);

    const board = await h.call("staying", "GET", "/daily/leaderboard?variant=klondike");
    expect(board.json.total).toBe(1);
    expect(board.json.entries[0].displayName).toBe("Name staying");
    expect((await h.call("staying", "GET", "/save")).json.save.revision).toBe(1);
  });

  it("is idempotent and a no-op for a player without data", async () => {
    const h = build();
    await populate(h, "leaving");
    expect((await h.call("leaving", "DELETE", "/account")).status).toBe(200);
    expect((await h.call("leaving", "DELETE", "/account")).status).toBe(200);
    expect((await h.call("nobody", "DELETE", "/account")).json).toEqual({ deleted: true });
    expect(h.memory?.results.size).toBe(0);
  });

  it("lets the same uid start over with a fresh profile and no save", async () => {
    const h = build();
    await populate(h, "leaving");
    await h.call("leaving", "DELETE", "/account");
    expect((await h.call("leaving", "GET", "/save")).json).toEqual({ save: null });
    expect((await h.call("leaving", "GET", "/profile")).json.profile.displayName).toMatch(
      /^Player\d{4}$/,
    );
    const again = await h.call("leaving", "POST", "/daily/result", {
      date: TODAY,
      variant: "klondike",
      moves: dailySolution("klondike", TODAY),
      timeMs: 90_000,
    });
    expect(again.status).toBe(201);
  });

  it("deletes the data first and reports 503 when the sign-in account cannot be removed", async () => {
    const h = build();
    await populate(h, "leaving");
    h.failRemoval(true);
    const res = await h.call("leaving", "DELETE", "/account");
    expect(res.status).toBe(503);
    expect(res.json.error.code).toBe("solitaire_account_deletion_incomplete");
    expect(h.memory?.players.has("leaving")).toBe(false);
    expect(h.memory?.saves.has("leaving")).toBe(false);
    expect([...(h.memory?.results.values() ?? [])].some((r) => r.uid === "leaving")).toBe(false);
    h.failRemoval(false);
    expect((await h.call("leaving", "DELETE", "/account")).status).toBe(200);
    expect(h.removed).toEqual(["leaving"]);
  });
});
