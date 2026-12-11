import { randomBytes } from "node:crypto";
import type { WebSocket } from "ws";
import { ChessRealtimePublisher } from "../publish";
import { configuredChessService, setChessEventPublisher } from "../routes";
import type { ChessService } from "../service";
import { authenticateChessSocket, type SocketAuthResult } from "./auth";
import { type FanoutBus, InProcessBus } from "./bus";
import { ChessRealtimeHub, type RealtimeHubOptions } from "./hub";
import { NodeRedisPort } from "./node-redis-port";
import { RedisFanoutBus } from "./redis-bus";
import { ChessSocketSession, type SocketLike } from "./session";

export { authenticateChessSocket, extractSocketToken, type SocketAuthResult } from "./auth";
export { type FanoutBus, InProcessBus } from "./bus";
export { ChessRealtimeHub } from "./hub";
export * from "./protocol";
export { RedisFanoutBus } from "./redis-bus";
export { ChessSocketSession, type SocketLike } from "./session";

export interface ChessRealtimeOptions {
  getService: () => ChessService;
  /** Redis connection string; unset runs the single-instance in-process bus. */
  redisUrl?: string | undefined;
  instanceId?: string;
  hub?: Partial<Omit<RealtimeHubOptions, "getService" | "bus">>;
  /** Overrides the bus entirely (tests). */
  bus?: FanoutBus;
}

/** Everything the WebSocket route needs, assembled once per server process. */
export class ChessRealtime {
  readonly hub: ChessRealtimeHub;
  readonly publisher: ChessRealtimePublisher;

  constructor(private readonly options: ChessRealtimeOptions) {
    const instanceId = options.instanceId ?? randomBytes(6).toString("hex");
    const bus = options.bus ?? createBus(instanceId, options.redisUrl);
    this.hub = new ChessRealtimeHub({
      ...options.hub,
      getService: options.getService,
      bus,
    });
    this.publisher = new ChessRealtimePublisher(this.hub);
  }

  get fanout(): "redis" | "local" {
    return this.hub.bus.kind;
  }

  authenticate(request: Request): Promise<SocketAuthResult> {
    return authenticateChessSocket(request, this.options.getService);
  }

  /** Takes over an upgraded socket; resolves when it closes. */
  accept(socket: WebSocket | SocketLike, uid: string): Promise<void> {
    const session = new ChessSocketSession(this.hub, socket as SocketLike, uid);
    session.start();
    return session.closed;
  }

  close(): Promise<void> {
    return this.hub.close();
  }
}

function createBus(instanceId: string, redisUrl: string | undefined): FanoutBus {
  if (!redisUrl) return new InProcessBus(instanceId);
  const { command, blocking } = NodeRedisPort.pair(redisUrl);
  return new RedisFanoutBus({
    instanceId,
    command,
    blocking,
    log: (event, details) => console.error(JSON.stringify({ event, ...details })),
  });
}

let singleton: ChessRealtime | undefined;

/**
 * The process-wide realtime: Redis fan-out when `REDIS_URL` is set, otherwise
 * in-process. Creating it installs its publisher into the configured chess
 * service, so moves from the HTTP routes and from sockets share one path.
 */
export function getChessRealtime(): ChessRealtime {
  if (!singleton) {
    singleton = new ChessRealtime({
      getService: configuredChessService,
      redisUrl: process.env.REDIS_URL?.trim() || undefined,
      instanceId: process.env.CHESS_INSTANCE_ID || undefined,
    });
    setChessEventPublisher(singleton.publisher);
  }
  return singleton;
}

/** True once this process created its realtime (the WS route or the first published event did). */
export function isChessRealtimeStarted(): boolean {
  return singleton !== undefined;
}
