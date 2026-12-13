import { describe, expect, it } from "vitest";
import {
  cancelSearch,
  createSequencer,
  fenTurn,
  INIT_COMMANDS,
  isSearching,
  receive,
  SEARCH_DEPTH,
  type SequencerEvent,
  type SequencerState,
  submitFen,
} from "../../src/engine/sequencer";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
const AFTER_E5 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2";

const info = (depth: number, cp: number) =>
  `info depth ${depth} seldepth ${depth + 3} score cp ${cp} nodes ${depth * 100} pv e2e4`;

const feed = (state: SequencerState, lines: readonly string[]) => {
  const events: SequencerEvent[] = [];
  let next = state;
  for (const line of lines) {
    const step = receive(next, line);
    next = step.state;
    events.push(step.event);
  }
  return { state: next, events };
};

const kinds = (events: readonly SequencerEvent[]) => events.map((event) => event.kind);

describe("submitFen", () => {
  it("sends stop, position fen and go depth 15 for a new position", () => {
    const { commands } = submitFen(createSequencer(), START);
    expect(commands).toEqual(["stop", `position fen ${START}`, "go depth 15"]);
    expect(SEARCH_DEPTH).toBe(15);
  });

  it("repeats the same three commands on every new FEN, even while searching", () => {
    let state = createSequencer();
    for (const fen of [START, AFTER_E4, AFTER_E5]) {
      const step = submitFen(state, fen);
      state = step.state;
      expect(step.commands).toEqual(["stop", `position fen ${fen}`, "go depth 15"]);
    }
  });

  it("allows another depth", () => {
    expect(submitFen(createSequencer(), START, 8).commands[2]).toBe("go depth 8");
  });

  it("does not mutate the previous state", () => {
    const before = createSequencer();
    submitFen(before, START);
    expect(before).toEqual(createSequencer());
  });

  it("provides the handshake commands", () => {
    expect(INIT_COMMANDS).toEqual(["uci", "isready"]);
  });

  it("reads the side to move from the FEN", () => {
    expect(fenTurn(START)).toBe(0);
    expect(fenTurn(AFTER_E4)).toBe(1);
  });
});

describe("receive for a single search", () => {
  it("passes current info with a White-normalised score (White to move)", () => {
    const { state } = submitFen(createSequencer(), START);
    const { event } = receive(state, info(10, 34));
    expect(event).toMatchObject({
      kind: "info",
      fen: START,
      white: { kind: "cp", value: 34 },
    });
  });

  it("flips the score when Black is to move", () => {
    const { state } = submitFen(createSequencer(), AFTER_E4);
    const { event } = receive(state, info(10, 34));
    expect(event).toMatchObject({ kind: "info", white: { kind: "cp", value: -34 } });
    const mated = receive(state, "info depth 6 score mate 2 pv d8h4").event;
    expect(mated).toMatchObject({ kind: "info", white: { kind: "mate", value: -2 } });
  });

  it("reports bestmove and finishes the search", () => {
    const { state } = submitFen(createSequencer(), START);
    expect(isSearching(state)).toBe(true);
    const step = receive(state, "bestmove e2e4 ponder e7e5");
    expect(step.event).toMatchObject({ kind: "bestmove", move: "e2e4", fen: START });
    expect(isSearching(step.state)).toBe(false);
  });

  it("ignores lines that are not scores", () => {
    const { state } = submitFen(createSequencer(), START);
    const { events } = feed(state, [
      "uciok",
      "readyok",
      "info string hello",
      "info depth 3 currmove e2e4 currmovenumber 1",
    ]);
    expect(kinds(events)).toEqual(["ignored", "ignored", "ignored", "ignored"]);
  });

  it("ignores output and a stray bestmove when nothing is running", () => {
    const state = createSequencer();
    expect(receive(state, info(5, 1)).event.kind).toBe("ignored");
    expect(receive(state, "bestmove e2e4").event.kind).toBe("ignored");
  });
});

