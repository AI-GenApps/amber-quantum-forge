import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../../src/lib/jwt";
import { WsClient } from "./ws-client";

/**
 * Drives the real route handler through the real `upgradeWebSocket` from
 * `@vercel/functions`: the test stands in for the Vercel runtime by publishing
 * the request context (`Symbol.for("@vercel/request-context")`) that
 * `upgradeWebSocket` reads. The service behind it is the in-memory store.
 */
const REQUEST_CONTEXT = Symbol.for("@vercel/request-context");

const shared = vi.hoisted(() => ({ service: undefined as unknown }));

vi.mock("../../src/games/chess/routes", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../src/games/chess/routes")>();
  const { ChessService } = await import("../../src/games/chess/service");
  const { InMemoryChessStore } = await import("../../src/games/chess/memory-store");
  const service = new ChessService({
    store: new InMemoryChessStore(),
    publisher: {
      publish: async (matchId, events) => {
        const { getChessRealtime } = await import("../../src/games/chess/realtime");
        await getChessRealtime().publisher.publish(matchId, events);
      },
    },
  });
  shared.service = service;
  return { ...original, configuredChessService: () => service };
});

const tokenFor = (uid: string) =>
  signAccessToken({
    sub: uid,
    uid,
    email: null,
    emailVerified: false,
    provider: "anonymous",
    admin: false,
  });

describe("route handler with a simulated Vercel upgrade", () => {
  let server: Server;
  let port = 0;

  beforeAll(async () => {
    const { GET } = await import("../../../../apps/web/app/api/chess/ws/route");
    server = createServer();
    server.on("upgrade", async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers)) {
        if (typeof value === "string") headers.set(name, value);
      }
      const request = new Request(`http://${req.headers.host}${req.url}`, { headers });
      (globalThis as Record<symbol, unknown>)[REQUEST_CONTEXT] = {
        get: () => ({ upgradeWebSocket: () => ({ req, socket, head }) }),
      };
      const response = await GET(request);
      if (response.status !== 204) {
        socket.write(
          `HTTP/1.1 ${response.status} ${response.statusText || "Error"}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
        );
        socket.destroy();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    delete (globalThis as Record<symbol, unknown>)[REQUEST_CONTEXT];
    await new Promise((resolve) => server.close(resolve));
  });

  it("upgrades an authenticated participant and plays a move end to end", async () => {
    const { service } = shared as { service: import("../../src/games/chess/service").ChessService };
    const room = await service.createRoom("alice", {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
      hostColor: "white",
    });
    const matchId = (await service.joinRoom("bob", room.code)).match.id;

    const url = `ws://127.0.0.1:${port}/api/chess/ws`;
    const alice = await WsClient.open(`${url}?token=${await tokenFor("alice")}&matchId=${matchId}`);
    const bob = await WsClient.open(url, ["chess.v1", `bearer.${await tokenFor("bob")}`]);
    expect(bob.protocol).toBe("chess.v1");
    for (const client of [alice, bob]) {
      client.send({ t: "join", matchId, ref: "j" });
      await client.waitFor(
        (frames) => frames.some((e) => e.frame.t === "ack" && e.frame.ref === "j"),
        "join",
      );
    }
    expect(alice.of("snapshot")[0]?.frame).toMatchObject({ seq: 1, match: { yourColor: "white" } });

    alice.send({
      t: "move",
      clientMoveId: "route-move-0001",
      uci: "e2e4",
      expectedSeq: 1,
      thinkMs: 0,
    });
    await bob.eventAt(2);
    expect(bob.events().at(-1)).toMatchObject({ type: "move", payload: { uci: "e2e4" } });
    alice.kill();
    bob.kill();
  });

  it("refuses unauthenticated and non-participant upgrades before any socket exists", async () => {
    const { service } = shared as { service: import("../../src/games/chess/service").ChessService };
    const room = await service.createRoom("carol", {
      baseSeconds: 300,
      incrementSeconds: 0,
      rated: false,
      hostColor: "white",
    });
    const matchId = (await service.joinRoom("dave", room.code)).match.id;
    const url = `ws://127.0.0.1:${port}/api/chess/ws`;
    await expect(WsClient.open(url)).rejects.toThrow(/401/);
    await expect(
      WsClient.open(`${url}?token=${await tokenFor("mallory")}&matchId=${matchId}`),
    ).rejects.toThrow(/403/);
  });
});
