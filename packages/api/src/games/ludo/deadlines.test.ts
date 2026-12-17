import { describe, expect, it } from "vitest";
import { ludoBotFillDecision } from "./bot-fill-policy";
import { ludoDeadlineId, parseLudoDeadlineId, roomDeadline, ticketDeadline } from "./deadlines";
import type { LudoMatchmakingTicketRow, LudoRoomRow } from "./store";

const NOW = Date.parse("2026-12-16T12:00:00.000Z");

function ticket(overrides: Partial<LudoMatchmakingTicketRow> = {}): LudoMatchmakingTicketRow {
  return {
    ticketId: "t1",
    environment: "debug",
    subject: "alice",
    mode: "classic",
    seatTarget: 2,
    status: "searching",
    matchedMatchId: null,
    coinTier: null,
    createdAt: new Date(NOW).toISOString(),
    expiresAt: new Date(NOW + 30 * 60_000).toISOString(),
    ...overrides,
  } as LudoMatchmakingTicketRow;
}

describe("ludo deadline ids", () => {
  it("round-trip the environment and subject", () => {
    expect(parseLudoDeadlineId(ludoDeadlineId("staging", "abc:def"))).toEqual({
      environment: "staging",
      id: "abc:def",
    });
  });

  it("reject ids that do not name a known environment", () => {
    expect(parseLudoDeadlineId("nowhere:abc")).toBeNull();
    expect(parseLudoDeadlineId("debug:")).toBeNull();
    expect(parseLudoDeadlineId("abc")).toBeNull();
  });
});

describe("ticket deadlines", () => {
  it("a free ticket falls due for bot-fill within the policy window, before it expires", () => {
    const due = ticketDeadline("debug", ticket());
    const waitMs = Date.parse(due?.dueAt ?? "") - NOW;
    expect(waitMs).toBeGreaterThanOrEqual(15_000);
    expect(waitMs).toBeLessThanOrEqual(28_000);
    expect(ludoBotFillDecision(ticket(), NOW + waitMs).fill).toBe(true);
    expect(ludoBotFillDecision(ticket(), NOW + waitMs - 1000).fill).toBe(false);
  });

  it("a coin ticket is never bot-filled, so it only falls due when it expires", () => {
    const coin = ticket({ coinTier: "low" });
    expect(ludoBotFillDecision(coin, NOW + 10 * 60_000).fill).toBe(false);
    expect(ticketDeadline("debug", coin)?.dueAt).toBe(coin.expiresAt);
  });

  it("a ticket that is not searching has no deadline", () => {
    for (const status of ["matched", "cancelled", "expired"] as const) {
      expect(ticketDeadline("debug", ticket({ status }))).toBeNull();
    }
  });
});

describe("room deadlines", () => {
  const room = {
    roomCode: "ABCD",
    matchId: null,
    expiresAt: new Date(NOW + 60_000).toISOString(),
  } as LudoRoomRow;

  it("an unfilled room falls due at its expiry", () => {
    expect(roomDeadline("debug", room)?.dueAt).toBe(room.expiresAt);
  });

  it("a room with a match needs nothing", () => {
    expect(roomDeadline("debug", { ...room, matchId: "m1" })).toBeNull();
  });
});
