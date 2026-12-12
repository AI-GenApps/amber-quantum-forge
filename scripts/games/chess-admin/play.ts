import type { ChessMatchWire } from "../../../packages/api/src/games/chess/contracts";
import type {
  EventFrame,
  ServerFrame,
} from "../../../packages/api/src/games/chess/realtime/protocol";
import type { ChessClient } from "./api";
import type { Ctx, SocketPort } from "./context";
import { ChessApiError } from "./http";
import { chooseUci, type PickOptions } from "./strategy";

type Color = "white" | "black";
const PROTOCOL_VERSION = 1;
const WS_SUBPROTOCOL = "chess.v1";
const WS_BEARER_PREFIX = "bearer.";
const OPEN = 1;
/** Close codes after which reconnecting is pointless (bad frame, unauthorized, not a player, no match). */
const FATAL_CLOSE_CODES = [4400, 4401, 4402, 4403, 4404];
const PING_EVERY_MS = 15_000;
const POLL_EVERY_MS = 2_000;
/** Resend a move when nothing changed this long after sending it (the clientMoveId makes it idempotent). */
const MOVE_RETRY_MS = 8_000;

/** What the driver knows about a match; rebuilt from snapshots and events. */
export interface PlayState {
  matchId: string;
  yourColor: Color;
  status: "active" | "finished" | "aborted";
  fen: string;
  seq: number;
  turn: Color;
  result: string | null;
  reason: string | null;
}

export const stateFromMatch = (match: ChessMatchWire): PlayState => {
  if (!match.yourColor) throw new Error(`this test player is not seated in match ${match.id}`);
  return {
    matchId: match.id,
    yourColor: match.yourColor,
    status: match.status,
    fen: match.fen,
    seq: match.seq,
    turn: match.turn,
    result: match.result,
    reason: match.reason,
  };
};

const otherColor = (color: Color): Color => (color === "white" ? "black" : "white");

/** Applies one event frame. `gap` means events were missed and the match must be re-read. */
export function applyEvent(
  state: PlayState,
  event: EventFrame,
): { state: PlayState; gap: boolean; applied: boolean } {
  if (event.seq <= state.seq) return { state, gap: false, applied: false };
  if (event.seq > state.seq + 1) return { state, gap: true, applied: false };
  const next = { ...state, seq: event.seq };
  const payload = event.payload as Record<string, unknown>;
  if (event.type === "move" && typeof payload.fen === "string") {
    next.fen = payload.fen;
    next.turn = otherColor(payload.color === "black" ? "black" : "white");
  } else if (event.type === "ended") {
    next.status = payload.status === "aborted" ? "aborted" : "finished";
    next.result = typeof payload.result === "string" ? payload.result : null;
    next.reason = typeof payload.reason === "string" ? payload.reason : null;
  }
  return { state: next, gap: false, applied: true };
}

export const describeOutcome = (state: PlayState): string => {
  const mine = state.yourColor === "white" ? "1-0" : "0-1";
  const verdict =
    state.result === null
      ? "no result"
      : state.result === "1/2-1/2"
        ? "draw"
        : state.result === mine
          ? "won"
          : "lost";
  return `${state.status} result=${state.result ?? "-"} reason=${state.reason ?? "-"} (we, ${state.yourColor}, ${verdict})`;
};

export interface PlayOptions extends PickOptions {
  /** Pause before each move so a person can follow along. */
  thinkMs: number;
  /** Give up after this long without the game ending (ms). */
  deadlineMs: number;
}

function socketUrl(baseUrl: string): string {
  return `${baseUrl.replace(/^http/, "ws")}/api/chess/ws`;
}

/**
 * Plays `matchId` as `client` until the game ends: connects the realtime
 * socket (reconnecting with the last seq; HTTP polling while no socket can be
 * opened), and whenever it is our turn picks a legal move and sends it.
 * Resolves with the final state.
 */
