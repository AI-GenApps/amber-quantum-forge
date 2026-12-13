import { describe, expect, it } from "vitest";
import { castleSquares } from "../src/castling";
import { chess960Fen } from "../src/chess960";
import { parseFen, START_FEN, toFen } from "../src/fen";
import { createGame } from "../src/game";
import { legalMoves } from "../src/movegen";
import { exportPgn, importPgn } from "../src/pgn";
import { makeMove, unmakeMove } from "../src/position";
import { mulberry32 } from "../src/rng";
import { toSan } from "../src/san";
import { MoveFlag, squareName } from "../src/types";
import { computeHash } from "../src/zobrist";
import { mustParse, pick } from "./helpers/positions";

const castles = (fen: string): string[] =>
  legalMoves(mustParse(fen))
    .filter((move) => move.flags & MoveFlag.Castle)
    .map((move) => `${squareName(move.from)}${squareName(move.to)}`)
    .sort();

describe("Chess960 castling rules", () => {
  it("encodes castling as king takes own rook, including when the king stays put", () => {
    // King c1, rooks a1 and h1: O-O-O leaves the king on c1 and moves the rook to d1.
    const position = mustParse("4k3/8/8/8/8/8/8/R1K4R w HA - 0 1");
    expect(position.chess960).toBe(true);
    expect(castles("4k3/8/8/8/8/8/8/R1K4R w HA - 0 1")).toEqual(["c1a1", "c1h1"]);
    const queenSide = legalMoves(position).find((move) => move.to === 0 && move.flags & 8);
    expect(queenSide && castleSquares(position, queenSide, 0)).toEqual({
      kingFrom: 2,
      kingTo: 2,
      rookFrom: 0,
      rookTo: 3,
    });
    const kingSide = legalMoves(position).find((move) => move.to === 7 && move.flags & 8);
    if (!queenSide || !kingSide) throw new Error("missing castle");
    expect(toSan(position, queenSide)).toBe("O-O-O");
    expect(toSan(position, kingSide)).toBe("O-O");
    makeMove(position, kingSide);
    expect(toFen(position)).toBe("4k3/8/8/8/8/8/8/R4RK1 b - - 1 1");
  });

  it("puts the king on g1/c1 and the rook on f1/d1 when both must swap squares", () => {
    // King b1 and rook c1 on the same side: O-O sends the king to g1 and the rook to f1.
    const position = mustParse("4k3/8/8/8/8/8/8/RKR5 w CA - 0 1");
    const move = legalMoves(position).find((m) => m.flags & MoveFlag.Castle && m.to === 2);
    if (!move) throw new Error("missing castle");
    makeMove(position, move);
    expect(toFen(position).split(" ")[0]).toBe("4k3/8/8/8/8/8/8/R4RK1");
  });

  it("refuses to castle over an occupied square between king and destination", () => {
    // O-O-O: king b1 to c1, rook a1 to d1. d1 is only on the rook's path, c1 on both.
    expect(castles("4k3/8/8/8/8/8/8/RK6 w A - 0 1")).toEqual(["b1a1"]);
    expect(castles("4k3/8/8/8/8/8/8/RK1B4 w A - 0 1")).toEqual([]);
    expect(castles("4k3/8/8/8/8/8/8/RKB5 w A - 0 1")).toEqual([]);
    expect(castles("4k3/8/8/8/8/8/8/RN1K3R w HA - 0 1")).toEqual(["d1h1"]);
  });

  it("refuses to castle over an occupied square between rook and destination", () => {
    // King g1, rook h1: O-O needs only f1 empty; a knight on f1 blocks it.
    expect(castles("4k3/8/8/8/8/8/8/R3NRKR w HA - 0 1")).toEqual([]);
    expect(castles("4k3/8/8/8/8/8/8/R4RKR w HA - 0 1")).toEqual([]);
    expect(castles("4k3/8/8/8/8/8/8/R5KR w HA - 0 1")).toEqual(["g1a1", "g1h1"]);
  });

  it("refuses to cross an attacked square but allows the other side", () => {
    // A black rook on f8 attacks f1, which the king crosses on its way to g1.
    expect(castles("4kr2/8/8/8/8/8/8/R1K4R w HA - 0 1")).toEqual(["c1a1"]);
  });

  it("refuses to land on an attacked square", () => {
    expect(castles("4k1r1/8/8/8/8/8/8/R1K4R w HA - 0 1")).toEqual(["c1a1"]);
  });

  it("refuses to castle out of check", () => {
    expect(castles("2r1k3/8/8/8/8/8/8/R1K4R w HA - 0 1")).toEqual([]);
  });

  it("allows crossing squares the rook passes over when they are not attacked", () => {
    // Only the king's path is tested for attacks: b1 is attacked here but the king never touches it.
    expect(castles("1r2k3/8/8/8/8/8/8/R3K2R w HA - 0 1")).toEqual(["e1c1", "e1g1"]);
  });

  it("refuses to castle when the castling rook shielded the king along the back rank", () => {
    // Rook b1 shields king c1 from the black rook on a1; once it jumps to d1 the king would be exposed.
    expect(castles("4k3/8/8/8/8/8/8/rRK4R w HB - 0 1")).toEqual(["c1h1"]);
  });

  it("loses rights when the king moves, when that rook moves, and when it is captured", () => {
    const king = mustParse("4k3/8/8/8/8/8/8/R1K4R w HA - 0 1");
    const kingMove = legalMoves(king).find((m) => squareName(m.to) === "c2");
    if (!kingMove) throw new Error("missing king move");
    makeMove(king, kingMove);
    expect(toFen(king).split(" ")[2]).toBe("-");

    const rook = mustParse("4k3/8/8/8/8/8/8/R1K4R w HA - 0 1");
    const rookMove = legalMoves(rook).find(
      (m) => squareName(m.from) === "h1" && squareName(m.to) === "h2",
    );
    if (!rookMove) throw new Error("missing rook move");
    makeMove(rook, rookMove);
    expect(toFen(rook).split(" ")[2]).toBe("A");

    const captured = mustParse("4k2r/8/8/8/8/8/8/R1K4R b HAh - 0 1");
    const capture = legalMoves(captured).find(
      (m) => squareName(m.from) === "h8" && squareName(m.to) === "h1",
    );
    if (!capture) throw new Error("missing capture");
    makeMove(captured, capture);
    expect(toFen(captured).split(" ")[2]).toBe("A");
  });

  it("keeps classical encoding (king two squares) for classical positions", () => {
    const position = mustParse(START_FEN.replace("RNBQKBNR", "R3K2R").replace("rnbqkbnr", "r3k2r"));
    expect(position.chess960).toBe(false);
    expect(castles("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1")).toEqual(["e1c1", "e1g1"]);
  });

  it("keeps make/unmake, hashes and FEN consistent over random Chess960 games", () => {
    for (const index of [0, 5, 100, 356, 518, 700, 959]) {
      const rng = mulberry32(index + 1);
      const position = mustParse(chess960Fen(index));
      for (let ply = 0; ply < 80; ply++) {
        const moves = legalMoves(position);
        if (moves.length === 0) break;
        const move = pick(moves, rng);
        const before = toFen(position);
        const hashBefore = position.hash;
        const undo = makeMove(position, move);
        expect(position.hash).toBe(computeHash(position));
        const reparsed = parseFen(toFen(position));
        expect(reparsed.ok).toBe(true);
        if (reparsed.ok) expect(reparsed.position.hash).toBe(position.hash);
        unmakeMove(position, move, undo);
        expect(toFen(position)).toBe(before);
        expect(position.hash).toBe(hashBefore);
        makeMove(position, move);
      }
    }
  });
});

