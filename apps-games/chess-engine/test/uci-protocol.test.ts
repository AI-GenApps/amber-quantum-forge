import { describe, expect, it } from "vitest";
import { Board, legalMoves, moveToUci } from "../src/index";
import { parseInfo, startSession } from "./helpers";

const AFTER_BESTMOVE = (line: string): boolean => line.startsWith("bestmove");

describe("UCI handshake", () => {
  it("answers uci with the id lines, both options and uciok", async () => {
    const session = startSession();
    session.send("uci");
    await session.waitFor((line) => line === "uciok");
    expect(session.lines).toContain("id name Shatranj Engine");
    expect(session.lines).toContain("id author W3 Dev");
    expect(
      session.lines.some((line) =>
        /^option name Hash type spin default \d+ min 1 max \d+$/.test(line),
      ),
    ).toBe(true);
    expect(session.lines).toContain("option name UCI_Chess960 type check default false");
    expect(session.lines.indexOf("uciok")).toBe(session.lines.length - 1);
  });

  it("answers isready with readyok, also while a search is running", async () => {
    const session = startSession();
    session.send("isready");
    await session.waitFor((line) => line === "readyok");
    session.send("go infinite");
    await session.waitFor((line) => line.startsWith("info depth"));
    session.send("isready");
    await session.waitFor(
      (line) => line === "readyok" && session.lines.filter((l) => l === "readyok").length === 2,
    );
    session.send("stop");
    await session.waitFor(AFTER_BESTMOVE);
  });

  it("accepts ucinewgame, setoption Hash and setoption UCI_Chess960 without errors", async () => {
    const session = startSession();
    for (const line of [
      "ucinewgame",
      "setoption name Hash value 4",
      "setoption name UCI_Chess960 value true",
      "setoption name Hash value 1",
      "setoption name Unknown value 3",
    ]) {
      session.send(line);
    }
    session.send("isready");
    await session.waitFor((line) => line === "readyok");
    expect(session.lines.filter((line) => line.includes("error"))).toEqual([]);
  });
});

