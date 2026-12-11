import { describe, expect, it } from "vitest";
import { ChessError } from "../errors";
import { FrameError, parseClientFrame } from "./protocol";

const frame = (body: Record<string, unknown>) => JSON.stringify({ v: 1, ...body });

describe("parseClientFrame", () => {
  it("parses join with and without lastSeq", () => {
    expect(
      parseClientFrame(frame({ t: "join", matchId: "abc-123", lastSeq: 4, ref: "r1" })),
    ).toEqual({
      v: 1,
      ref: "r1",
      t: "join",
      matchId: "abc-123",
      lastSeq: 4,
    });
    expect(parseClientFrame(frame({ t: "join", matchId: "abc-123" }))).toMatchObject({
      lastSeq: null,
    });
  });

  it("parses a move with the same validator as the HTTP route", () => {
    const parsed = parseClientFrame(
      frame({
        t: "move",
        clientMoveId: "move-00000001",
        uci: "e2e4",
        expectedSeq: 1,
        thinkMs: 800,
      }),
    );
    expect(parsed).toMatchObject({
      t: "move",
      move: { clientMoveId: "move-00000001", uci: "e2e4", expectedSeq: 1, thinkMs: 800 },
    });
    expect(() =>
      parseClientFrame(frame({ t: "move", clientMoveId: "x", uci: "e2e4", expectedSeq: 1 })),
    ).toThrow(ChessError);
    expect(() =>
      parseClientFrame(
        frame({ t: "move", clientMoveId: "move-00000001", uci: "e2", expectedSeq: 1 }),
      ),
    ).toThrow(ChessError);
  });

  it("accepts the simple actions and chat phrases only from the preset list", () => {
    for (const t of [
      "resign",
      "abort",
      "draw_offer",
      "draw_accept",
      "draw_decline",
      "rematch_offer",
      "rematch_accept",
    ]) {
      expect(parseClientFrame(frame({ t }))).toMatchObject({ t });
    }
    expect(parseClientFrame(frame({ t: "chat", phraseId: "good_luck" }))).toMatchObject({
      t: "chat",
      phrase: "good_luck",
    });
    expect(() => parseClientFrame(frame({ t: "chat", phraseId: "free text here" }))).toThrow(
      ChessError,
    );
    expect(() => parseClientFrame(frame({ t: "chat" }))).toThrow(ChessError);
  });

  it("rejects malformed frames", () => {
    expect(() => parseClientFrame("not json")).toThrow(FrameError);
    expect(() => parseClientFrame("[]")).toThrow(FrameError);
    expect(() => parseClientFrame(JSON.stringify({ t: "ping" }))).toThrow(/version/);
    expect(() => parseClientFrame(JSON.stringify({ v: 2, t: "ping" }))).toThrow(/version/);
    expect(() => parseClientFrame(frame({ t: "explode" }))).toThrow(/Unknown frame type/);
    expect(() => parseClientFrame(frame({ t: "join", matchId: "ok-id", lastSeq: -1 }))).toThrow(
      FrameError,
    );
    expect(() => parseClientFrame(frame({ t: "ping", ref: 5 }))).toThrow(FrameError);
    expect(() => parseClientFrame("x".repeat(5000))).toThrow(/too large/);
  });
});