describe("Chess960 FEN", () => {
  const SHREDDER = "bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9";

  it("round trips Shredder castling fields", () => {
    const parsed = parseFen(SHREDDER);
    expect(parsed.ok && toFen(parsed.position)).toBe(SHREDDER);
    for (const fen of [
      "2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9",
      "qbbnnrkr/2pp2pp/p7/1p2pp2/8/P3PP2/1PPP1KPP/QBBNNR1R w hf - 0 9",
      "4k3/8/8/8/8/8/8/R1K4R w HA - 0 1",
      "4k3/8/8/8/8/8/8/R1K4R w A - 0 1",
    ]) {
      const result = parseFen(fen);
      expect(result.ok && toFen(result.position)).toBe(fen);
    }
  });

  it("reads X-FEN KQkq as the outermost rooks and normalises to Shredder letters", () => {
    const xfen = parseFen(SHREDDER.replace("HFhf", "KQkq"));
    const shredder = parseFen(SHREDDER);
    expect(xfen.ok && shredder.ok).toBe(true);
    if (xfen.ok && shredder.ok) {
      expect(toFen(xfen.position)).toBe(SHREDDER);
      expect(xfen.position.hash).toBe(shredder.position.hash);
      expect(Array.from(xfen.position.rooks)).toEqual(Array.from(shredder.position.rooks));
    }
  });

  it("still accepts classical KQkq and prints it back", () => {
    const start = parseFen(START_FEN);
    expect(start.ok && start.position.chess960).toBe(false);
    expect(start.ok && toFen(start.position)).toBe(START_FEN);
    const lettered = parseFen(START_FEN.replace("KQkq", "HAha"));
    expect(lettered.ok && lettered.position.chess960).toBe(false);
    expect(lettered.ok && toFen(lettered.position)).toBe(START_FEN);
  });

  it("rejects castling letters that do not match a rook", () => {
    for (const rights of ["G", "HH", "HK", "Aa", "E"]) {
      const result = parseFen(SHREDDER.replace("HFhf", rights));
      expect(result.ok).toBe(false);
    }
  });

  it("rejects a right whose rook stands on the wrong side or king is off the back rank", () => {
    expect(parseFen("4k3/8/8/8/8/8/4K3/R6R w HA - 0 1").ok).toBe(false);
    expect(parseFen("4k3/8/8/8/8/8/8/R3K1R1 w H - 0 1").ok).toBe(false);
  });
});