describe("position and go", () => {
  it("applies startpos plus moves and fen plus moves", async () => {
    const session = startSession();
    session.send("position startpos moves e2e4 e7e5 g1f3");
    session.send("d");
    await session.waitFor((line) => line.startsWith("info string fen"));
    expect(session.lines.at(-1)).toBe(
      "info string fen rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    );
    session.send("position fen 4k3/8/8/8/8/8/4P3/4K3 w - - 0 1 moves e2e4");
    session.send("d");
    await session.waitFor((line) => line === "info string fen 4k3/8/8/8/4P3/8/8/4K3 b - e3 0 1");
  });

  it("reports an illegal move or a bad FEN as an info string instead of crashing", async () => {
    const session = startSession();
    session.send("position startpos moves e2e5");
    await session.waitFor((line) => line === "info string illegal move e2e5");
    session.send("position fen not-a-fen");
    await session.waitFor((line) => line.startsWith("info string invalid fen"));
    session.send("go depth 2");
    await session.waitFor(AFTER_BESTMOVE);
  });

  it("prints one info line per completed depth, then bestmove, with the documented field order", async () => {
    const session = startSession();
    session.send("position startpos");
    session.send("go depth 8");
    await session.waitFor(AFTER_BESTMOVE);
    const infos = session.lines.filter((line) => line.startsWith("info depth"));
    const exact = infos.map(parseInfo).filter((info) => info !== null && info.bound === "");
    expect(exact.map((info) => info?.depth)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const line of infos) {
      expect(line).toMatch(
        /^info depth \d+ seldepth \d+ score (cp -?\d+|mate -?\d+)( lowerbound| upperbound)? nodes \d+ nps \d+ time \d+ pv [a-h][1-8][a-h][1-8]/,
      );
    }
    expect(session.lines.at(-1)).toMatch(
      /^bestmove [a-h][1-8][a-h][1-8][qrbn]?( ponder [a-h][1-8][a-h][1-8][qrbn]?)?$/,
    );
    const last = exact.at(-1);
    expect(session.lines.at(-1)?.split(" ")[1]).toBe(last?.pv[0]);
  });

  it("scores from the side to move: the same material edge is positive for White and for Black", async () => {
    const white = startSession();
    white.send("position fen rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    white.send("go depth 6");
    await white.waitFor(AFTER_BESTMOVE);
    const black = startSession();
    black.send("position fen rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR b KQkq - 0 1");
    black.send("go depth 6");
    await black.waitFor(AFTER_BESTMOVE);
    const whiteScore = parseInfo(
      white.lines.filter((l) => l.startsWith("info depth")).at(-1) ?? "",
    );
    const blackScore = parseInfo(
      black.lines.filter((l) => l.startsWith("info depth")).at(-1) ?? "",
    );
    expect(whiteScore?.kind).toBe("cp");
    expect(whiteScore?.value).toBeGreaterThan(500);
    expect(blackScore?.value).toBeGreaterThan(500);
    const losing = startSession();
    losing.send("position fen rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1");
    losing.send("go depth 6");
    await losing.waitFor(AFTER_BESTMOVE);
    expect(
      parseInfo(losing.lines.filter((l) => l.startsWith("info depth")).at(-1) ?? "")?.value,
    ).toBeLessThan(-500);
  });

  it("reports mate distances in moves, positive when the side to move mates and negative when it is mated", async () => {
    const attacker = startSession();
    attacker.send("position fen 7k/8/8/8/8/8/R7/1R4K1 w - - 0 1");
    attacker.send("go depth 10");
    await attacker.waitFor(AFTER_BESTMOVE);
    expect(attacker.lines.filter((l) => l.startsWith("info depth")).at(-1)).toMatch(
      /score mate 2 /,
    );
    const defender = startSession();
    defender.send("position fen 7k/R7/8/8/8/8/8/1R4K1 b - - 1 1");
    defender.send("go depth 10");
    await defender.waitFor(AFTER_BESTMOVE);
    expect(defender.lines.filter((l) => l.startsWith("info depth")).at(-1)).toMatch(
      /score mate -1 /,
    );
  });

  it("sometimes reports lowerbound or upperbound lines, always followed by an exact line at the same depth", async () => {
    const session = startSession(16);
    session.send("position fen 8/P7/2P3r1/1rk5/K7/8/8/8 b - - 0 1");
    session.send("go depth 9");
    await session.waitFor(AFTER_BESTMOVE);
    const infos = session.lines
      .filter((line) => line.startsWith("info depth"))
      .map((line) => parseInfo(line));
    const bounded = infos.filter((info) => info?.bound !== "");
    expect(bounded.length).toBeGreaterThan(0);
    for (const info of bounded) {
      const index = infos.indexOf(info);
      const next = infos
        .slice(index + 1)
        .find((candidate) => candidate?.depth === info?.depth && candidate?.bound === "");
      expect(next).toBeDefined();
    }
  });

  it("go movetime stops on time and go nodes stops on the node budget", async () => {
    const timed = startSession();
    timed.send("position startpos");
    const started = Date.now();
    timed.send("go movetime 300");
    await timed.waitFor(AFTER_BESTMOVE);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThan(200);
    expect(elapsed).toBeLessThan(900);
    const counted = startSession();
    counted.send("position startpos");
    counted.send("go nodes 20000");
    await counted.waitFor(AFTER_BESTMOVE);
    const nodes = counted.lines
      .filter((l) => l.startsWith("info depth"))
      .map((l) => parseInfo(l)?.nodes ?? 0);
    expect(Math.max(...nodes)).toBeLessThanOrEqual(20000 + 4096);
    expect(counted.lines.some((l) => l.startsWith("bestmove"))).toBe(true);
  });

  it("manages its own time from wtime, btime and the increments", async () => {
    const session = startSession();
    session.send("position startpos");
    const started = Date.now();
    session.send("go wtime 3000 btime 3000 winc 0 binc 0 movestogo 30");
    await session.waitFor(AFTER_BESTMOVE);
    expect(Date.now() - started).toBeLessThan(1500);
  });

  it("answers a position without legal moves with bestmove 0000", async () => {
    const mated = startSession();
    mated.send("position fen k7/1Q6/2K5/8/8/8/8/8 b - - 0 1");
    mated.send("go depth 5");
    await mated.waitFor(AFTER_BESTMOVE);
    expect(mated.lines).toContain("info depth 0 score mate 0");
    expect(mated.lines.at(-1)).toBe("bestmove 0000");
    const stalemate = startSession();
    stalemate.send("position fen k7/2Q5/2K5/8/8/8/8/8 b - - 0 1");
    stalemate.send("go depth 5");
    await stalemate.waitFor(AFTER_BESTMOVE);
    expect(stalemate.lines).toContain("info depth 0 score cp 0");
    expect(stalemate.lines.at(-1)).toBe("bestmove 0000");
  });

  it("go perft counts nodes with the engine's own move generator", async () => {
    const session = startSession();
    session.send("position startpos");
    session.send("go perft 4");
    await session.waitFor((line) => line.startsWith("Nodes searched"));
    expect(session.lines.at(-1)).toBe("Nodes searched: 197281");
  });

  it("only ever plays legal moves", async () => {
    const session = startSession();
    const board = new Board();
    const played: string[] = [];
    board.setFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    for (let ply = 0; ply < 24; ply++) {
      session.lines.length = 0;
      session.send(`position startpos${played.length ? ` moves ${played.join(" ")}` : ""}`);
      session.send("go depth 4");
      await session.waitFor(AFTER_BESTMOVE);
      const best = (session.lines.at(-1) ?? "").split(" ")[1] ?? "";
      const legal = legalMoves(board).map((move) => moveToUci(move, false));
      expect(legal).toContain(best);
      played.push(best);
      const move = legalMoves(board).find((candidate) => moveToUci(candidate, false) === best);
      if (move === undefined) throw new Error("illegal");
      board.make(move);
    }
  });
});
