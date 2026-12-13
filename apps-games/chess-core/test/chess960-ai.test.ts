import { describe, expect, it } from "vitest";
import { chooseMove, getPersona } from "../src/ai/personas";
import { chess960Fen } from "../src/chess960";
import { legalMoves } from "../src/movegen";
import { makeMove } from "../src/position";
import { sameMove } from "../src/types";
import { mustParse } from "./helpers/positions";

describe("AI from Chess960 starts", () => {
  it.each([0, 100, 356, 959])("plays legal moves for start %i", (index) => {
    const position = mustParse(chess960Fen(index));
    for (let ply = 0; ply < 6; ply++) {
      const persona = getPersona(ply % 2 === 0 ? "ravi" : "odette");
      const move = chooseMove(position, persona, index + ply);
      if (legalMoves(position).length === 0) {
        expect(move).toBeNull();
        return;
      }
      expect(move).not.toBeNull();
      if (!move) return;
      expect(legalMoves(position).some((legal) => sameMove(legal, move))).toBe(true);
      makeMove(position, move);
    }
  });
});
