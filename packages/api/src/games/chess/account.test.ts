import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { accountKindFor } from "./account";
import { DELETED_PLAYER_NICKNAME } from "./contracts";
import { InMemoryChessStore } from "./memory-store";
import { createChessRoutes } from "./routes";
import { harness } from "./test-helpers";

const token = (uid: string, provider = "anonymous") =>
  signAccessToken({ sub: uid, uid, email: null, emailVerified: false, provider, admin: false });

function build() {
  const store = new InMemoryChessStore();
  const h = harness({ store });
  const removed: string[] = [];
  let failRemoval = false;
  const app = new Hono();
  app.route(
    "/games/chess",
    createChessRoutes({
      service: h.service,
      removeIdentity: async (uid) => {
        if (failRemoval) throw new Error("firebase down");
        removed.push(uid);
      },
    }),
  );
  const call = async (
    uid: string | null,
    method: string,
    path: string,
    body?: unknown,
    provider?: string,
  ) => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (uid) headers.Authorization = `Bearer ${await token(uid, provider)}`;
    const res = await app.request(`/games/chess${path}`, {
      method,
      headers,
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  return {
    h,
    store,
    call,
    removed,
    failRemoval: (value: boolean) => {
      failRemoval = value;
    },
  };
}

describe("account kind", () => {
  it("maps the provider claim", () => {
    expect(accountKindFor("u", "anonymous")).toBe("guest");
    expect(accountKindFor("u", "apple.com")).toBe("apple");
    expect(accountKindFor("u", "google.com")).toBe("google");
    expect(accountKindFor("u", "password")).toBe("other");
    expect(accountKindFor("u", undefined)).toBe("other");
    expect(accountKindFor("chess-test:bot", "chess-test")).toBe("other");
    expect(accountKindFor("chess-test:bot", "anonymous")).toBe("other");
  });

  it("is returned beside the profile on GET and PUT without changing the profile", async () => {
    const { call } = build();
    for (const [provider, kind] of [
      ["anonymous", "guest"],
      ["apple.com", "apple"],
      ["google.com", "google"],
      ["chess-test", "other"],
    ] as const) {
      const uid = provider === "chess-test" ? "chess-test:bot" : `u-${kind}`;
      const got = await call(uid, "GET", "/profile", undefined, provider);
      expect(got.json.account).toEqual({ kind });
      expect(Object.keys(got.json.profile).sort()).toEqual(
        ["games", "nickname", "provisional", "rating", "uid"].sort(),
      );
      const put = await call(uid, "PUT", "/profile", { nickname: `Renamed_${kind}` }, provider);
      expect(put.json.account).toEqual({ kind });
      expect(put.json.profile.nickname).toBe(
        kind === "guest" ? `guest_Renamed_${kind}` : `Renamed_${kind}`,
      );
    }
  });
});

describe("usernames over HTTP", () => {
  it("defaults by account kind, rejects bad names with 400 and taken names with 409", async () => {
    const { call } = build();
    const guest = await call("u-guest", "GET", "/profile", undefined, "anonymous");
    expect(guest.json.profile.nickname).toMatch(/^guest_player\d{4}$/);
    const linked = await call("u-linked", "GET", "/profile", undefined, "google.com");
    expect(linked.json.profile.nickname).toMatch(/^player\d{4}$/);

    const taken = await call("u-linked", "PUT", "/profile", { nickname: "Magnus_C" }, "google.com");
    expect(taken.json.profile.nickname).toBe("Magnus_C");
    const clash = await call("u-guest", "PUT", "/profile", { nickname: "magnus_c" }, "google.com");
    expect(clash.status).toBe(409);
    expect(clash.json.error.code).toBe("username_taken");
    const upper = await call("u-other", "PUT", "/profile", { nickname: "MAGNUS_C" }, "apple.com");
    expect(upper.status).toBe(409);

    const bad = await call("u-other", "PUT", "/profile", { nickname: "no spaces" }, "apple.com");
    expect(bad.status).toBe(400);
    expect(bad.json.error.code).toBe("invalid_username");
    const reserved = await call(
      "u-other",
      "PUT",
      "/profile",
      { nickname: "guest_pal" },
      "apple.com",
    );
    expect(reserved.json.error.code).toBe("invalid_username");
  });

  it("drops the guest_ prefix after the guest saves the profile with Google", async () => {
    const { call } = build();
    const put = await call("u-save", "PUT", "/profile", { nickname: "Hikaru" }, "anonymous");
    expect(put.json.profile.nickname).toBe("guest_Hikaru");
    const after = await call("u-save", "GET", "/profile", undefined, "google.com");
    expect(after.json.account).toEqual({ kind: "google" });
    expect(after.json.profile.nickname).toBe("Hikaru");
  });
});

describe("DELETE /account", () => {
  it("answers 401 without a valid token and removes nothing", async () => {
    const { call, removed } = build();
    const res = await call(null, "DELETE", "/account");
    expect(res.status).toBe(401);
    expect(res.json.error.code).toBe("chess_authentication_required");
    expect(removed).toEqual([]);
  });

  it("anonymises the player and removes the identity", async () => {
    const { call, removed, store } = build();
    await call("alice", "PUT", "/profile", { nickname: "Alice" }, "google.com");
    const res = await call("alice", "DELETE", "/account");
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ deleted: true });
    expect(removed).toEqual(["alice"]);
    const players = Array.from(store.snapshot().players.values());
    expect(players.map((p) => p.uid)).not.toContain("alice");
    expect(players).toHaveLength(1);
    expect(players[0]).toMatchObject({ nickname: DELETED_PLAYER_NICKNAME });
    expect(players[0]?.uid.startsWith("deleted:")).toBe(true);
  });

  it("is idempotent and also fine for a player with no chess data", async () => {
    const { call, removed } = build();
    await call("alice", "PUT", "/profile", { nickname: "Alice" }, "google.com");
    expect((await call("alice", "DELETE", "/account")).json).toEqual({ deleted: true });
    expect((await call("alice", "DELETE", "/account")).json).toEqual({ deleted: true });
    expect((await call("never-played", "DELETE", "/account")).json).toEqual({ deleted: true });
    expect(removed).toEqual(["alice", "alice", "never-played"]);
  });

  it("deletes admin test players too", async () => {
    const { call, removed } = build();
    await call("chess-test:bot", "PUT", "/profile", { nickname: "Test_bot" }, "chess-test");
    const res = await call("chess-test:bot", "DELETE", "/account", undefined, "chess-test");
    expect(res.json).toEqual({ deleted: true });
    expect(removed).toEqual(["chess-test:bot"]);
  });

  it("keeps the chess deletion and answers 503 when the identity cannot be removed, then succeeds on retry", async () => {
    const { call, failRemoval, removed, store } = build();
    await call("alice", "PUT", "/profile", { nickname: "Alice" }, "google.com");
    failRemoval(true);
    const failed = await call("alice", "DELETE", "/account");
    expect(failed.status).toBe(503);
    expect(failed.json.error.code).toBe("chess_account_deletion_incomplete");
    expect(Array.from(store.snapshot().players.keys())).not.toContain("alice");
    failRemoval(false);
    expect((await call("alice", "DELETE", "/account")).json).toEqual({ deleted: true });
    expect(removed).toEqual(["alice"]);
  });

  it("resigns an active match: the opponent wins, is notified and sees Deleted player", async () => {
    const { call, h, store } = build();
    await call("alice", "PUT", "/profile", { nickname: "Alice" }, "google.com");
    await call("bob", "PUT", "/profile", { nickname: "Bob" }, "google.com");
    const match = await h.startMatch(
      "alice",
      "bob",
      { baseSeconds: 300, incrementSeconds: 0 },
      true,
    );
    const moved = await h.play(match, "e2e4");
    const before = h.published.length;

    expect((await call("alice", "DELETE", "/account")).status).toBe(200);

    const seen = (await call("bob", "GET", `/matches/${moved.id}`)).json.match;
    expect(seen).toMatchObject({ status: "finished", result: "0-1", reason: "resign" });
    expect(seen.yourColor).toBe("black");
    expect(seen.white.nickname).toBe(DELETED_PLAYER_NICKNAME);
    expect(seen.white).not.toHaveProperty("uid");
    expect(JSON.stringify(seen)).not.toContain("deleted:");
    expect(seen.ratingChange.black).toBeGreaterThan(0);
    expect(seen.pgn).toContain(`[White "${DELETED_PLAYER_NICKNAME}"]`);
    expect(seen.pgn).toContain('[Black "Bob"]');
    expect(JSON.stringify(seen)).not.toContain("Alice");

    // Realtime path: the ended event reached the publisher for bob's socket.
    const published = h.published.slice(before);
    expect(published.map((e) => e.type)).toEqual(["ended"]);
    expect(published[0]?.payload).toMatchObject({ reason: "resign", result: "0-1" });

    // Replayed history carries no trace of the old identity.
    const events = (await call("bob", "GET", `/matches/${moved.id}/events`)).json.events as any[];
    const dump = JSON.stringify(events);
    expect(dump).not.toContain("alice");
    expect(dump).not.toContain("Alice");
    expect(events[0].payload.white).toMatchObject({ nickname: DELETED_PLAYER_NICKNAME });
    // Events no longer say who acted (uids leave the wire; see public-event.ts).
    expect(events.find((e) => e.type === "move").actorUid).toBeNull();

    // Nothing in the store still names alice.
    expect(
      JSON.stringify(store.snapshot(), (_k, v) => (v instanceof Map ? [...v] : v)),
    ).not.toContain('"alice"');
    // The opponent can still list and read the game afterwards.
    expect((await call("bob", "GET", "/matches/active")).json.matches).toEqual([]);
  });

  it("anonymises the black side and finished games too", async () => {
    const { call, h } = build();
    await call("alice", "PUT", "/profile", { nickname: "Alice" }, "google.com");
    await call("bob", "PUT", "/profile", { nickname: "Bob" }, "google.com");
    const match = await h.startMatch("alice", "bob");
    const finished = await h.service.resign("alice", match.id);
    expect(finished.status).toBe("finished");
    await call("bob", "DELETE", "/account");
    const seen = (await call("alice", "GET", `/matches/${match.id}`)).json.match;
    expect(seen.black.nickname).toBe(DELETED_PLAYER_NICKNAME);
    expect(seen.pgn).toContain(`[Black "${DELETED_PLAYER_NICKNAME}"]`);
    expect(seen.white.nickname).toBe("Alice");
  });

  it("cancels open quick-match tickets and rooms", async () => {
    const { call, h } = build();
    const room = (await call("alice", "POST", "/rooms", { baseSeconds: 300, incrementSeconds: 0 }))
      .json.room;
    const ticket = (
      await call("alice", "POST", "/quickmatch", { baseSeconds: 180, incrementSeconds: 2 })
    ).json.ticket;
    expect(ticket.status).toBe("waiting");
    await call("alice", "DELETE", "/account");
    expect((await h.service.getRoom(room.code)).status).toBe("cancelled");
    // A later quick-match request is not paired with the deleted player's ticket.
    const next = await call("bob", "POST", "/quickmatch", {
      baseSeconds: 180,
      incrementSeconds: 2,
    });
    expect(next.json.ticket.status).toBe("waiting");
  });
});
