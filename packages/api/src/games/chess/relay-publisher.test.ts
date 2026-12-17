import type { MatchTransport, RelayPublishFrame } from "@repo/match-core";
import { describe, expect, it, vi } from "vitest";
import { NullTransport } from "../match/transport";
import type { ChessMatchEvent } from "./contracts";
import type { ChessEventPublisher } from "./publisher";
import {
  ChessRelayPublisher,
  chessEventPublisherFor,
  FanoutChessPublisher,
  relayEventFrame,
} from "./relay-publisher";

const moveEvent: ChessMatchEvent = {
  matchId: "m1",
  seq: 7,
  type: "move",
  actorUid: "firebase-uid-white",
  clientId: "client-1",
  payload: { uci: "e2e4", san: "e4", color: "white", ply: 1 },
  createdAt: "2026-12-16T12:00:00.000Z",
};

class RecordingTransport implements MatchTransport {
  readonly frames: RelayPublishFrame[] = [];
  async publish(frame: RelayPublishFrame): Promise<void> {
    this.frames.push(frame);
  }
}

describe("ChessRelayPublisher", () => {
  it("publishes the events of one commit as a single frame in room chess:<matchId>", async () => {
    const transport = new RecordingTransport();
    const second: ChessMatchEvent = { ...moveEvent, seq: 8, type: "ended", actorUid: null };
    await new ChessRelayPublisher(transport).publish("m1", [moveEvent, second]);
    expect(transport.frames).toHaveLength(1);
    expect(transport.frames[0]).toMatchObject({ gameId: "chess", matchId: "m1" });
    const payload = transport.frames[0]?.payload as { events: Array<{ seq: number }> };
    expect(payload.events.map((e) => e.seq)).toEqual([7, 8]);
  });

  it("carries the event frame without the actor's uid", async () => {
    const frame = relayEventFrame(moveEvent);
    expect(frame).toMatchObject({
      t: "event",
      matchId: "m1",
      seq: 7,
      type: "move",
      actorUid: null,
      clientId: null,
      payload: moveEvent.payload,
    });
    const transport = new RecordingTransport();
    await new ChessRelayPublisher(transport).publish("m1", [moveEvent]);
    expect(JSON.stringify(transport.frames)).not.toContain("firebase-uid-white");
  });

  it("gives a human move and a bot move the same shape", async () => {
    const botMove: ChessMatchEvent = {
      ...moveEvent,
      seq: 8,
      actorUid: "bot-uid-black",
      clientId: null,
      payload: { uci: "e7e5", san: "e5", color: "black", ply: 2 },
    };
    const human = relayEventFrame(moveEvent);
    const bot = relayEventFrame(botMove);
    expect(Object.keys(human).sort()).toEqual(Object.keys(bot).sort());
    expect(human.clientId).toBeNull();
    expect(bot.clientId).toBeNull();
    expect(human.actorUid).toBe(bot.actorUid);
    const transport = new RecordingTransport();
    await new ChessRelayPublisher(transport).publish("m1", [moveEvent, botMove]);
    expect(JSON.stringify(transport.frames)).not.toContain("client-1");
  });

  it("strips both seats' uids from the started event", async () => {
    const started: ChessMatchEvent = {
      matchId: "m1",
      seq: 1,
      type: "started",
      actorUid: null,
      clientId: null,
      payload: {
        white: { uid: "firebase-uid-white", nickname: "Ada", rating: 1200 },
        black: { uid: "bot-uid-black", nickname: "Rook", rating: 1180 },
        baseSeconds: 300,
        incrementSeconds: 0,
        rated: true,
        origin: "matchmaking",
      },
      createdAt: "2026-12-16T12:00:00.000Z",
    };
    const transport = new RecordingTransport();
    await new ChessRelayPublisher(transport).publish("m1", [started]);
    const json = JSON.stringify(transport.frames);
    expect(json).not.toContain("firebase-uid-white");
    expect(json).not.toContain("bot-uid-black");
    expect(relayEventFrame(started).payload).toMatchObject({
      white: { nickname: "Ada", rating: 1200 },
      black: { nickname: "Rook", rating: 1180 },
      baseSeconds: 300,
    });
  });

  it("publishes nothing for an empty batch", async () => {
    const transport = new RecordingTransport();
    await new ChessRelayPublisher(transport).publish("m1", []);
    expect(transport.frames).toHaveLength(0);
  });
});

describe("FanoutChessPublisher", () => {
  it("keeps publishing to the others when one member fails, then rethrows", async () => {
    const failing: ChessEventPublisher = {
      publish: vi.fn(async () => {
        throw new Error("redis down");
      }),
    };
    const transport = new RecordingTransport();
    const fanout = new FanoutChessPublisher([failing, new ChessRelayPublisher(transport)]);
    await expect(fanout.publish("m1", [moveEvent])).rejects.toThrow("redis down");
    expect(transport.frames).toHaveLength(1);
  });
});

describe("chessEventPublisherFor", () => {
  it("is the realtime publisher alone while the relay is off", () => {
    const realtime: ChessEventPublisher = { publish: vi.fn() };
    expect(chessEventPublisherFor(new NullTransport(), realtime)).toBe(realtime);
  });

  it("publishes to the realtime and the relay when the relay is on", async () => {
    const realtime = { publish: vi.fn() };
    const transport = new RecordingTransport();
    await chessEventPublisherFor(transport, realtime).publish("m1", [moveEvent]);
    expect(realtime.publish).toHaveBeenCalledWith("m1", [moveEvent]);
    expect(transport.frames).toHaveLength(1);
  });
});
