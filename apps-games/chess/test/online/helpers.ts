import { vi } from "vitest";
import type { ChessApi } from "../../src/online/net/api";
import type { SocketPort } from "../../src/online/net/connection";
import type { ServerFrame, WireMatch } from "../../src/online/wire";

/** A WebSocket the test drives by hand. */
export class FakeSocket implements SocketPort {
  readyState = 0;
  onopen: SocketPort["onopen"] = null;
  onmessage: SocketPort["onmessage"] = null;
  onclose: SocketPort["onclose"] = null;
  onerror: SocketPort["onerror"] = null;
  readonly sent: Array<Record<string, unknown>> = [];
  constructor(
    readonly url: string,
    readonly protocols: string[] | undefined,
  ) {}
  send(data: string): void {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close(code = 1000): void {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  /** The server accepts the handshake. */
  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }
  receive(frame: ServerFrame | Record<string, unknown>): void {
    this.onmessage?.({ data: JSON.stringify({ v: 1, ...frame }) });
  }
  /** The server (or the network) drops the connection. */
  drop(code = 1006): void {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

export const socketFactory = () => {
  const sockets: FakeSocket[] = [];
  const factory = (url: string, protocols?: string[]): SocketPort => {
    const socket = new FakeSocket(url, protocols);
    sockets.push(socket);
    return socket;
  };
  return { sockets, factory, last: (): FakeSocket => sockets[sockets.length - 1] as FakeSocket };
};

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const wireMatch = (overrides: Partial<WireMatch> = {}): WireMatch => ({
  id: "match-1",
  seq: 1,
  status: "active",
  result: null,
  reason: null,
  rated: true,
  origin: "room",
  timeControl: { baseSeconds: 300, incrementSeconds: 0 },
  white: { uid: "u-white", nickname: "Alice", rating: 1200 },
  black: { uid: "u-black", nickname: "Bruno", rating: 1230 },
  yourColor: "white",
  turn: "white",
  fen: START_FEN,
  moves: [],
  pgn: "",
  clock: {
    whiteMs: 300_000,
    blackMs: 300_000,
    running: false,
    turnStartedAt: "2026-12-11T12:00:00.000Z",
    deadlineAt: "2026-12-11T12:01:00.000Z",
    serverNow: "2026-12-11T12:00:00.000Z",
  },
  drawOfferBy: null,
  rematch: { offeredBy: null, matchId: null },
  ratingChange: null,
  ...overrides,
});

export const snapshotFrame = (match: WireMatch): ServerFrame => ({
  t: "snapshot",
  matchId: match.id,
  seq: match.seq,
  match,
  fanout: "local",
  pollMs: 3000,
});

export const fakeApi = (overrides: Partial<ChessApi> = {}): ChessApi => ({
  profile: vi.fn(),
  setNickname: vi.fn(),
  createRoom: vi.fn(),
  getRoom: vi.fn(),
  joinRoom: vi.fn(),
  cancelRoom: vi.fn(),
  createTicket: vi.fn(),
  getTicket: vi.fn(),
  cancelTicket: vi.fn(),
  active: vi.fn(async () => []),
  match: vi.fn(),
  events: vi.fn(async () => []),
  move: vi.fn(),
  act: vi.fn(),
  chat: vi.fn(),
  relayToken: vi.fn(),
  deleteAccount: vi.fn(async () => undefined),
  ...overrides,
});

/** Lets pending promise callbacks run. */
export const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
