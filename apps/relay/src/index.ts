import { createNonceCache } from "@repo/match-core";
import postgres from "postgres";
import { HttpAdvanceClient } from "./advance-client";
import { createRelayApp } from "./app";
import { readRelayConfig } from "./config";
import { Heartbeat } from "./heartbeat";
import { describeError, logger } from "./log";
import {
  PostgresDeadlineListener,
  PostgresDeadlineSource,
  PostgresHeartbeatSink,
  PostgresLeaderLock,
} from "./postgres-ports";
import { RoomRegistry } from "./rooms";
import { DeadlineScheduler } from "./scheduler";
import { startRelayServer } from "./server";

/// Composition root. Reads the environment, connects to Postgres and starts the server, the
/// scheduler and the heartbeat. SIGTERM and SIGINT shut down gracefully.

async function main(): Promise<void> {
  const config = readRelayConfig();
  const startedAtMs = Date.now();

  const sql = postgres(config.databaseUrl, {
    max: 4,
    idle_timeout: 30,
    // The leader lock lives as long as its session, so sessions are not recycled on a timer.
    max_lifetime: null,
    connect_timeout: 10,
    connection: { application_name: "match-relay" },
    // Never log or echo server notices (they can carry statement text).
    onnotice: () => {},
  });

  // Sequence numbers start at the boot time, so a restarted relay is recognisable to a client that
  // resumes with a number from before the restart (it gets `resync_required`).
  const rooms = new RoomRegistry({
    seqBase: startedAtMs,
    onEvict: (key, reason) => logger.info("room_evicted", { key, reason }),
  });
  const scheduler = new DeadlineScheduler({
    source: new PostgresDeadlineSource(sql),
    lock: new PostgresLeaderLock(sql),
    listener: new PostgresDeadlineListener(sql),
    advance: new HttpAdvanceClient({ baseUrl: config.apiBaseUrl, hmacSecret: config.hmacSecret }),
    log: logger,
    options: { concurrency: config.schedulerConcurrency },
  });
  const app = createRelayApp({
    rooms,
    hmacSecret: config.hmacSecret,
    nonces: createNonceCache(),
    probe: {
      pingDatabase: async () => {
        await sql`select 1`;
      },
      isLeader: () => scheduler.isLeader(),
    },
    version: config.version,
    log: logger,
  });
  const server = startRelayServer({
    app,
    rooms,
    tokenSecret: config.tokenSecret,
    log: logger,
    port: config.port,
    maxSockets: config.maxSockets,
    maxSocketsPerRoom: config.maxSocketsPerRoom,
  });

  const heartbeatPayload = () => {
    const stats = scheduler.stats();
    const roomStats = rooms.stats();
    return {
      version: config.version,
      startedAt: new Date(startedAtMs).toISOString(),
      sockets: roomStats.sockets,
      rooms: roomStats.rooms,
      timersArmed: stats.timersArmed,
      schedulerLagP50Ms: stats.lagP50Ms,
      schedulerLagP95Ms: stats.lagP95Ms,
      lastFireAt: stats.lastFireAtMs === null ? null : new Date(stats.lastFireAtMs).toISOString(),
      fires: stats.fires,
      failures: stats.failures,
    };
  };
  const sink = new PostgresHeartbeatSink(sql);
  const heartbeat = new Heartbeat(
    config.instanceId,
    sink,
    { payload: heartbeatPayload, isLeader: () => scheduler.isLeader() },
    logger,
  );
  const sweepTimer = setInterval(() => rooms.sweep(), 60_000);

  logger.info("relay_started", {
    instanceId: config.instanceId,
    port: server.port,
    version: config.version,
  });
  heartbeat.start();
  // The scheduler keeps retrying the lock by itself; a database that is down at boot must not
  // keep the sockets and publish endpoint from serving.
  scheduler.start().catch((error) => logger.error("scheduler_start_failed", describeError(error)));

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("relay_stopping", { signal });
    clearInterval(sweepTimer);
    heartbeat.stop();
    await server.stop().catch((error) => logger.warn("server_stop_failed", describeError(error)));
    await scheduler
      .stop()
      .catch((error) => logger.warn("scheduler_stop_failed", describeError(error)));
    await sink.write(config.instanceId, { ...heartbeatPayload() }, false).catch(() => undefined);
    await sql.end({ timeout: 5 }).catch(() => undefined);
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error) => {
  logger.error("relay_failed_to_start", describeError(error));
  process.exit(1);
});
