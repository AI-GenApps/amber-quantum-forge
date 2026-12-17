import type { WebSocket } from "ws";
import type { ChessMatchEvent, ChessMatchWire } from "../contracts";
import { ChessError } from "../errors";
import { publicEvent, publicMatch } from "../public-event";
import { ClockTracker } from "./clock-tracker";
import { type ChessRealtimeHub, errorMessage } from "./hub";
import {
  CLOSE,
  type ClientFrame,
  eventToFrame,
  FrameError,
  PROTOCOL_VERSION,
  type PresenceFrame,
  parseClientFrame,
  type RealtimeErrorCode,
  type ServerFrame,
} from "./protocol";

/** The subset of a `ws` WebSocket the session uses (a fake implements it in tests). */
export type SocketLike = Pick<
  WebSocket,
  "readyState" | "send" | "close" | "on" | "terminate" | "ping"
>;

const OPEN = 1;
const JOIN_TIMEOUT_MS = 15_000;
const PING_EVERY_MS = 20_000;
const MAX_FRAMES_PER_SECOND = 30;
const MAX_BUFFERED_BYTES = 1_000_000;
const MAX_PENDING_EVENTS = 1_000;
const MAX_SYNC_ROUNDS = 10;
const PAGE = 200;

/** Best-effort `ref` of a frame that failed validation, so the client can match the error. */
function peekRef(raw: string): string | undefined {
  try {
    const ref = (JSON.parse(raw) as { ref?: unknown }).ref;
    return typeof ref === "string" && ref.length <= 64 ? ref : undefined;
  } catch {
    return undefined;
  }
}

type Phase = "idle" | "syncing" | "live" | "closed";

/**
 * One authenticated socket. Frames are processed one at a time, in order. A
 * session joins one match: it attaches to the hub channel first (so nothing
 * published afterwards is lost), reads the snapshot and any missed events
 * from Postgres, then flips to `live`, where events from the hub are sent only
 * when they are exactly `lastSent + 1`; a gap triggers another Postgres
 * catch-up. That gating is what makes replay gap-free and duplicate-free no
 * matter how many paths (local publish, Redis, Postgres tail) deliver an event.
 */
export class ChessSocketSession {
  private matchId: string | null = null;
  private phase: Phase = "idle";
  private lastSent = 0;
  private snapshotSeq = 0;
  private pending: ChessMatchEvent[] = [];
  private clock: ClockTracker | null = null;
  private presenceEntered = false;
  private syncing: Promise<void> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private alive = true;
  private windowStart = 0;
  private windowCount = 0;
  private readonly timers: Array<ReturnType<typeof setTimeout>> = [];
  private closeResolve: (() => void) | null = null;
  readonly closed = new Promise<void>((resolve) => {
    this.closeResolve = resolve;
  });

  constructor(
    private readonly hub: ChessRealtimeHub,
    private readonly socket: SocketLike,
    readonly uid: string,
  ) {}

  /** Wires the socket and its timers. Resolves via `closed` when the socket is gone. */
  start(): void {
    const { socket } = this;
    socket.on("message", (data: unknown) => this.onMessage(data));
    socket.on("close", () => void this.cleanup());
    socket.on("error", (error: Error) => {
      this.hub.log("chess_socket_error", { uid: this.uid, message: error.message });
    });
    socket.on("pong", () => {
      this.alive = true;
    });
    this.later(JOIN_TIMEOUT_MS, () => {
      if (this.phase === "idle") this.close(CLOSE.joinTimeout, "join timeout");
    });
    this.later(this.hub.lifetimeMs, () => this.close(CLOSE.recycle, "recycle"));
    const ping = setInterval(() => {
      if (!this.alive) {
        socket.terminate();
        return;
      }
      this.alive = false;
      try {
        socket.ping();
      } catch {
        socket.terminate();
      }
    }, PING_EVERY_MS);
    ping.unref?.();
    this.timers.push(ping as unknown as ReturnType<typeof setTimeout>);
  }

  private later(ms: number, fn: () => void): void {
    const timer = setTimeout(fn, ms);
    timer.unref?.();
    this.timers.push(timer);
  }

  close(code: number, reason: string): void {
    try {
      this.socket.close(code, reason);
    } catch {
      this.socket.terminate();
    }
  }

  // ---- outbound --------------------------------------------------------------

  private send(frame: ServerFrame): void {
    if (this.socket.readyState !== OPEN) return;
    const buffered = (this.socket as { bufferedAmount?: number }).bufferedAmount ?? 0;
    if (buffered > MAX_BUFFERED_BYTES) {
      this.close(1013, "slow consumer");
      return;
    }
    this.socket.send(JSON.stringify(frame));
  }

  sendPresence(frame: PresenceFrame): void {
    if (this.phase === "live") this.send(frame);
  }

