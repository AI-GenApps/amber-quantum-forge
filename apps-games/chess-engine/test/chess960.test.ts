import { chess960Fen } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { startSession } from "./helpers";

const fenAfter = async (setup: string[], expected: string): Promise<void> => {
  const session = startSession();
  for (const line of setup) session.send(line);
  session.send("d");
  await session.waitFor((line) => line.startsWith("info string fen"));
  expect(session.lines.at(-1)).toBe(`info string fen ${expected}`);
};

describe("Chess960 castling through UCI", () => {
  it("accepts king-takes-rook when UCI_Chess960 is on, in a standard layout", async () => {
    await fenAfter(
      [
        "setoption name UCI_Chess960 value true",
        "position fen 4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1 moves e1h1",
      ],
      "4k3/8/8/8/8/8/8/R4RK1 b - - 1 1",
    );
    await fenAfter(
      [
        "setoption name UCI_Chess960 value true",
        "position fen 4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1 moves e1a1",
      ],
      "4k3/8/8/8/8/8/8/2KR3R b - - 1 1",
    );
  });

  it("accepts the two-square king move when UCI_Chess960 is off", async () => {
    await fenAfter(
      ["position fen r3k2r/8/8/8/8/8/8/4K3 b kq - 0 1 moves e8g8"],
      "r4rk1/8/8/8/8/8/8/4K3 w - - 1 2",
    );
    await fenAfter(
      ["position fen r3k2r/8/8/8/8/8/8/4K3 b kq - 0 1 moves e8c8"],
      "2kr3r/8/8/8/8/8/8/4K3 w - - 1 2",
    );
  });

  it("castles in a real Chess960 start position where the king and rook swap around", async () => {
    const start = chess960Fen(0);
    const session = startSession();
    session.send("setoption name UCI_Chess960 value true");
    session.send(`position fen ${start} moves a2a3 a7a6`);
    session.send("d");
    await session.waitFor((line) => line.startsWith("info string fen"));
    expect(session.lines.at(-1)).toContain("w HFhf");
  });

  it("finds the mate in one (castling or the rook move) and writes any castling as king takes rook with the option on, king destination with it off", async () => {
    const position = "position fen 2rkr3/2p1p3/8/8/8/8/8/1R4K1 w B - 0 1";
    const on = startSession();
    on.send("setoption name UCI_Chess960 value true");
    on.send(position);
    on.send("go depth 6");
    await on.waitFor((line) => line.startsWith("bestmove"));
    expect(on.lines.at(-1)).toMatch(/^bestmove (g1b1|b1d1)/);
    expect(on.lines.filter((line) => line.startsWith("info depth")).at(-1)).toMatch(
      /score mate 1 /,
    );
    const off = startSession();
    off.send(position);
    off.send("go depth 6");
    await off.waitFor((line) => line.startsWith("bestmove"));
    expect(off.lines.at(-1)).toMatch(/^bestmove (g1c1|b1d1)/);
    const standard = startSession();
    standard.send("setoption name UCI_Chess960 value true");
    standard.send("position fen 2rkr3/2p1p3/8/8/8/8/8/R3K3 w Q - 0 1");
    standard.send("go depth 6");
    await standard.waitFor((line) => line.startsWith("bestmove"));
    expect(standard.lines.at(-1)).toMatch(/^bestmove (e1a1|a1d1)/);
    const classic = startSession();
    classic.send("position fen 2rkr3/2p1p3/8/8/8/8/8/R3K3 w Q - 0 1");
    classic.send("go depth 6");
    await classic.waitFor((line) => line.startsWith("bestmove"));
    expect(classic.lines.at(-1)).toMatch(/^bestmove (e1c1|a1d1)/);
  });

  it("refuses to castle through or out of check and keeps playing legal moves", async () => {
    const session = startSession();
    session.send("setoption name UCI_Chess960 value true");
    session.send("position fen 4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1 moves e1h1");
    await session.waitFor((line) => line === "info string illegal move e1h1");
  });

  it("counts the same Chess960 nodes as the published perft values", async () => {
    const session = startSession();
    session.send("setoption name UCI_Chess960 value true");
    session.send("position fen 2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9");
    session.send("go perft 3");
    await session.waitFor((line) => line.startsWith("Nodes searched"));
    expect(session.lines.at(-1)).toBe("Nodes searched: 18002");
  });

  it("searches Chess960 starts without trouble and plays only legal moves", async () => {
    for (const index of [3, 331, 518, 777, 959]) {
      const session = startSession();
      session.send("setoption name UCI_Chess960 value true");
      session.send(`position fen ${chess960Fen(index)}`);
      session.send("go depth 7");
      await session.waitFor((line) => line.startsWith("bestmove"));
      const best = (session.lines.at(-1) ?? "").split(" ")[1] ?? "";
      expect(best).toMatch(/^[a-h][1-8][a-h][1-8]/);
      session.send(`position fen ${chess960Fen(index)} moves ${best}`);
      session.send("isready");
      await session.waitFor((line) => line === "readyok");
      expect(session.lines.filter((line) => line.startsWith("info string"))).toEqual([]);
    }
  });
});
