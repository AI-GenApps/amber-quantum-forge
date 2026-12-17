import { describeError, type Logger } from "./log";

/// Writes this instance's health to `relay_heartbeats` every 15 s. The admin page reads it.

const HEARTBEAT_INTERVAL_MS = 15_000;

export interface HeartbeatPayload {
  version: string;
  startedAt: string;
  sockets: number;
  rooms: number;
  timersArmed: number;
  schedulerLagP50Ms: number | null;
  schedulerLagP95Ms: number | null;
  lastFireAt: string | null;
  fires: number;
  failures: number;
}

export interface HeartbeatSink {
  write(instanceId: string, payload: HeartbeatPayload, isLeader: boolean): Promise<void>;
}

export interface HeartbeatSources {
  payload(): HeartbeatPayload;
  isLeader(): boolean;
}

export class Heartbeat {
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly instanceId: string,
    private readonly sink: HeartbeatSink,
    private readonly sources: HeartbeatSources,
    private readonly log: Logger,
    private readonly intervalMs = HEARTBEAT_INTERVAL_MS,
  ) {}

  /** Writes one heartbeat now and then every interval. */
  start(): void {
    if (this.timer) return;
    void this.beat();
    this.timer = setInterval(() => void this.beat(), this.intervalMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** One write. A failure is logged and skipped: the next beat tries again. */
  async beat(): Promise<void> {
    try {
      await this.sink.write(this.instanceId, this.sources.payload(), this.sources.isLeader());
    } catch (error) {
      this.log.warn("heartbeat_failed", describeError(error));
    }
  }
}