  private sendError(error: unknown, ref: string | undefined): void {
    if (error instanceof ChessError) {
      const { match } = error.extra as { match?: ChessMatchWire };
      this.send({
        v: PROTOCOL_VERSION,
        t: "error",
        ...(ref ? { ref } : {}),
        code: error.code,
        message: error.message,
        status: error.status,
        diagnosticId: error.diagnosticId,
        ...(match ? { match: publicMatch(match) } : {}),
      });
      return;
    }
    if (error instanceof FrameError) {
      this.sendRaw(error.code, error.message, 400, ref);
      return;
    }
    this.hub.log("chess_socket_unexpected", { uid: this.uid, message: errorMessage(error) });
    this.sendRaw("chess_unavailable", "Chess is temporarily unavailable", 503, ref);
  }

  private sendRaw(code: RealtimeErrorCode, message: string, status: number, ref?: string): void {
    this.send({ v: PROTOCOL_VERSION, t: "error", ...(ref ? { ref } : {}), code, message, status });
  }

  // ---- inbound ---------------------------------------------------------------

  private onMessage(data: unknown): void {
    const now = this.hub.now();
    if (now - this.windowStart > 1_000) {
      this.windowStart = now;
      this.windowCount = 0;
    }
    if (++this.windowCount > MAX_FRAMES_PER_SECOND) {
      this.sendRaw("chess_rate_limited", "Too many frames", 429);
      this.close(CLOSE.rateLimited, "rate limited");
      return;
    }
    const raw = Array.isArray(data)
      ? Buffer.concat(data as Buffer[]).toString()
      : Buffer.isBuffer(data)
        ? data.toString()
        : String(data);
    this.queue = this.queue.then(() => this.handleRaw(raw)).catch(() => {});
  }

  private async handleRaw(raw: string): Promise<void> {
    let frame: ClientFrame;
    try {
      frame = parseClientFrame(raw);
    } catch (error) {
      // A malformed frame is a protocol violation: tell the client why, then drop it.
      this.sendError(error, peekRef(raw));
      if (error instanceof FrameError) this.close(CLOSE.badFrame, "bad frame");
      return;
    }
    try {
      await this.dispatch(frame);
    } catch (error) {
      this.sendError(error, frame.ref);
      if (frame.t === "join") {
        await this.leave();
        if (!(error instanceof ChessError)) return;
        if (error.code === "chess_not_a_player") this.close(CLOSE.notAPlayer, "not a player");
        else if (error.code === "chess_match_not_found")
          this.close(CLOSE.matchNotFound, "no match");
      }
    }
  }

  private requireJoined(): string {
    if (!this.matchId || this.phase === "idle" || this.phase === "closed") {
      throw new FrameError("Send join first", "chess_join_required");
    }
    return this.matchId;
  }

  /**
   * Every action goes through the same `ChessService` method the HTTP route
   * calls, so validation, locking, clocks and event publishing are shared.
   */
  private async dispatch(frame: ClientFrame): Promise<void> {
    const { service } = this.hub;
    const { uid } = this;
    switch (frame.t) {
      case "join":
        return this.join(frame.matchId, frame.lastSeq, frame.ref);
      case "ping":
        this.send({
          v: PROTOCOL_VERSION,
          t: "pong",
          ...(frame.nonce ? { nonce: frame.nonce } : {}),
          serverNow: this.hub.now(),
        });
        return;
      case "move": {
        const matchId = this.requireJoined();
        if (frame.matchId !== undefined && frame.matchId !== matchId) {
          throw new ChessError(
            400,
            "chess_invalid_request",
            "matchId does not match the joined match",
          );
        }
        const outcome = await service.submitMove(uid, matchId, frame.move);
        this.send({
          v: PROTOCOL_VERSION,
          t: "ack",
          ...(frame.ref ? { ref: frame.ref } : {}),
          duplicate: outcome.duplicate,
        });
        return;
      }
      default:
        break;
    }
    const matchId = this.requireJoined();
    let next: ChessMatchWire | null = null;
    switch (frame.t) {
      case "resign":
        await service.resign(uid, matchId);
        break;
      case "abort":
        await service.abort(uid, matchId);
        break;
      case "draw_offer":
        await service.offerDraw(uid, matchId);
        break;
      case "draw_accept":
        await service.respondDraw(uid, matchId, true);
        break;
      case "draw_decline":
        await service.respondDraw(uid, matchId, false);
        break;
      case "rematch_offer": {
        const result = await service.offerRematch(uid, matchId);
        if (result.id !== matchId) next = result;
        break;
      }
      case "rematch_accept": {
        const result = await service.acceptRematch(uid, matchId);
        if (result.id !== matchId) next = result;
        break;
      }
      case "chat":
        await service.sendChat(uid, matchId, frame.phrase);
        break;
    }
    this.send({
      v: PROTOCOL_VERSION,
      t: "ack",
      ...(frame.ref ? { ref: frame.ref } : {}),
      ...(next ? { matchId: next.id } : {}),
    });
  }

  // ---- join / sync ---------------------------------------------------------------

