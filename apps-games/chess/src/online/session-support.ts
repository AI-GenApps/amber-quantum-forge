import { deadlineLeft, remainingOf } from "./clock";
import type { OnlineMatch } from "./match-state";
import { applyEvent, matchFromWire } from "./match-state";
import type { ChessApi } from "./net/api";
import type { MatchConnection } from "./net/connection";
import { ApiError } from "./net/http";
import type { NoticeKind, PendingMove, SessionFatal, SessionState } from "./session-types";
import type { ServerFrame, WireMatch } from "./wire";

export const ACK_TIMEOUT_MS = 8000;
export const POLL_MS = 3000;
export const RETRY_MS = 4000;
export const WATCH_MS = 500;
/** How long past a displayed zero the client waits before asking the server what happened. */
const FLAG_GRACE_MS = 1200;
export const RESYNC_MIN_MS = 2500;

export interface Outcome {
  readonly ok: boolean;
  readonly code?: string;
  readonly match?: WireMatch | null;
  readonly matchId?: string;
}

/** The outcome an `ack` or `error` frame reports for the request that carried its `ref`. */
export const outcomeOf = (frame: Extract<ServerFrame, { t: "ack" | "error" }>): Outcome =>
  frame.t === "ack"
    ? { ok: true, ...(frame.matchId ? { matchId: frame.matchId } : {}) }
    : { ok: false, code: frame.code, match: frame.match ?? null };

export const noticeFor = (code: string): NoticeKind => {
  switch (code) {
    case "chess_illegal_move":
      return "illegal";
    case "chess_stale_seq":
      return "stale";
    case "chess_not_your_turn":
      return "not-your-turn";
    case "chess_match_not_active":
      return "ended";
    case "chess_chat_limit":
      return "chat-limit";
    case "network_error":
    case "network_timeout":
      return "offline";
    default:
      return "error";
  }
};

/** What a failed read of the match means: refused for good, unreachable before any state, or neither. */
export const fatalFor = (error: unknown, hasMatch: boolean): SessionFatal | null => {
  if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
    return error.status === 403 ? "not-a-player" : "not-found";
  }
  return hasMatch ? null : "unreachable";
};

/** True once the clock the server last reported reads zero by more than the grace period. */
export const flagDue = (match: OnlineMatch | null, now: number): boolean => {
  if (match === null || match.status !== "active" || !match.clock.timed) return false;
  const left = match.clock.running
    ? remainingOf(match.clock, match.turn, now - FLAG_GRACE_MS)
    : deadlineLeft(match.clock, now - FLAG_GRACE_MS);
  return left === 0;
};

/** The move to send now, or null when it is not the player's turn or a move is already in flight. */
export const nextPending = (state: SessionState, uci: string, id: string): PendingMove | null => {
  const { match, pending } = state;
  if (match === null || pending !== null || match.status !== "active") return null;
  if (match.yourColor === null || match.yourColor !== match.turn) return null;
  return { clientMoveId: id, uci, ply: match.moves.length };
};

/**
 * One poll of the HTTP fallback: the events after what the client has (so chat and offers are
 * heard), then the match itself, which carries the clock and settles anything missed.
 */
export const pollMatch = async (
  api: ChessApi,
  matchId: string,
  current: OnlineMatch | null,
  now: number,
): Promise<OnlineMatch> => {
  const wire = await api.match(matchId);
  let next = current;
  if (next !== null && wire.seq > next.seq) {
    for (const event of await api.events(matchId, next.seq)) {
      if (event.seq === next.seq + 1) next = applyEvent(next, event, false, now);
    }
  }
  return matchFromWire(wire, now, next);
};

/** Matches `ack` and `error` frames to the request that carried their `ref`. */
export const createAckWaiter = () => {
  const waiting = new Map<string, (outcome: Outcome | null) => void>();
  return {
    /** Resolves with the answer, or null when none comes within `timeoutMs`. */
    wait: (ref: string, timeoutMs: number): Promise<Outcome | null> =>
      new Promise((resolve) => {
        const timer = setTimeout(() => {
          waiting.delete(ref);
          resolve(null);
        }, timeoutMs);
        waiting.set(ref, (outcome) => {
          clearTimeout(timer);
          resolve(outcome);
        });
      }),
    settle(ref: string, outcome: Outcome): void {
      waiting.get(ref)?.(outcome);
      waiting.delete(ref);
    },
    abortAll(): void {
      for (const done of waiting.values()) done({ ok: false, code: "network_error" });
      waiting.clear();
    },
  };
};

export interface PerformerDeps {
  readonly connection: () => MatchConnection | null;
  readonly waiting: ReturnType<typeof createAckWaiter>;
  /** Installs the match an HTTP answer carries. */
  readonly take: (wire: WireMatch | null | undefined) => void;
}

/**
 * Sends a request through the socket when it can carry it, otherwise (or when the socket stays
 * silent) over HTTP. `onCarrier` hears whether the socket (true) or HTTP (false) carries it.
 */
export const createPerformer = (deps: PerformerDeps) => {
  let refId = 0;
  return async (
    frame: Record<string, unknown>,
    http: () => Promise<{ match: WireMatch; matchId?: string }>,
    onCarrier: (overSocket: boolean) => void = () => undefined,
  ): Promise<Outcome> => {
    const ref = `r${++refId}`;
    const overSocket = deps.connection()?.send({ ...frame, ref }) === true;
    onCarrier(overSocket);
    if (overSocket) {
      const answer = await deps.waiting.wait(ref, ACK_TIMEOUT_MS);
      if (answer !== null) return answer;
      onCarrier(false);
    }
    try {
      const result = await http();
      deps.take(result.match);
      return { ok: true, ...(result.matchId ? { matchId: result.matchId } : {}) };
    } catch (error) {
      if (error instanceof ApiError) {
        deps.take(error.match);
        return { ok: false, code: error.code, match: error.match };
      }
      return { ok: false, code: "network_error" };
    }
  };
};
