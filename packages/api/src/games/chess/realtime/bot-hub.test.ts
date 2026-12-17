import { afterEach, describe, expect, it, vi } from "vitest";
import { BOT_AFTER_20S } from "../test-helpers";
import { InProcessBus } from "./bus";
import { createInstance, moveFrame, newStore, type TestInstance } from "./test-support";

/// The Vercel WebSocket hub with a server bot in the match: the bot's seat reads as present and
/// its reply is applied on time without the relay.

const UNRATED = { baseSeconds: 300, incrementSeconds: 0, rated: false };

async function botMatch(instance: TestInstance): Promise<string> {
  const ticket = await instance.service.createTicket("alice", UNRATED);
  await vi.advanceTimersByTimeAsync(21_000);
  const matched = await instance.service.getTicket("alice", ticket.id);
  return matched.matchId as string;
}

function botInstance() {
  return createInstance({
    store: newStore(),
    bus: new InProcessBus("a"),
    // A tail interval far beyond the test: only the bot timer can apply the reply.
    hub: { deadlineSlackMs: 50, tailMs: 600_000 },
    service: {
      botFillPolicy: BOT_AFTER_20S,
      // The bot takes black.
      random: () => 0.9,
      botChooser: (request) => ({ uci: request.movesUci.length === 1 ? "e7e5" : "g8f6" }),
    },
  });
}

describe("a bot match on the realtime hub", () => {
  afterEach(() => vi.useRealTimers());

  it("reports the bot's seat as present although it never opens a socket", async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
    });
    const instance = botInstance();
    const matchId = await botMatch(instance);
    const alice = instance.connect("alice");
    alice.socket.receive({ t: "join", matchId, ref: "j" });
    await vi.advanceTimersByTimeAsync(50);
    expect(alice.socket.of("presence").at(-1)).toMatchObject({ white: true, black: true });
    // Nothing on the wire tells a client which seat is the bot.
    expect(JSON.stringify(alice.socket.frames)).not.toMatch(/bot/i);
  });

  it("applies the bot's reply when it is due, with the human's clock starting then", async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
    });
    const instance = botInstance();
    const matchId = await botMatch(instance);
    const alice = instance.connect("alice");
    alice.socket.receive({ t: "join", matchId, ref: "j" });
    await vi.advanceTimersByTimeAsync(50);
    alice.socket.receive(moveFrame("e2e4", 1));
    await vi.advanceTimersByTimeAsync(100);
    expect(alice.socket.of("event").map((e) => e.seq)).toEqual([2]);

    // No HTTP read, no cron: the hub's timer applies the reply at its due moment.
    await vi.advanceTimersByTimeAsync(20_000);
    const replies = alice.socket.of("event").filter((e) => e.seq === 3);
    expect(replies).toHaveLength(1);
    expect(replies[0]).toMatchObject({ type: "move", payload: { uci: "e7e5", color: "black" } });
    const clock = alice.socket.of("clock").at(-1);
    expect(clock).toMatchObject({ turn: "white", running: true, whiteMs: 300_000 });
    // The human's turn started when the reply was applied, a full clock from the deadline.
    expect((clock?.deadlineAt ?? 0) - (clock?.turnStartedAt ?? 0)).toBe(300_000);
    expect(clock?.turnStartedAt).toBeGreaterThan(Date.now() - 20_000);
  });
});