  private async join(matchId: string, lastSeq: number | null, ref?: string): Promise<void> {
    if (this.matchId) await this.leave();
    this.matchId = matchId;
    this.phase = "syncing";
    this.pending = [];
    await this.hub.attach(matchId, this);
    const match = await this.hub.service.getMatch(this.uid, matchId);
    this.hub.observeSnapshot(matchId, match);
    this.clock = ClockTracker.fromWire(match);
    this.snapshotSeq = match.seq;
    this.send({
      v: PROTOCOL_VERSION,
      t: "snapshot",
      matchId,
      seq: match.seq,
      match: publicMatch(match),
      fanout: this.hub.bus.kind,
      pollMs: this.hub.tailMs,
    });
    this.send(this.clock.frame(matchId, this.hub.now()));
    // A reconnect resumes after what the client saw; a fresh join starts at the snapshot.
    this.lastSent = lastSeq === null ? match.seq : Math.min(lastSeq, match.seq);
    await this.catchUp();
    if (this.isClosed()) return;
    this.presenceEntered = true;
    await this.hub.enterPresence(matchId, this.uid);
    this.send({ v: PROTOCOL_VERSION, t: "ack", ...(ref ? { ref } : {}) });
  }

  private isClosed(): boolean {
    return this.phase === "closed";
  }

  private async leave(): Promise<void> {
    const matchId = this.matchId;
    this.matchId = null;
    this.phase = this.phase === "closed" ? "closed" : "idle";
    this.pending = [];
    if (!matchId) return;
    if (this.presenceEntered) {
      this.presenceEntered = false;
      await this.hub.leavePresence(matchId, this.uid).catch(() => {});
    }
    this.hub.detach(matchId, this);
  }

  /** Events from the hub (local publish, Redis or the Postgres tail). */
  onLive(events: readonly ChessMatchEvent[]): void {
    if (this.phase === "idle" || this.phase === "closed") return;
    if (this.phase === "syncing") {
      if (this.pending.length + events.length > MAX_PENDING_EVENTS) {
        this.pending = [];
      } else {
        this.pending.push(...events);
      }
      return;
    }
    const fresh = events.filter((event) => event.seq > this.lastSent);
    if (fresh.length === 0) return;
    fresh.sort((a, b) => a.seq - b.seq);
    if (fresh[0]?.seq === this.lastSent + 1) {
      const contiguous: ChessMatchEvent[] = [];
      for (const event of fresh) {
        if (event.seq !== this.lastSent + 1 + contiguous.length) break;
        contiguous.push(event);
      }
      this.emit(contiguous, false);
      const rest = fresh.slice(contiguous.length);
      if (rest.length === 0) return;
      this.pending = rest;
    } else {
      this.pending = fresh;
    }
    // A gap: some events reached us out of order or not at all. Fill it from Postgres.
    void this.resync();
  }

  private resync(): Promise<void> {
    if (this.phase !== "live") return this.syncing ?? Promise.resolve();
    this.phase = "syncing";
    return this.catchUp().catch((error) => {
      this.hub.log("chess_resync_failed", { uid: this.uid, message: errorMessage(error) });
      this.close(1011, "resync failed");
    });
  }

  /** Sends everything after `lastSent` (Postgres first, then what the hub buffered), then goes live. */
  private catchUp(): Promise<void> {
    if (this.syncing) return this.syncing;
    const run = this.runCatchUp().finally(() => {
      this.syncing = null;
    });
    this.syncing = run;
    return run;
  }

  private async runCatchUp(): Promise<void> {
    const matchId = this.matchId;
    if (!matchId) return;
    this.phase = "syncing";
    for (let round = 0; round < MAX_SYNC_ROUNDS; round++) {
      let page: ChessMatchEvent[];
      do {
        page = await this.hub.service.getEvents(this.uid, matchId, this.lastSent, PAGE);
        if (this.matchId !== matchId || this.isClosed()) return;
        this.emit(page, true);
      } while (page.length === PAGE);

      // No await from here to the end of the round: nothing can slip in between the drain and `live`.
      const buffered = this.pending.filter((event) => event.seq > this.lastSent);
      buffered.sort((a, b) => a.seq - b.seq);
      this.pending = [];
      const contiguous: ChessMatchEvent[] = [];
      for (const event of buffered) {
        if (event.seq !== this.lastSent + 1 + contiguous.length) break;
        contiguous.push(event);
      }
      this.emit(contiguous, false);
      if (contiguous.length === buffered.length) {
        this.phase = "live";
        return;
      }
      this.pending = buffered.slice(contiguous.length);
    }
    throw new Error("could not catch up with the event log");
  }

  /** Sends contiguous events, advances `lastSent`, and follows each batch with one clock frame. */
  private emit(events: readonly ChessMatchEvent[], fromLog: boolean): void {
    if (events.length === 0) return;
    for (const event of events) {
      this.send(eventToFrame(publicEvent(event), fromLog && event.seq <= this.snapshotSeq));
      this.clock?.apply(event);
      this.lastSent = event.seq;
    }
    if (this.matchId && this.clock) this.send(this.clock.frame(this.matchId, this.hub.now()));
  }

  // ---- teardown -----------------------------------------------------------------

  private async cleanup(): Promise<void> {
    if (this.phase === "closed") return;
    this.phase = "closed";
    for (const timer of this.timers) {
      clearTimeout(timer);
      clearInterval(timer);
    }
    await this.leave();
    this.closeResolve?.();
  }
}