describe("Chess960 PGN", () => {
  it("writes Variant, SetUp and FEN and imports the game again", () => {
    const fen = "bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9";
    const game = createGame(fen);
    const rng = mulberry32(7);
    let castled = false;
    for (let ply = 0; ply < 60 && game.status().kind !== "checkmate"; ply++) {
      const moves = game.legalMoves();
      const castle = moves.find((m) => m.flags & MoveFlag.Castle);
      const move = castle ?? pick(moves, rng);
      if (castle) castled = true;
      if (!game.play(move).ok) break;
    }
    expect(castled).toBe(true);
    const pgn = exportPgn(game);
    expect(pgn).toContain('[Variant "Chess960"]');
    expect(pgn).toContain('[SetUp "1"]');
    expect(pgn).toContain(`[FEN "${game.initialFen}"]`);
    expect(pgn).toMatch(/O-O/);
    const imported = importPgn(pgn);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.tags.Variant).toBe("Chess960");
      expect(imported.game.fen()).toBe(game.fen());
      expect(imported.game.history().map((h) => h.san)).toEqual(game.history().map((h) => h.san));
    }
  });

  it("marks a classical 518 start as Chess960 on request and leaves standard games untagged", () => {
    const standard = createGame();
    expect(exportPgn(standard)).not.toContain("Variant");
    const marked = exportPgn(standard, { chess960: true });
    expect(marked).toContain('[Variant "Chess960"]');
    expect(marked).toContain(`[FEN "${START_FEN}"]`);
    expect(importPgn(marked).ok).toBe(true);
  });

  it("refuses variants it cannot play", () => {
    const result = importPgn('[Variant "Crazyhouse"]\n\n1. e4 e5 *');
    expect(result.ok).toBe(false);
    expect(result.ok || result.error.code).toBe("unsupported-variant");
    expect(importPgn('[Variant "Standard"]\n\n1. e4 e5 *').ok).toBe(true);
  });
});
