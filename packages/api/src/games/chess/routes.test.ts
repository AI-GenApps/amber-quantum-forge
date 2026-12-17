import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { createChessCronRoutes } from "./cron-routes";
import { createChessRoutes } from "./routes";
import { harness } from "./test-helpers";

const token = (uid: string, provider = "anonymous") =>
  signAccessToken({
    sub: uid,
    uid,
    email: null,
    emailVerified: false,
    provider,
    admin: false,
  });

function build() {
  const h = harness();
  const app = new Hono();
  app.route("/games/chess", createChessRoutes({ service: h.service }));
  app.route(
    "/games/chess/cron",
    createChessCronRoutes({ service: h.service, cronSecret: "s3cret" }),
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
  return { h, app, call };
}

describe("authentication", () => {
  it("rejects every game route without a valid API JWT", async () => {
    const { call, app } = build();
    const routes: Array<[string, string]> = [
      ["GET", "/profile"],
      ["PUT", "/profile"],
      ["POST", "/rooms"],
      ["GET", "/rooms/ABCDEF"],
      ["POST", "/rooms/ABCDEF/join"],
      ["POST", "/rooms/ABCDEF/cancel"],
      ["POST", "/quickmatch"],
      ["GET", "/quickmatch/t1"],
      ["DELETE", "/quickmatch/t1"],
      ["GET", "/matches/active"],
      ["GET", "/matches/m1"],
      ["GET", "/matches/m1/events"],
      ["POST", "/matches/m1/move"],
      ["POST", "/matches/m1/resign"],
      ["POST", "/matches/m1/draw/offer"],
      ["POST", "/matches/m1/draw/accept"],
      ["POST", "/matches/m1/draw/decline"],
      ["POST", "/matches/m1/abort"],
      ["POST", "/matches/m1/claim-timeout"],
      ["POST", "/matches/m1/rematch/offer"],
      ["POST", "/matches/m1/rematch/accept"],
      ["POST", "/matches/m1/chat"],
      ["POST", "/training/daily"],
    ];
    for (const [method, path] of routes) {
      const res = await call(null, method, path, {});
      expect(res.status, `${method} ${path}`).toBe(401);
      expect(res.json.error.code).toBe("chess_authentication_required");
    }
    const garbage = await app.request("/games/chess/profile", {
      headers: { Authorization: "Bearer not-a-jwt" },
    });
    expect(garbage.status).toBe(401);
    const wrongScheme = await app.request("/games/chess/profile", {
      headers: { Authorization: `Basic ${await token("a")}` },
    });
    expect(wrongScheme.status).toBe(401);
  });
});

describe("HTTP flow", () => {
  it("sets a nickname, plays a room game with idempotent moves and stale-seq handling", async () => {
    const { call } = build();
    expect(
      (await call("alice", "PUT", "/profile", { nickname: "Alice" }, "google.com")).json.profile
        .nickname,
    ).toBe("Alice");
    const created = await call("alice", "POST", "/rooms", {
      baseSeconds: 300,
      incrementSeconds: 0,
      color: "white",
    });
    expect(created.status).toBe(201);
    const code = created.json.room.code as string;
    const joined = await call("bob", "POST", `/rooms/${code}/join`);
    expect(joined.status).toBe(200);
    const id = joined.json.match.id as string;

    const body = {
      clientMoveId: "http-move-0001",
      uci: "e2e4",
      expectedSeq: joined.json.match.seq,
    };
    const first = await call("alice", "POST", `/matches/${id}/move`, body);
    expect(first.status).toBe(200);
    expect(first.json.duplicate).toBe(false);
    const dup = await call("alice", "POST", `/matches/${id}/move`, body);
    expect(dup.json.duplicate).toBe(true);
    expect(dup.json.match.moves).toEqual(["e2e4"]);

    const stale = await call("bob", "POST", `/matches/${id}/move`, {
      clientMoveId: "http-move-0002",
      uci: "e7e5",
      expectedSeq: 1,
    });
    expect(stale.status).toBe(409);
    expect(stale.json.error.code).toBe("chess_stale_seq");
    expect(stale.json.match.seq).toBe(first.json.match.seq);

    const illegal = await call("bob", "POST", `/matches/${id}/move`, {
      clientMoveId: "http-move-0003",
      uci: "e7e3",
      expectedSeq: first.json.match.seq,
    });
    expect(illegal.status).toBe(400);
    expect(illegal.json.error.code).toBe("chess_illegal_move");

    const badBody = await call("bob", "POST", `/matches/${id}/move`, { uci: "e7e5" });
    expect(badBody.status).toBe(400);

    const events = await call("alice", "GET", `/matches/${id}/events?afterSeq=1`);
    expect(events.json.events.map((e: { seq: number }) => e.seq)).toEqual([2]);
    // Polling hears the same events as the sockets, without who made them.
    expect(events.json.events[0]).toMatchObject({ actorUid: null, clientId: null });

    const chat = await call("bob", "POST", `/matches/${id}/chat`, { phrase: "good_luck" });
    expect(chat.status).toBe(200);
    expect((await call("bob", "POST", `/matches/${id}/chat`, { phrase: "hello" })).status).toBe(
      400,
    );

    const active = await call("alice", "GET", "/matches/active");
    expect(active.json.matches).toHaveLength(1);

    expect((await call("alice", "POST", `/matches/${id}/draw/offer`)).status).toBe(409); // ply < 2
    expect((await call("bob", "POST", `/matches/${id}/abort`)).json.match.status).toBe("aborted");
    expect((await call("mallory", "GET", `/matches/${id}`)).status).toBe(403);
  });

  it("quick match over HTTP: ticket, poll, cancel rules", async () => {
    const { call } = build();
    const a = await call("alice", "POST", "/quickmatch", { baseSeconds: 180, incrementSeconds: 2 });
    expect(a.status).toBe(201);
    expect(a.json.ticket.status).toBe("waiting");
    const b = await call("bob", "POST", "/quickmatch", { baseSeconds: 180, incrementSeconds: 2 });
    expect(b.json.ticket.status).toBe("matched");
    const poll = await call("alice", "GET", `/quickmatch/${a.json.ticket.id}`);
    expect(poll.json.ticket.matchId).toBe(b.json.ticket.matchId);
    const cancel = await call("alice", "DELETE", `/quickmatch/${a.json.ticket.id}`);
    expect(cancel.status).toBe(409);
    expect(
      (await call("alice", "POST", "/quickmatch", { baseSeconds: 5, incrementSeconds: 0 })).status,
    ).toBe(400);
    expect(
      (await call("alice", "POST", "/quickmatch", { baseSeconds: 0, incrementSeconds: 3 })).status,
    ).toBe(400);
  });

  it("supports every required preset, custom and untimed controls on rooms", async () => {
    const { call } = build();
    const presets: Array<[number, number]> = [
      [60, 0],
      [120, 1],
      [180, 2],
      [300, 0],
      [600, 0],
      [900, 10],
      [420, 5],
      [0, 0],
    ];
    // One host each: a player may have only a few open rooms at once (`DEFAULT_CHESS_LIMITS`).
    for (const [index, [baseSeconds, incrementSeconds]] of presets.entries()) {
      const res = await call(`host${index}`, "POST", "/rooms", { baseSeconds, incrementSeconds });
      expect(res.status, `${baseSeconds}+${incrementSeconds}`).toBe(201);
    }
  });
});

describe("cron sweep", () => {
  it("is protected by CRON_SECRET and fails closed", async () => {
    const { app, h } = build();
    const missing = await app.request("/games/chess/cron/sweep-timeouts");
    expect(missing.status).toBe(401);
    const wrong = await app.request("/games/chess/cron/sweep-timeouts", {
      headers: { Authorization: "Bearer nope" },
    });
    expect(wrong.status).toBe(401);
    const userJwt = await app.request("/games/chess/cron/sweep-timeouts", {
      headers: { Authorization: `Bearer ${await token("alice")}` },
    });
    expect(userJwt.status).toBe(401);
    const ok = await app.request("/games/chess/cron/sweep-timeouts", {
      method: "POST",
      headers: { Authorization: "Bearer s3cret" },
    });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({
      timedOut: 0,
      paired: 0,
      expiredTickets: 0,
      expiredRooms: 0,
      botFilled: 0,
    });

    const open = new Hono().route(
      "/c",
      createChessCronRoutes({ service: h.service, cronSecret: undefined }),
    );
    expect(
      (await open.request("/c/sweep-timeouts", { headers: { Authorization: "Bearer " } })).status,
    ).toBe(401);
  });

  it("flags an abandoned match when the cron runs", async () => {
    const { app, h, call } = build();
    const created = await call("alice", "POST", "/rooms", {
      baseSeconds: 60,
      incrementSeconds: 0,
      color: "white",
    });
    const joined = await call("bob", "POST", `/rooms/${created.json.room.code}/join`);
    const id = joined.json.match.id as string;
    let m = joined.json.match;
    for (const [uid, uci] of [
      ["alice", "e2e4"],
      ["bob", "e7e5"],
    ] as const) {
      const res = await call(uid, "POST", `/matches/${id}/move`, {
        clientMoveId: `cron-move-${uci}`,
        uci,
        expectedSeq: m.seq,
      });
      m = res.json.match;
    }
    h.clock.now += 60_000;
    const res = await app.request("/games/chess/cron/sweep-timeouts", {
      headers: { Authorization: "Bearer s3cret" },
    });
    expect((await res.json()).timedOut).toBe(1);
    expect((await call("bob", "GET", `/matches/${id}`)).json.match.reason).toBe("timeout");
  });
});

describe("match reads carry no uid", () => {
  it("leaves both seats' uids out of every match response", async () => {
    const { call } = build();
    const created = await call("alice", "POST", "/rooms", {
      baseSeconds: 300,
      incrementSeconds: 0,
      color: "white",
    });
    const joined = await call("bob", "POST", `/rooms/${created.json.room.code}/join`);
    const id = joined.json.match.id as string;
    const moved = await call("alice", "POST", `/matches/${id}/move`, {
      clientMoveId: "no-uid-1",
      uci: "e2e4",
      expectedSeq: joined.json.match.seq,
    });
    const stale = await call("alice", "POST", `/matches/${id}/move`, {
      clientMoveId: "no-uid-2",
      uci: "d2d4",
      expectedSeq: 0,
    });
    const responses = {
      join: joined.json,
      move: moved.json,
      stale: stale.json,
      get: (await call("bob", "GET", `/matches/${id}`)).json,
      active: (await call("bob", "GET", "/matches/active")).json,
      resign: (await call("bob", "POST", `/matches/${id}/resign`)).json,
    };
    expect(stale.status).toBe(409);
    expect(stale.json.match).toBeDefined();
    for (const [name, json] of Object.entries(responses)) {
      // The room beside a join's match is the lobby's own object (it names its host).
      const text = JSON.stringify(name === "join" ? { match: json.match } : json);
      expect(text, name).not.toContain('"uid"');
      expect(text, name).not.toContain("alice");
      expect(text, name).not.toContain("bob");
    }
    expect(responses.get.match.white).toEqual({
      nickname: expect.any(String),
      rating: expect.any(Number),
    });
  });
});
