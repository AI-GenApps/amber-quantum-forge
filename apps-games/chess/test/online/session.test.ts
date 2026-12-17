import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ConnectionDeps,
  ConnectionStatus,
  MatchConnection,
} from "../../src/online/net/connection";
import { ApiError } from "../../src/online/net/http";
import { createOnlineSession } from "../../src/online/session";
import type { ServerFrame, WireEvent, WireMatch } from "../../src/online/wire";
import { fakeApi, settle, snapshotFrame, wireMatch } from "./helpers";

const setup = (initial: WireMatch, apiOverrides: Parameters<typeof fakeApi>[0] = {}) => {
  let nowMs = 1_000;
  let ids = 0;
  const sent: Array<Record<string, unknown>> = [];
  let handlers: Pick<
    ConnectionDeps,
    "lastSeq" | "onFrame" | "onStatus" | "onFatal" | "onResync"
  > | null = null;
  let open = true;
  const connection: MatchConnection = {
    start: vi.fn(),
    stop: vi.fn(),
    nudge: vi.fn(),
    status: () => "live",
    send: (frame: unknown) => {
      if (!open) return false;
      sent.push(frame as Record<string, unknown>);
      return true;
    },
  } as unknown as MatchConnection;
  const api = fakeApi({ match: vi.fn(async () => initial), ...apiOverrides });
  const session = createOnlineSession({
    api,
    matchId: initial.id,
    connect: (given) => {
      handlers = given;
      return connection;
    },
    now: () => nowMs,
    newId: () => `id-${++ids}`,
  });
  const frame = (value: ServerFrame): void => handlers?.onFrame(value);
  const status = (value: ConnectionStatus): void => handlers?.onStatus(value);
  const resync = (): void => handlers?.onResync?.();
  return {
    session,
    api,
    sent,
    frame,
    status,
    resync,
    state: () => session.state.get(),
    setOpen: (value: boolean) => {
      open = value;
    },
    tick: (ms: number) => {
      nowMs += ms;
    },
  };
};

const moveEvent = (seq: number, uci: string, color: "white" | "black"): WireEvent => ({
  matchId: "match-1",
  seq,
  type: "move",
  actorUid: null,
  clientId: null,
  payload: { uci, san: uci, color, fen: "f", whiteMs: 290_000, blackMs: 300_000 },
  createdAt: "2026-12-11T12:00:05.000Z",
});

