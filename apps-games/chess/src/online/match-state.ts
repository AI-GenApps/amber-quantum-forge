import { createGame, moveFromCoordinate } from "@web-games/chess-core";
import { clockFromFrame, clockFromMatch, type ServerClock } from "./clock";
import type {
  ChatPhrase,
  WireColor,
  WireEndReason,
  WireEvent,
  WireMatch,
  WirePlayer,
  WireResult,
  WireStatus,
  WireTimeControl,
} from "./wire";

interface ChatEntry {
  readonly seq: number;
  readonly by: WireColor;
  readonly phrase: ChatPhrase;
}

/** What the client keeps of a match: the server's state plus the chat heard so far. */
export interface OnlineMatch {
  readonly id: string;
  readonly seq: number;
  readonly status: WireStatus;
  readonly result: WireResult | null;
  readonly reason: WireEndReason | null;
  readonly rated: boolean;
  readonly origin: WireMatch["origin"];
  readonly timeControl: WireTimeControl;
  readonly white: WirePlayer;
  readonly black: WirePlayer;
  readonly yourColor: WireColor | null;
  readonly turn: WireColor;
  readonly fen: string;
  readonly moves: readonly string[];
  readonly sans: readonly string[];
  readonly clock: ServerClock;
  readonly drawOfferBy: WireColor | null;
  readonly rematch: { readonly offeredBy: WireColor | null; readonly matchId: string | null };
  /** Rating change and new ratings, when the game was rated and has ended. */
  readonly ratingChange: { readonly white: number; readonly black: number } | null;
  readonly ratingAfter: { readonly white: number; readonly black: number } | null;
  readonly chat: readonly ChatEntry[];
}

export const otherColor = (color: WireColor): WireColor => (color === "white" ? "black" : "white");

/** SAN of every move of `uci`, by replaying them; stops quietly at a move that does not apply. */
export const sansOf = (uci: readonly string[]): string[] => {
  const game = createGame();
  const out: string[] = [];
  for (const text of uci) {
    const move = moveFromCoordinate(game.position(), text);
    if (move === null) break;
    const played = game.play(move);
    if (!played.ok) break;
    out.push(played.entry.san);
  }
  return out;
};

const same = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * A snapshot replaces the server-owned state; chat heard earlier is kept. A snapshot older than
 * what the client already holds (a read that was in flight while newer events arrived) is ignored.
 */
export const matchFromWire = (
  wire: WireMatch,
  receivedAt: number,
  previous: OnlineMatch | null = null,
): OnlineMatch => {
  const reuse = previous !== null && previous.id === wire.id;
  if (reuse && wire.seq < previous.seq) return previous;
  const prefix = reuse ? previous.moves : [];
  const sans =
    reuse && same(prefix, wire.moves.slice(0, prefix.length))
      ? [...previous.sans, ...sansOf(wire.moves).slice(previous.sans.length)]
      : sansOf(wire.moves);
  return {
    id: wire.id,
    seq: wire.seq,
    status: wire.status,
    result: wire.result,
    reason: wire.reason,
    rated: wire.rated,
    origin: wire.origin,
    timeControl: wire.timeControl,
    white: wire.white,
    black: wire.black,
    yourColor: wire.yourColor,
    turn: wire.turn,
    fen: wire.fen,
    moves: wire.moves,
    sans,
    clock: clockFromMatch(wire, receivedAt),
    drawOfferBy: wire.drawOfferBy,
    rematch: wire.rematch,
    ratingChange: wire.ratingChange,
    ratingAfter:
      wire.ratingChange === null
        ? null
        : {
            white: wire.white.rating + wire.ratingChange.white,
            black: wire.black.rating + wire.ratingChange.black,
          },
    chat: reuse ? previous.chat : [],
  };
};

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const color = (value: unknown): WireColor | null =>
  value === "white" || value === "black" ? value : null;
const count = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const withChat = (match: OnlineMatch, event: WireEvent): OnlineMatch => {
  const by = color(event.payload.by);
  const phrase = text(event.payload.phrase) as ChatPhrase | null;
  if (by === null || phrase === null || match.chat.some((entry) => entry.seq === event.seq)) {
    return match;
  }
  return { ...match, chat: [...match.chat, { seq: event.seq, by, phrase }] };
};

/**
 * Applies the event that follows `match.seq`. A replayed event (the server catching a
 * reconnecting client up) only contributes chat, because the snapshot already holds the rest.
 * Callers resync from a snapshot when an event skips ahead.
 */
export const applyEvent = (
  match: OnlineMatch,
  event: WireEvent,
  replay: boolean,
  receivedAt: number,
): OnlineMatch => {
  if (replay || event.seq <= match.seq)
    return event.type === "chat" ? withChat(match, event) : match;
  const next = { ...match, seq: event.seq };
  const { payload } = event;
  switch (event.type) {
    case "move": {
      const mover = color(payload.color) ?? match.turn;
      const uci = text(payload.uci);
      const turn = otherColor(mover);
      const moves = uci === null ? match.moves : [...match.moves, uci];
      return {
        ...next,
        moves,
        sans: [...match.sans, text(payload.san) ?? uci ?? "?"],
        fen: text(payload.fen) ?? match.fen,
        turn,
        drawOfferBy: null,
        clock: clockFromFrame(
          {
            whiteMs: count(payload.whiteMs, match.clock.whiteMs),
            blackMs: count(payload.blackMs, match.clock.blackMs),
            turn,
            running: match.clock.timed && moves.length >= 2,
            turnStartedAt: Date.parse(event.createdAt),
            deadlineAt: null,
            serverNow: Date.parse(event.createdAt),
          },
          match.clock.timed,
          receivedAt,
        ),
      };
    }
    case "ended": {
      const ratings = (payload.ratings ?? null) as {
        white?: { after?: number; delta?: number };
        black?: { after?: number; delta?: number };
      } | null;
      const white = ratings?.white;
      const black = ratings?.black;
      const known =
        white?.delta !== undefined &&
        black?.delta !== undefined &&
        white.after !== undefined &&
        black.after !== undefined;
      return {
        ...next,
        status: (text(payload.status) as WireStatus | null) ?? "finished",
        result: (text(payload.result) as WireResult | null) ?? null,
        reason: (text(payload.reason) as WireEndReason | null) ?? null,
        drawOfferBy: null,
        clock: { ...match.clock, running: false, deadlineInMs: null },
        ratingChange: known ? { white: white.delta ?? 0, black: black.delta ?? 0 } : null,
        ratingAfter: known ? { white: white.after ?? 0, black: black.after ?? 0 } : null,
      };
    }
    case "draw_offered":
      return { ...next, drawOfferBy: color(payload.by) };
    case "draw_declined":
      return { ...next, drawOfferBy: null };
    case "rematch_offered":
      return { ...next, rematch: { ...match.rematch, offeredBy: color(payload.by) } };
    case "rematch_accepted":
      return { ...next, rematch: { ...match.rematch, matchId: text(payload.matchId) } };
    case "chat":
      return withChat(next, event);
    default:
      return next;
  }
};

/** Replaces the clock after a `clock` frame. */
export const withClock = (match: OnlineMatch, clock: ServerClock): OnlineMatch => ({
  ...match,
  clock,
});
