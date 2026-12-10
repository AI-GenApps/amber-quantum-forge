import type { ChessMatchEvent, ChessMatchWire } from "./contracts";
import { InMemoryChessStore } from "./memory-store";
import type { ChessEventPublisher } from "./publisher";
import { ChessService } from "./service";
import type { ChessStore } from "./store";

/** Deterministic harness: fake clock, counter ids, fixed randomness, recording publisher. */
export const T0 = Date.UTC(2026, 11, 11, 12, 0, 0);

/** mulberry32: small seeded PRNG so room codes and colours are reproducible. */
export function seededRandom(seed = 20261211): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function harness(options: { random?: () => number; store?: ChessStore } = {}) {
  const clock = { now: T0 };
  const store = options.store ?? new InMemoryChessStore();
  const published: ChessMatchEvent[] = [];
  const publisher: ChessEventPublisher = {
    publish: (_matchId, events) => {
      published.push(...events);
    },
  };
  let counter = 0;
  const prefix = Math.random().toString(36).slice(2, 8);
  const service = new ChessService({
    store,
    now: () => clock.now,
    publisher,
    random: options.random ?? seededRandom(),
    newId: () => `${prefix}-m${++counter}`,
  });
  let moveCounter = 0;
  const nextMoveId = () => `move-${String(++moveCounter).padStart(6, "0")}`;

  /** Creates a room and joins it; the host plays white. */
  async function startMatch(
    host: string,
    guest: string,
    control = { baseSeconds: 300, incrementSeconds: 0 },
    rated = false,
  ): Promise<ChessMatchWire> {
    const room = await service.createRoom(host, { ...control, rated, hostColor: "white" });
    return (await service.joinRoom(guest, room.code)).match;
  }

  /** Plays `uci` as whoever is on move, `afterMs` after the previous action. */
  async function play(
    match: ChessMatchWire,
    uci: string,
    afterMs = 0,
    thinkMs?: number,
  ): Promise<ChessMatchWire> {
    clock.now += afterMs;
    const uid = match.turn === "white" ? match.white.uid : match.black.uid;
    const outcome = await service.submitMove(uid, match.id, {
      clientMoveId: nextMoveId(),
      uci,
      expectedSeq: match.seq,
      thinkMs,
    });
    return outcome.match;
  }

  async function playAll(match: ChessMatchWire, moves: string[], gapMs = 0) {
    let current = match;
    for (const uci of moves) current = await play(current, uci, gapMs);
    return current;
  }

  return { service, store, clock, published, startMatch, play, playAll, nextMoveId };
}
