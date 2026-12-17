import { describe, expect, it } from "vitest";
import type { ChessMatchEvent } from "./contracts";
import { publicEvent } from "./public-event";

const event = (overrides: Partial<ChessMatchEvent>): ChessMatchEvent => ({
  matchId: "m1",
  seq: 3,
  type: "move",
  actorUid: "uid-white",
  clientId: "client-1",
  payload: { uci: "e2e4", color: "white" },
  createdAt: "2026-12-17T12:00:00.000Z",
  ...overrides,
});

describe("publicEvent", () => {
  it("nulls the actor and the client id so a human move and a bot move look the same", () => {
    const human = publicEvent(event({}));
    const bot = publicEvent(event({ actorUid: "bot-uid", clientId: null }));
    expect(human.actorUid).toBeNull();
    expect(human.clientId).toBeNull();
    expect(bot.actorUid).toBeNull();
    expect(bot.clientId).toBeNull();
    expect(Object.keys(human)).toEqual(Object.keys(bot));
  });

  it("strips every uid from the started payload and keeps the rest", () => {
    const started = publicEvent(
      event({
        type: "started",
        actorUid: null,
        clientId: null,
        payload: {
          white: { uid: "uid-white", nickname: "Ada", rating: 1200 },
          black: { uid: "bot-uid", nickname: "Rook", rating: 1180 },
          rated: false,
        },
      }),
    );
    expect(started.payload).toEqual({
      white: { nickname: "Ada", rating: 1200 },
      black: { nickname: "Rook", rating: 1180 },
      rated: false,
    });
    expect(JSON.stringify(started)).not.toMatch(/uid-white|bot-uid/);
  });

  it("does not change the event it was given", () => {
    const original = event({});
    publicEvent(original);
    expect(original.actorUid).toBe("uid-white");
    expect(original.clientId).toBe("client-1");
  });
});
