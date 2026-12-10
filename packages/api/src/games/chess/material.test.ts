import { type Color, parseFen } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { cannotMate } from "./material";

const position = (fen: string) => {
  const parsed = parseFen(fen);
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.position;
};
const WHITE: Color = 0;
const BLACK: Color = 1;

describe("flagging against insufficient mating material", () => {
  it("a bare king cannot mate", () => {
    expect(cannotMate(position("8/8/8/4k3/8/8/Q7/K7 w - - 0 1"), BLACK)).toBe(true);
  });

  it("any pawn, rook or queen can mate", () => {
    expect(cannotMate(position("8/8/8/4k3/8/8/P7/K7 w - - 0 1"), WHITE)).toBe(false);
    expect(cannotMate(position("8/8/8/4k3/8/8/R7/K7 w - - 0 1"), WHITE)).toBe(false);
  });

  it("a lone knight or bishop cannot mate a bare king", () => {
    expect(cannotMate(position("8/8/8/4k3/8/8/8/K6N w - - 0 1"), WHITE)).toBe(true);
    expect(cannotMate(position("8/8/8/4k3/8/8/8/K6B w - - 0 1"), WHITE)).toBe(true);
  });

  it("a lone knight can still help-mate when the flagger has material", () => {
    expect(cannotMate(position("8/8/8/4k3/8/8/p7/K6N w - - 0 1"), WHITE)).toBe(false);
  });

  it("two knights can mate by cooperation; same-colour bishops cannot, opposite ones can", () => {
    expect(cannotMate(position("8/8/8/4k3/8/8/8/K5NN w - - 0 1"), WHITE)).toBe(false);
    expect(cannotMate(position("8/8/8/4k3/8/8/8/KB4B1 w - - 0 1"), WHITE)).toBe(false);
    expect(cannotMate(position("8/8/8/4k1B1/8/8/8/K1B5 w - - 0 1"), WHITE)).toBe(true);
  });

  it("bishop against bishop: same colour complex cannot mate, opposite can", () => {
    // White Bc1 (dark... c1 is dark), black Bf8 (dark) - same colour complex.
    expect(cannotMate(position("5b2/8/8/4k3/8/8/8/K1B5 w - - 0 1"), WHITE)).toBe(true);
    // Black bishop on f1... light square f1 -> opposite.
    expect(cannotMate(position("8/8/8/4k3/8/8/8/K1B2b2 w - - 0 1"), WHITE)).toBe(false);
  });
});
