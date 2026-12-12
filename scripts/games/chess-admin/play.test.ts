import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { START_FEN } from "../../../apps-games/chess-core/src/index";
import type { ChessMatchWire } from "../../../packages/api/src/games/chess/contracts";
import { ChessClient } from "./api";
import type { Ctx, SocketPort } from "./context";
import { applyEvent, describeOutcome, drive, type PlayState, stateFromMatch } from "./play";
import { PlayerStore } from "./store";

function wireMatch(overrides: Partial<ChessMatchWire> = {}): ChessMatchWire {
  return {
    id: "m1",
    seq: 1,
    status: "active",
    result: null,
    reason: null,
    rated: false,
    origin: "room",
    timeControl: { baseSeconds: 600, incrementSeconds: 0 },
    white: { uid: "phone", nickname: "Phone", rating: 1200 },
    black: { uid: "chess-test:bot", nickname: "Test bot", rating: 1200 },
    yourColor: "black",
    turn: "white",
    fen: START_FEN,
    moves: [],
    pgn: "",
    clock: {
      whiteMs: 6e5,
      blackMs: 6e5,
      running: false,
      turnStartedAt: "",
      deadlineAt: null,
      serverNow: "",
    },
    drawOfferBy: null,
    rematch: { offeredBy: null, matchId: null },
    ratingChange: null,
    createdAt: "",
    ...overrides,
  } as ChessMatchWire;
}

const moveEvent = (seq: number, color: "white" | "black", uci: string, fen: string) =>
  ({
    v: 1,
    t: "event",
    matchId: "m1",
    seq,
    type: "move",
    actorUid: null,
    clientId: null,
    payload: { uci, san: uci, color, ply: seq - 1, fen },
    createdAt: "",
  }) as const;

describe("state reducer", () => {
  const base = stateFromMatch(wireMatch());

  test("a move event updates fen, seq and turn; duplicates are ignored; gaps are flagged", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
    const applied = applyEvent(base, moveEvent(2, "white", "e2e4", fen));
    expect(applied.state).toMatchObject({ seq: 2, fen, turn: "black" });
    expect(applyEvent(applied.state, moveEvent(2, "white", "e2e4", fen)).applied).toBe(false);
    expect(applyEvent(base, moveEvent(5, "white", "e2e4", fen)).gap).toBe(true);
  });

  test("an ended event finishes the match and the outcome is described from our side", () => {
    const ended = {
      v: 1,
      t: "event",
      matchId: "m1",
      seq: 2,
      type: "ended",
      actorUid: null,
      clientId: null,
      payload: { status: "finished", result: "1-0", reason: "checkmate" },
      createdAt: "",
    } as const;
    const { state } = applyEvent(base, ended);
    expect(state.status).toBe("finished");
    expect(describeOutcome(state)).toContain("lost");
    expect(describeOutcome({ ...state, yourColor: "white" } as PlayState)).toContain("won");
  });

  test("refuses a match the player does not sit in", () => {
    expect(() => stateFromMatch(wireMatch({ yourColor: null }))).toThrow();
  });
});

class FakeSocket implements SocketPort {
  readyState = 1;
  onopen: SocketPort["onopen"] = null;
  onmessage: SocketPort["onmessage"] = null;
  onclose: SocketPort["onclose"] = null;
  onerror: SocketPort["onerror"] = null;
  sent: Record<string, any>[] = [];
  constructor(
    readonly url: string,
    readonly protocols: string[],
    private readonly script: (socket: FakeSocket, frame: Record<string, any>) => void,
  ) {
    queueMicrotask(() => this.onopen?.({}));
  }
  send(data: string): void {
    const frame = JSON.parse(data) as Record<string, any>;
    this.sent.push(frame);
    this.script(this, frame);
  }
  receive(frame: unknown): void {
    queueMicrotask(() => this.onmessage?.({ data: JSON.stringify(frame) }));
  }
  close(): void {
    this.readyState = 3;
  }
}

describe("drive", () => {
  test("plays our turn over the socket with a legal move and stops at the result", async () => {
    const lines: string[] = [];
    const sockets: FakeSocket[] = [];
    const ctx: Ctx = {
      fetch: async (input, init) => {
        const url = String(input);
        if (url.endsWith("/matches/m1") && (init?.method ?? "GET") === "GET") {
          return Response.json({ match: wireMatch() });
        }
        throw new Error(`unexpected fetch ${url}`);
      },
      now: () => Date.now(),
      sleep: async () => undefined,
      rng: () => 0,
      out: (line) => lines.push(line),
      apiKey: () => "unused",
      openSocket: (url, protocols) => {
        const socket = new FakeSocket(url, protocols, (self, frame) => {
          if (frame.t === "join") {
            self.receive({
              v: 1,
              t: "snapshot",
              matchId: "m1",
              seq: 1,
              match: wireMatch(),
              fanout: "local",
              pollMs: 2000,
            });
            // The phone (white) moves; then it is our turn.
            self.receive(
              moveEvent(
                2,
                "white",
                "e2e4",
                "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
              ),
            );
          } else if (frame.t === "move") {
            self.receive({
              v: 1,
              t: "event",
              matchId: "m1",
              seq: 3,
              type: "ended",
              actorUid: null,
              clientId: null,
              payload: { status: "finished", result: "0-1", reason: "resign" },
              createdAt: "",
            });
          }
        });
        sockets.push(socket);
        return socket;
      },
      store: new PlayerStore(join(mkdtempSync(join(tmpdir(), "chess-admin-")), "players.json")),
      baseUrl: "https://backend.test",
      env: {},
    };
    ctx.store.savePlayer({
      handle: "bot",
      uid: "chess-test:bot",
      nickname: "Test bot",
      baseUrl: ctx.baseUrl,
      accessToken: { token: "jwt", expiresAt: Date.now() + 3_600_000 },
      refreshToken: "rt1.1.x",
      createdAt: new Date().toISOString(),
    });
    const final = await drive(ctx, new ChessClient(ctx, "bot"), "m1", {
      strategy: "random",
      persona: "odette",
      rng: () => 0,
      thinkMs: 0,
      deadlineMs: 60_000,
    });
    expect(final.status).toBe("finished");
    expect(sockets[0]?.url).toBe("wss://backend.test/api/chess/ws");
    expect(sockets[0]?.protocols).toEqual(["chess.v1", "bearer.jwt"]);
    const move = sockets[0]?.sent.find((frame) => frame.t === "move");
    // rng()=0 picks the first legal black move; the frame carries the seq it was computed on.
    expect(move).toMatchObject({ matchId: "m1", expectedSeq: 2 });
    expect(move?.uci).toMatch(/^[a-h][1-8][a-h][1-8]$/);
    expect(lines.some((line) => line.includes("game over: finished result=0-1"))).toBe(true);
  });
});
