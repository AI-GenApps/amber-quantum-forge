import { clockRunning, deadlineFor } from "../clock";
import type { ChessColor, ChessMatchEvent, ChessMatchWire } from "../contracts";
import { type ClockFrame, PROTOCOL_VERSION } from "./protocol";

/**
 * Follows a match's clock from a snapshot plus its event stream, so the server
 * can send a `clock` frame with every event without reading Postgres. Only
 * `move` and `ended` events change the clock; everything else just advances
 * `seq`. Stored `whiteMs`/`blackMs` are the remaining time as of
 * `turnStartedAt` (see the clock section of chess-online.md).
 */
export class ClockTracker {
  private constructor(
    public seq: number,
    private readonly baseSeconds: number,
    private ply: number,
    private whiteMs: number,
    private blackMs: number,
    private turn: ChessColor,
    private turnStartedAt: number,
    private active: boolean,
  ) {}

  static fromWire(match: ChessMatchWire): ClockTracker {
    return new ClockTracker(
      match.seq,
      match.timeControl.baseSeconds,
      match.moves.length,
      match.clock.whiteMs,
      match.clock.blackMs,
      match.turn,
      Date.parse(match.clock.turnStartedAt),
      match.status === "active",
    );
  }

  get isActive(): boolean {
    return this.active;
  }

  /** Applies an event newer than the tracked state; older or equal events are ignored. */
  apply(event: ChessMatchEvent): void {
    if (event.seq <= this.seq) return;
    this.seq = event.seq;
    if (event.type === "move") {
      const { payload } = event;
      if (typeof payload.whiteMs === "number") this.whiteMs = payload.whiteMs;
      if (typeof payload.blackMs === "number") this.blackMs = payload.blackMs;
      if (typeof payload.ply === "number") this.ply = payload.ply;
      this.turn = payload.color === "white" ? "black" : "white";
      this.turnStartedAt = Date.parse(event.createdAt);
    } else if (event.type === "ended") {
      this.active = false;
    }
  }

  /** Epoch ms the side to move flags, or null when nothing can flag (finished or untimed after both moved). */
  deadlineAt(): number | null {
    if (!this.active) return null;
    const mover = this.turn === "white" ? this.whiteMs : this.blackMs;
    return deadlineFor(this.baseSeconds, this.ply, mover, this.turnStartedAt);
  }

  frame(matchId: string, serverNow: number): ClockFrame {
    return {
      v: PROTOCOL_VERSION,
      t: "clock",
      matchId,
      whiteMs: this.whiteMs,
      blackMs: this.blackMs,
      turn: this.turn,
      running: this.active && clockRunning(this.baseSeconds, this.ply),
      turnStartedAt: this.turnStartedAt,
      deadlineAt: this.deadlineAt(),
      serverNow,
    };
  }
}