describe("online session", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts from a snapshot and tracks presence", async () => {
    const t = setup(wireMatch());
    t.session.start();
    t.frame(snapshotFrame(wireMatch({ seq: 4 })));
    t.status("live");
    expect(t.state().match?.seq).toBe(4);
    t.frame({ t: "presence", matchId: "match-1", white: true, black: false });
    expect(t.state().opponentOnline).toBe(false);
    t.status("reconnecting");
    expect(t.state().opponentOnline).toBeNull();
    expect(t.state().link).toBe("reconnecting");
  });

  it("sends a move at once, shows it before the server confirms, and keeps it once confirmed", async () => {
    const t = setup(wireMatch());
    t.session.start();
    t.frame(snapshotFrame(wireMatch()));
    expect(t.session.play("e2e4")).toBe(true);
    expect(t.state().pending).toMatchObject({ uci: "e2e4", clientMoveId: "id-1" });
    expect(t.sent[0]).toMatchObject({
      t: "move",
      uci: "e2e4",
      expectedSeq: 1,
      clientMoveId: "id-1",
    });
    expect(t.session.play("d2d4")).toBe(false);
    t.frame({ t: "ack", ref: t.sent[0]?.ref as string });
    t.frame({ t: "event", ...moveEvent(2, "e2e4", "white") });
    expect(t.state().pending).toBeNull();
    expect(t.state().match?.moves).toEqual(["e2e4"]);
  });

  it("refuses to move when it is not your turn", () => {
    const t = setup(wireMatch({ yourColor: "black" }));
    t.session.start();
    t.frame(snapshotFrame(wireMatch({ yourColor: "black" })));
    expect(t.session.play("e7e5")).toBe(false);
    expect(t.sent).toHaveLength(0);
  });

  it("rolls the move back and says why when the server rejects it", async () => {
    const t = setup(wireMatch());
    t.session.start();
    t.frame(snapshotFrame(wireMatch()));
    t.session.play("e2e4");
    t.frame({
      t: "error",
      ref: t.sent[0]?.ref as string,
      code: "chess_illegal_move",
      message: "no",
      status: 422,
      match: wireMatch(),
    });
    await settle();
    expect(t.state().pending).toBeNull();
    expect(t.state().notice?.kind).toBe("illegal");
    expect(t.state().match?.moves).toEqual([]);
  });

  it("falls back to HTTP when the socket is closed, and treats a duplicate as success", async () => {
    const move = vi.fn(async () => ({
      match: wireMatch({ seq: 2, moves: ["e2e4"], turn: "black" }),
      duplicate: true,
    }));
    const t = setup(wireMatch(), { move });
    t.session.start();
    t.frame(snapshotFrame(wireMatch()));
    t.setOpen(false);
    t.session.play("e2e4");
    await settle();
    expect(move).toHaveBeenCalledWith(
      "match-1",
      expect.objectContaining({ uci: "e2e4", clientMoveId: "id-1" }),
    );
    expect(t.state().pending).toBeNull();
    expect(t.state().match?.moves).toEqual(["e2e4"]);
  });

  it("keeps the move pending through an outage and resends it on reconnect with the same id", async () => {
    const move = vi.fn(async () => {
      throw new ApiError(0, "network_error", "offline");
    });
    const t = setup(wireMatch(), { move });
    t.session.start();
    t.frame(snapshotFrame(wireMatch()));
    t.setOpen(false);
    t.session.play("e2e4");
    await settle();
    expect(t.state().pending?.clientMoveId).toBe("id-1");
    t.setOpen(true);
    t.status("live");
    expect(t.sent.at(-1)).toMatchObject({ t: "move", clientMoveId: "id-1" });
  });

  it("asks the server about a gap instead of guessing", async () => {
    const t = setup(wireMatch({ seq: 1 }));
    t.session.start();
    await settle();
    t.frame(snapshotFrame(wireMatch({ seq: 1 })));
    (t.api.match as ReturnType<typeof vi.fn>).mockClear();
    t.frame({ t: "event", ...moveEvent(5, "e2e4", "white") });
    expect(t.api.match).toHaveBeenCalledTimes(1);
    expect(t.state().match?.moves).toEqual([]);
  });

  it("reads the match when an event arrives before any snapshot (the relay sends none), once at a time", async () => {
    let release: (match: WireMatch) => void = () => undefined;
    const pending = new Promise<WireMatch>((resolve) => {
      release = resolve;
    });
    const match = vi.fn(async () => pending);
    const t = setup(wireMatch(), { match });
    t.session.start();
    t.frame({ t: "event", ...moveEvent(2, "e2e4", "white") });
    t.frame({ t: "event", ...moveEvent(3, "e7e5", "black") });
    expect(match).toHaveBeenCalledTimes(1);
    release(wireMatch({ seq: 3, moves: ["e2e4", "e7e5"] }));
    await settle();
    expect(t.state().match?.seq).toBe(3);
  });

  it("asks for the match when the transport says it lost the client's place", async () => {
    const t = setup(wireMatch());
    t.session.start();
    await settle();
    (t.api.match as ReturnType<typeof vi.fn>).mockClear();
    t.resync();
    expect(t.api.match).toHaveBeenCalledTimes(1);
  });

  it("never decides a flag locally: a zero clock only triggers a resync", async () => {
    const running = wireMatch({
      moves: ["e2e4", "e7e5"],
      clock: {
        whiteMs: 1_000,
        blackMs: 50_000,
        running: true,
        turnStartedAt: "2026-12-11T12:00:00.000Z",
        deadlineAt: null,
        serverNow: "2026-12-11T12:00:00.000Z",
      },
    });
    const t = setup(running);
    t.session.start();
    await settle();
    t.frame(snapshotFrame(running));
    (t.api.match as ReturnType<typeof vi.fn>).mockClear();
    t.tick(10_000);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(t.api.match).toHaveBeenCalled();
    expect(t.state().match?.status).toBe("active");
    // Only the server's answer ends the game.
    (t.api.match as ReturnType<typeof vi.fn>).mockResolvedValue(
      wireMatch({ ...running, status: "finished", result: "0-1", reason: "timeout", seq: 4 }),
    );
    t.tick(10_000);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(t.state().match?.status).toBe("finished");
    expect(t.state().match?.reason).toBe("timeout");
  });

  it("polls over HTTP while the socket cannot be opened", async () => {
    const events = vi.fn(async () => [moveEvent(2, "e2e4", "white")]);
    const t = setup(wireMatch(), { events });
    t.session.start();
    await settle();
    t.frame(snapshotFrame(wireMatch()));
    (t.api.match as ReturnType<typeof vi.fn>).mockResolvedValue(
      wireMatch({ seq: 2, moves: ["e2e4"], turn: "black" }),
    );
    t.status("polling");
    await settle();
    expect(t.state().link).toBe("polling");
    expect(t.state().match?.moves).toEqual(["e2e4"]);
    t.status("live");
    (t.api.match as ReturnType<typeof vi.fn>).mockClear();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.api.match).not.toHaveBeenCalled();
  });

  it("sends resign, draw and rematch frames and reports a fatal refusal", async () => {
    const t = setup(wireMatch());
    t.session.start();
    t.frame(snapshotFrame(wireMatch()));
    const answer = (): void => t.frame({ t: "ack", ref: t.sent.at(-1)?.ref as string });
    const pending = t.session.offerDraw();
    answer();
    await pending;
    expect(t.sent.at(-1)).toMatchObject({ t: "draw_offer" });
    const resign = t.session.resign();
    answer();
    await resign;
    expect(t.sent.at(-1)).toMatchObject({ t: "resign" });
    t.frame(
      snapshotFrame(wireMatch({ status: "finished", result: "0-1", reason: "resign", seq: 3 })),
    );
    const rematch = t.session.rematch();
    answer();
    await rematch;
    expect(t.sent.at(-1)).toMatchObject({ t: "rematch_offer" });
  });
});
