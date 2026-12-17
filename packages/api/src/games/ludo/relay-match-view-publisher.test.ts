import type { MatchTransport, RelayPublishFrame } from "@repo/match-core";
import { describe, expect, it, vi } from "vitest";
import { NullTransport } from "../match/transport";
import type { LudoMatchView } from "./contracts";
import { resolveMatchViewPublisher } from "./dependencies";
import {
  InMemoryMatchViewPublisher,
  type MatchViewPublisher,
  NullMatchViewPublisher,
} from "./match-view-publisher";
import { FanoutMatchViewPublisher, RelayMatchViewPublisher } from "./relay-match-view-publisher";
import { matchViewToWire } from "./wire";

function view(matchId = "m1"): LudoMatchView {
  return {
    matchId,
    environment: "debug",
    matchState: {
      matchId,
      environment: "debug",
      mode: "quick",
      status: "active",
      players: [
        {
          seat: 0,
          subject: "firebase-uid-alice",
          color: "red",
          tokens: [{ id: 0, pathPosition: 4 }],
          captureCount: 0,
        },
        {
          seat: 1,
          subject: "bot:7d2a",
          color: "green",
          tokens: [{ id: 0, pathPosition: 0 }],
          captureCount: 0,
        },
      ],
      currentPlayerIndex: 0,
      phase: "awaiting_move",
      currentRoll: 5,
      consecutiveSixes: 0,
      winnerOrder: [],
      deadlineAt: "2026-01-01T00:00:30.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    recentEvents: [],
    publishedAt: "2026-01-01T00:00:01.000Z",
  };
}

class RecordingTransport implements MatchTransport {
  readonly frames: RelayPublishFrame[] = [];
  async publish(frame: RelayPublishFrame): Promise<void> {
    this.frames.push(frame);
  }
}

describe("RelayMatchViewPublisher", () => {
  it("publishes the fanned-out wire view into room ludo:<matchId>", async () => {
    const transport = new RecordingTransport();
    await new RelayMatchViewPublisher(transport).publish("ludo", "debug", "m1", view());
    expect(transport.frames).toEqual([
      { gameId: "ludo", matchId: "m1", payload: matchViewToWire(view(), null) },
    ]);
  });

  it("puts no uid and no bot marker on the wire", async () => {
    const transport = new RecordingTransport();
    await new RelayMatchViewPublisher(transport).publish("ludo", "debug", "m1", view());
    const wire = JSON.stringify(transport.frames[0]?.payload);
    expect(wire).not.toContain("firebase-uid-alice");
    expect(wire).not.toContain("bot:");
    expect(wire).not.toContain("is_bot");
  });
});

describe("FanoutMatchViewPublisher", () => {
  it("publishes to every member", async () => {
    const a = new InMemoryMatchViewPublisher();
    const b = new InMemoryMatchViewPublisher();
    await new FanoutMatchViewPublisher([a, b]).publish("ludo", "debug", "m1", view());
    expect(a.calls).toHaveLength(1);
    expect(b.calls).toHaveLength(1);
  });

  it("still publishes to the others when one member fails, then rethrows the failure", async () => {
    const failing: MatchViewPublisher = {
      publish: vi.fn(async () => {
        throw new Error("firestore unavailable");
      }),
    };
    const relay = new RecordingTransport();
    const fanout = new FanoutMatchViewPublisher([failing, new RelayMatchViewPublisher(relay)]);
    await expect(fanout.publish("ludo", "debug", "m1", view())).rejects.toThrow(
      "firestore unavailable",
    );
    expect(relay.frames).toHaveLength(1);
  });
});

describe("resolveMatchViewPublisher with the relay", () => {
  it("is unchanged while the relay is off", () => {
    expect(resolveMatchViewPublisher(new NullTransport())).toBeInstanceOf(NullMatchViewPublisher);
  });

  it("fans out to the relay once a relay transport exists", async () => {
    const transport = new RecordingTransport();
    await resolveMatchViewPublisher(transport).publish("ludo", "debug", "m1", view());
    expect(transport.frames).toEqual([
      { gameId: "ludo", matchId: "m1", payload: matchViewToWire(view(), null) },
    ]);
  });
});
