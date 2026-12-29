import { afterAll, beforeAll, expect, it } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { session, version } from "@repo/duo-protocol";
import { verifyParty } from "./verify-party";
import { verifySaved } from "./verify-saved";
import { keepWranglerActive, startWrangler } from "./wrangler";

let origin: string;
let base: string;
let dir: string;
let dev: Awaited<ReturnType<typeof startWrangler>>;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "duo-test-"));
  dev = await startWrangler(["--env", "local", "--persist-to", dir]);
  origin = dev.origin;
  base = `${origin}/api/duo/v1/rooms`;
  expect((await fetch(origin)).ok).toBeTrue();
}, 35000);
afterAll(async () => {
  await dev?.stop();
  if (dir) await rm(dir, { recursive: true, force: true });
});
const post = (path: string, data: unknown, secret = "", source = origin) =>
  fetch(base + path, {
    method: "POST",
    headers: {
      Origin: source,
      "Content-Type": "application/json",
      Authorization: "Bearer " + secret,
    },
    body: JSON.stringify(data),
  });
const create = async () =>
  session.parse(await (await post("", { version, game: "tic-tac-toe" })).json());
it("validates before allocating", async () => {
  expect((await post("", {}, "", "https://invalid.example")).status).toBe(403);
  expect((await post("", "x".repeat(1500))).status).toBe(413);
  expect((await post("", { version, game: "poker" })).status).toBe(400);
  expect((await post("/" + "0".repeat(64) + "/ticket", {})).status).toBe(410);
  expect((await fetch(origin + "/api/missing")).status).toBe(404);
});
it("claims once, checks compatibility before consumption and invalidates on leave", async () => {
  const host = await create(),
    path = "/" + host.room;
  const claim = (v = version as string) =>
    post(path + "/join", { invite: host.invite, version: v });
  expect((await claim("old")).status).toBe(400);
  const results = await Promise.all([claim(), claim()]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  expect((await post(path + "/ticket", {}, host.invite)).status).toBe(403);
  expect((await post(path + "/ticket", {}, host.secret)).status).toBe(200);
  expect(
    (
      await fetch(base + path, {
        method: "DELETE",
        headers: { Origin: origin, Authorization: "Bearer " + host.secret },
      })
    ).ok,
  ).toBe(true);
  expect((await claim()).status).toBe(410);
});
it("burns tickets, replaces stale sockets and rejects gameplay on signaling", async () => {
  const host = await create(),
    path = "/" + host.room;
  const get = async () =>
    (await (await post(path + "/ticket", {}, host.secret)).json()) as { ticket: string };
  const open = async (auth: { ticket: string }) => {
    const ws = new WebSocket(base.replace("http", "ws") + path + "/signal", {
      headers: { Origin: origin },
    });
    const closed = new Promise<number>((resolve) => {
      ws.onclose = (e) => resolve(e.code);
    });
    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve();
      ws.onerror = reject;
    });
    ws.send(JSON.stringify({ type: "auth", ...auth }));
    return { ws, closed };
  };
  const first = await get();
  const a = await open(first);
  const replay = await open(first);
  expect(await replay.closed).toBe(1008);
  const b = await open(await get());
  expect(await a.closed).toBe(1000);
  b.ws.send(JSON.stringify({ type: "input" }));
  expect(await b.closed).toBe(1008);
});
it("limits ICE requests to paired seats and caps retries", async () => {
  const host = await create(),
    path = "/" + host.room;
  const get = () => post(path + "/ice", {}, host.secret);
  expect((await get()).status).toBe(403);
  expect((await post(path + "/join", { invite: host.invite, version })).ok).toBe(true);
  for (let i = 0; i < 4; i++) expect(await (await get()).json()).toEqual({ iceServers: [] });
  expect((await get()).status).toBe(429);
});
it("expires unauthenticated sockets without consuming the seat", async () => {
  const host = await create(),
    path = "/" + host.room;
  const ws = new WebSocket(base.replace("http", "ws") + path + "/signal", {
    headers: { Origin: origin },
  });
  const closed = new Promise<number>((resolve) => {
    ws.onclose = (e) => resolve(e.code);
  });
  expect(await keepWranglerActive(origin, closed)).toBe(1008);
  expect((await post(path + "/ticket", {}, host.secret)).ok).toBe(true);
}, 12000);
it(
  "serializes party approvals, rejects stale invites and protects seats",
  () => verifyParty(origin),
  15000,
);

it("keeps saved Party membership and results across reconnects", () => verifySaved(origin), 15000);

it("admits a room before choosing a game", async () => {
  const host = session.parse(await (await post("", { version, game: null })).json());
  const guest = session.parse(
    await (await post("/" + host.room + "/join", { version, invite: host.invite })).json(),
  );
  expect(host.game).toBeNull();
  expect(guest.game).toBeNull();
  expect(guest.games).toEqual(host.games);
});
it("limits native preflight and API responses to the two installed origins", async () => {
  for (const path of [base, origin + "/api/duo/v2/parties"]) {
    for (const source of [
      "https://thumbfoolery.localhost",
      "capacitor://thumbfoolery.localhost",
      "null",
      "https://thumbfoolery.localhost.example",
    ]) {
      const allowed = source.endsWith(".localhost");
      const headers = {
        Origin: source,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Content-Type, Authorization",
      };
      const pre = await fetch(path, { method: "OPTIONS", headers });
      expect(pre.status).toBe(allowed ? 204 : 403);
      expect(pre.headers.get("Access-Control-Allow-Origin")).toBe(allowed ? source : null);
      expect(pre.headers.has("Access-Control-Allow-Credentials")).toBe(false);
      expect(
        (
          await fetch(path, {
            method: "OPTIONS",
            headers: { ...headers, "Access-Control-Request-Headers": "X-Room" },
          })
        ).status,
      ).toBe(403);
      const res = await fetch(path, {
        method: "POST",
        headers: { Origin: source, "Content-Type": "application/json" },
        body: "{}",
      });
      expect(res.status).toBe(allowed ? 400 : 403);
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe(allowed ? source : null);
    }
  }
});

it("reports no minimum by default to both app origins", async () => {
  for (const source of ["https://thumbfoolery.localhost", "capacitor://thumbfoolery.localhost"]) {
    const res = await fetch(origin + "/api/duo/mobile", { headers: { Origin: source } });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(source);
    expect(await res.json()).toEqual({ minimumVersion: null });
  }
});