export async function drive(
  ctx: Ctx,
  client: ChessClient,
  matchId: string,
  options: PlayOptions,
): Promise<PlayState> {
  let state = stateFromMatch(await client.match(matchId));
  const startedAt = ctx.now();
  let socket: SocketPort | null = null;
  let joined = false;
  let pending: { seq: number; clientMoveId: string; uci: string; sentAt: number } | null = null;
  let thinking = false;
  let wake: (() => void) | null = null;
  const poke = (): void => {
    wake?.();
  };
  const refusal: { error: Error | null } = { error: null };

  const adopt = (match: ChessMatchWire): void => {
    if (match.seq >= state.seq) state = stateFromMatch(match);
    poke();
  };

  const log = (event: EventFrame): void => {
    if (event.type === "move") {
      const p = event.payload as { san?: string; uci?: string; color?: string; ply?: number };
      const who = p.color === state.yourColor ? "us  " : "them";
      ctx.out(`ply ${p.ply ?? "?"} ${p.color ?? "?"} ${who} ${p.san ?? "?"} (${p.uci ?? "?"})`);
    } else if (event.type !== "chat") {
      ctx.out(`event ${event.type} seq=${event.seq}`);
    }
  };

  const handle = (frame: ServerFrame): void => {
    if (frame.t === "snapshot") {
      joined = true;
      adopt(frame.match);
    } else if (frame.t === "event") {
      const applied = applyEvent(state, frame);
      if (applied.applied) log(frame);
      state = applied.state;
      if (applied.gap) void client.match(matchId).then(adopt);
      poke();
    } else if (frame.t === "error") {
      ctx.out(`server error ${frame.code}: ${frame.message}`);
      pending = null;
      if (frame.match) adopt(frame.match);
      else void client.match(matchId).then(adopt);
    }
    // Clock, presence, ack and pong frames need no action: the driver follows events.
  };

  const send = (frame: Record<string, unknown>): boolean => {
    if (socket === null || socket.readyState !== OPEN || !joined) return false;
    socket.send(JSON.stringify({ v: PROTOCOL_VERSION, ...frame }));
    return true;
  };

  const connect = async (useQueryToken: boolean): Promise<{ opened: boolean; code: number }> => {
    const token = await client.token();
    const base = socketUrl(ctx.baseUrl);
    const port = ctx.openSocket(
      useQueryToken ? `${base}?token=${encodeURIComponent(token)}` : base,
      useQueryToken ? [WS_SUBPROTOCOL] : [WS_SUBPROTOCOL, `${WS_BEARER_PREFIX}${token}`],
    );
    socket = port;
    joined = false;
    return new Promise((resolve) => {
      let opened = false;
      let ping: ReturnType<typeof setInterval> | undefined;
      const done = (code: number): void => {
        if (ping) clearInterval(ping);
        if (socket === port) socket = null;
        joined = false;
        resolve({ opened, code });
        poke();
      };
      port.onopen = () => {
        opened = true;
        port.send(JSON.stringify({ v: PROTOCOL_VERSION, t: "join", matchId, lastSeq: state.seq }));
        ping = setInterval(() => {
          if (port.readyState === OPEN)
            port.send(JSON.stringify({ v: PROTOCOL_VERSION, t: "ping" }));
        }, PING_EVERY_MS);
      };
      port.onmessage = (event) => {
        try {
          handle(JSON.parse(String(event.data)) as ServerFrame);
        } catch {
          // Ignore unreadable frames.
        }
      };
      port.onclose = (event) => done(event.code);
      port.onerror = () => undefined;
    });
  };

  const makeMove = async (): Promise<void> => {
    const seq = state.seq;
    if (pending && pending.seq === seq && ctx.now() - pending.sentAt < MOVE_RETRY_MS) return;
    if (!pending || pending.seq !== seq) {
      const uci = chooseUci(state.fen, options);
      if (uci === null) return;
      const id = `cli-${seq}-${Math.floor(ctx.rng() * 1e9).toString(36)}`.padEnd(8, "0");
      pending = { seq, clientMoveId: id, uci, sentAt: 0 };
    }
    const move = pending;
    const request = {
      clientMoveId: move.clientMoveId,
      uci: move.uci,
      expectedSeq: seq,
      thinkMs: options.thinkMs,
    };
    move.sentAt = ctx.now();
    if (send({ t: "move", matchId, ...request })) return;
    try {
      adopt(await client.move(matchId, request));
    } catch (cause) {
      if (cause instanceof ChessApiError && cause.body.match) {
        adopt(cause.body.match as ChessMatchWire);
      }
      pending = null;
      ctx.out(`move ${move.uci} rejected: ${(cause as Error).message}`);
    }
  };

  const pump = async (): Promise<void> => {
    if (thinking) return;
    thinking = true;
    try {
      if (state.status === "active" && state.turn === state.yourColor) {
        if (!pending || pending.seq !== state.seq) await ctx.sleep(options.thinkMs);
        if (state.status === "active" && state.turn === state.yourColor) await makeMove();
      }
    } finally {
      thinking = false;
    }
  };

  ctx.out(
    `playing match ${matchId} as ${state.yourColor} (${client.handle}); strategy=${options.strategy}${options.strategy === "ai" ? `/${options.persona}` : ""}`,
  );

  let failures = 0;
  let useQueryToken = false;
  let connection: Promise<{ opened: boolean; code: number }> | null = null;
  let retryAt = 0;
  while (state.status === "active") {
    if (ctx.now() - startedAt > options.deadlineMs) {
      throw new Error(
        `gave up after ${Math.round(options.deadlineMs / 60_000)} min without a result`,
      );
    }
    if (connection === null && ctx.now() >= retryAt) {
      const attempt = connect(useQueryToken).catch(() => ({ opened: false, code: 1006 }));
      connection = attempt.then((outcome) => {
        connection = null;
        if (FATAL_CLOSE_CODES.includes(outcome.code)) {
          throw new Error(`server refused the socket (close code ${outcome.code})`);
        }
        if (outcome.opened && joined) failures = 0;
        else {
          failures += 1;
          if (failures === 1) useQueryToken = !useQueryToken;
        }
        retryAt =
          ctx.now() + (outcome.code === 4000 ? 0 : Math.min(30_000, 1000 * 2 ** (failures - 1)));
        return outcome;
      });
      connection.catch((error: Error) => {
        refusal.error = error;
        poke();
      });
    }
    if (refusal.error) throw refusal.error;
    await pump();
    if (state.status !== "active") break;
    if (socket === null && failures >= 3) {
      // No socket could be opened: keep the game going over HTTP.
      await ctx.sleep(POLL_EVERY_MS);
      adopt(await client.match(matchId));
      continue;
    }
    await new Promise<void>((resolve) => {
      wake = resolve;
      setTimeout(resolve, 1_000);
    });
  }
  const closing: SocketPort | null = socket;
  if (closing) {
    (closing as SocketPort).onclose = null;
    (closing as SocketPort).close(1000, "bye");
  }
  ctx.out(`game over: ${describeOutcome(state)}`);
  return state;
}