describe("stale output", () => {
  it("drops everything from an earlier search after a new FEN", () => {
    let state = submitFen(createSequencer(), START).state;
    state = feed(state, [info(1, 20), info(2, 25)]).state;
    state = submitFen(state, AFTER_E4).state;
    const { events, state: end } = feed(state, [
      info(3, 30),
      info(4, 31),
      "bestmove e2e4",
      info(1, -20),
      info(2, -25),
      "bestmove e7e5",
    ]);
    expect(kinds(events)).toEqual(["stale", "stale", "stale", "info", "info", "bestmove"]);
    expect(events[3]).toMatchObject({ fen: AFTER_E4, white: { kind: "cp", value: 20 } });
    expect(events[5]).toMatchObject({ fen: AFTER_E4, move: "e7e5" });
    expect(isSearching(end)).toBe(false);
  });

  it("handles rapid successive FENs with interleaved output", () => {
    let state = createSequencer();
    state = submitFen(state, START).state;
    const first = receive(state, info(1, 10));
    expect(first.event.kind).toBe("info");
    state = submitFen(first.state, AFTER_E4).state;
    state = submitFen(state, AFTER_E5).state;
    const { events, state: end } = feed(state, [
      info(2, 11),
      "bestmove e2e4",
      info(1, -9),
      info(2, -8),
      "bestmove e7e5",
      info(1, 12),
      info(8, 14),
      "bestmove g1f3",
    ]);
    expect(kinds(events)).toEqual([
      "stale",
      "stale",
      "stale",
      "stale",
      "stale",
      "info",
      "info",
      "bestmove",
    ]);
    expect(events[6]).toMatchObject({ fen: AFTER_E5, white: { kind: "cp", value: 14 } });
    expect(events[7]).toMatchObject({ fen: AFTER_E5, move: "g1f3" });
    expect(isSearching(end)).toBe(false);
  });

  it("only returns to fresh output once every stopped search has answered", () => {
    let state = submitFen(createSequencer(), START).state;
    state = submitFen(state, AFTER_E4).state;
    const afterStale = receive(state, "bestmove e2e4");
    expect(afterStale.event.kind).toBe("stale");
    expect(isSearching(afterStale.state)).toBe(true);
    expect(receive(afterStale.state, info(1, 5)).event.kind).toBe("info");
  });

  it("treats a new FEN sent after the previous search finished as the only search", () => {
    let state = submitFen(createSequencer(), START).state;
    state = receive(state, "bestmove e2e4").state;
    state = submitFen(state, AFTER_E4).state;
    expect(kinds(feed(state, [info(1, 3), "bestmove e7e5"]).events)).toEqual(["info", "bestmove"]);
  });

  it("assigns increasing search ids", () => {
    let state = submitFen(createSequencer(), START).state;
    const first = receive(state, info(1, 1)).event;
    state = submitFen(receive(state, "bestmove e2e4").state, AFTER_E4).state;
    const second = receive(state, info(1, 1)).event;
    expect(first).toMatchObject({ searchId: 1 });
    expect(second).toMatchObject({ searchId: 2 });
  });
});

describe("cancelSearch", () => {
  it("sends stop and drops the cancelled search's output", () => {
    let state = submitFen(createSequencer(), START).state;
    const cancelled = cancelSearch(state);
    expect(cancelled.commands).toEqual(["stop"]);
    state = cancelled.state;
    const { events, state: end } = feed(state, [info(3, 5), "bestmove e2e4"]);
    expect(kinds(events)).toEqual(["stale", "stale"]);
    expect(isSearching(end)).toBe(false);
  });

  it("lets the next search through afterwards", () => {
    let state = cancelSearch(submitFen(createSequencer(), START).state).state;
    state = submitFen(state, AFTER_E4).state;
    expect(kinds(feed(state, ["bestmove e2e4", info(1, 2)]).events)).toEqual(["stale", "info"]);
  });
});

describe("against a fake in-order engine", () => {
  it("only ever surfaces output for the latest position", () => {
    const outbox: string[] = [];
    let running: string | null = null;
    const engine = (command: string) => {
      if (command === "stop" && running !== null) {
        outbox.push(`info depth 4 score cp 1 pv a2a3`, `bestmove from-${running}`);
        running = null;
      } else if (command.startsWith("position fen ")) {
        running = command.slice("position fen ".length);
      } else if (command.startsWith("go ") && running !== null) {
        outbox.push(`info depth 1 score cp 50 pv ${running.slice(0, 4)}`);
      }
    };
    let state = createSequencer();
    const shown: string[] = [];
    for (const fen of [START, AFTER_E4, AFTER_E5]) {
      const step = submitFen(state, fen);
      state = step.state;
      for (const command of step.commands) engine(command);
    }
    for (const line of outbox) {
      const step = receive(state, line);
      state = step.state;
      if (step.event.kind === "info") shown.push(step.event.fen);
    }
    expect(shown).toEqual([AFTER_E5]);
  });
});
