import { RELAY_SUBPROTOCOL, RELAY_WS_PATH, type RelayTokenClaims } from "@repo/match-core";
import type { Hono } from "hono";
import type { Logger } from "./log";
import type { RoomRegistry } from "./rooms";
import {
  authenticateUpgrade,
  CLOSE_SERVICE_RESTART,
  Connection,
  MAX_CLIENT_FRAME_BYTES,
} from "./ws";

/// Bun server: the WebSocket upgrade on `/v1/ws`, everything else to the Hono app.

export interface RelayServerOptions {
  app: Hono;
  rooms: RoomRegistry;
  tokenSecret: string;
  log: Logger;
  port: number;
  maxSockets: number;
  maxSocketsPerRoom: number;
  now?: () => number;
}

export interface RelayServer {
  readonly port: number;
  /** Stops accepting upgrades and closes every socket with 1012 (service restart). */
  stop(): Promise<void>;
}

interface SocketData {
  connection: Connection | null;
  claims: RelayTokenClaims;
}

/** Idle limit in seconds: three missed 25 s client pings. Bun also sends protocol pings. */
const IDLE_TIMEOUT_SECONDS = 75;

export function startRelayServer(options: RelayServerOptions): RelayServer {
  const now = options.now ?? Date.now;
  // Every open socket, joined or not: the global cap must hold for sockets that never `join`.
  const connections = new Set<Connection>();
  let stopping = false;

  const server = Bun.serve<SocketData>({
    port: options.port,
    async fetch(request, bunServer) {
      const url = new URL(request.url);
      if (url.pathname !== RELAY_WS_PATH) return options.app.fetch(request);
      if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
        return new Response("Upgrade Required", { status: 426 });
      }
      if (stopping || connections.size >= options.maxSockets) {
        return new Response("Unavailable", { status: 503, headers: { "retry-after": "5" } });
      }
      const result = await authenticateUpgrade(
        request.headers.get("sec-websocket-protocol"),
        options.tokenSecret,
        now(),
      );
      if (!result.ok) {
        options.log.warn("upgrade_rejected", { reason: result.reason });
        return Response.json({ error: result.reason }, { status: result.status });
      }
      const upgraded = bunServer.upgrade(request, {
        data: { connection: null, claims: result.claims },
        headers: { "sec-websocket-protocol": RELAY_SUBPROTOCOL },
      });
      return upgraded ? undefined : new Response("Upgrade failed", { status: 400 });
    },
    websocket: {
      maxPayloadLength: MAX_CLIENT_FRAME_BYTES,
      idleTimeout: IDLE_TIMEOUT_SECONDS,
      perMessageDeflate: false,
      open(ws) {
        const connection = new Connection({
          id: crypto.randomUUID(),
          claims: ws.data.claims,
          socket: {
            send: (data) => ws.send(data),
            close: (code, reason) => ws.close(code, reason),
            getBufferedAmount: () => ws.getBufferedAmount(),
          },
          rooms: options.rooms,
          log: options.log,
          maxSocketsPerRoom: options.maxSocketsPerRoom,
          now,
        });
        ws.data.connection = connection;
        connections.add(connection);
      },
      message(ws, message) {
        ws.data.connection?.onMessage(
          typeof message === "string" ? message : new Uint8Array(message),
        );
      },
      close(ws) {
        const connection = ws.data.connection;
        if (!connection) return;
        connections.delete(connection);
        connection.onClosed();
      },
    },
  });

  return {
    port: server.port ?? options.port,
    async stop() {
      stopping = true;
      for (const connection of Array.from(connections)) {
        connection.close(CLOSE_SERVICE_RESTART, "service_restart");
      }
      await server.stop();
    },
  };
}
