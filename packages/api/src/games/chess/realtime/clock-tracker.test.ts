import { describe, expect, it } from "vitest";
import type { ChessMatchEvent } from "../contracts";
import { InProcessBus } from "./bus";
import { ClockTracker } from "./clock-tracker";
import { createInstance, newStore, startMatch } from "./test-support";

const event = (
  seq: number,
  type: ChessMatchEvent["type"],
  payload: Record<string, unknown>,
  createdAt: string,
): ChessMatchEvent => ({
  matchId: "m",
  seq,
  type,
  actorUid: "u",
  clientId: null,
  payload,
  createdAt,
});

describe("ClockTracker", () => {
  it("follows moves and the end of the game from a snapshot", async () => {
    const { service } = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const id = await startMatch(service, "w", "b", { baseSeconds: 180, incrementSeconds: 2 });
    const snapshot = await service.getMatch("w", id);
    const tracker = ClockTracker.fromWire(snapshot);
    // Before both sides moved the clock is stopped and the first-move window applies.
    expect(tracker.frame(id, 5)).toMatchObject({ whiteMs: 180_000, running: false, turn: "white" });
    expect(tracker.deadlineAt()).toBe(Date.parse(snapshot.clock.turnStartedAt) + 60_000);

    tracker.apply(
      event(
        2,
        "move",
        { ply: 1, color: "white", whiteMs: 182_000, blackMs: 180_000 },
        "2026-12-11T12:00:05.000Z",
      ),
    );
    expect(tracker.frame(id, 5)).toMatchObject({ turn: "black", whiteMs: 182_000, running: false });
    tracker.apply(
      event(
        3,
        "move",
        { ply: 2, color: "black", whiteMs: 182_000, blackMs: 181_000 },
        "2026-12-11T12:00:07.000Z",
      ),
    );
    const running = tracker.frame(id, 9);
    expect(running).toMatchObject({ turn: "white", blackMs: 181_000, running: true, serverNow: 9 });
    expect(running.deadlineAt).toBe(Date.parse("2026-12-11T12:00:07.000Z") + 182_000);

    // Older or repeated events never move the clock backwards.
    tracker.apply(
      event(
        3,
        "move",
        { ply: 2, color: "black", whiteMs: 1, blackMs: 1 },
        "2026-12-11T12:00:08.000Z",
      ),
    );
    expect(tracker.frame(id, 9).whiteMs).toBe(182_000);

    tracker.apply(event(4, "ended", { status: "finished" }, "2026-12-11T12:00:10.000Z"));
    expect(tracker.frame(id, 10)).toMatchObject({ running: false, deadlineAt: null });
    expect(tracker.isActive).toBe(false);
  });

  it("has no deadline for an untimed game once both sides moved", async () => {
    const { service } = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const id = await startMatch(service, "w", "b", { baseSeconds: 0, incrementSeconds: 0 });
    const tracker = ClockTracker.fromWire(await service.getMatch("w", id));
    tracker.apply(
      event(
        2,
        "move",
        { ply: 1, color: "white", whiteMs: 0, blackMs: 0 },
        "2026-12-11T12:00:05.000Z",
      ),
    );
    tracker.apply(
      event(
        3,
        "move",
        { ply: 2, color: "black", whiteMs: 0, blackMs: 0 },
        "2026-12-11T12:00:06.000Z",
      ),
    );
    expect(tracker.deadlineAt()).toBeNull();
    expect(tracker.frame(id, 1).running).toBe(false);
  });
});
