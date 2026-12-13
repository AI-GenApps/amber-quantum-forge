import { WHITE } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { cleanNames, customNames, nameOfColor } from "../../src/game/names";
import { withPlayerNames } from "../../src/state/pgn-names";

describe("player name helpers", () => {
  it("trims, clamps to sixteen characters and falls back to the defaults", () => {
    expect(cleanNames(["  Asha ", "   "])).toEqual(["Asha", "Player 2"]);
    expect(cleanNames(["A".repeat(30), "B"])[0]).toHaveLength(16);
  });

  it("treats the defaults as no custom names", () => {
    expect(customNames(["Player 1", "Player 2"])).toBeNull();
    expect(customNames(null)).toBeNull();
    expect(customNames(["Asha", "Player 2"])).toEqual(["Asha", "Player 2"]);
    expect(nameOfColor(["Asha", "Ben"], WHITE)).toBe("Asha");
  });

  it("writes the names into the PGN tags and escapes quotes", () => {
    const pgn = '[Event "x"]\n[White "Player 1"]\n[Black "Player 2"]\n[Result "*"]\n\n1. e4 *\n';
    const out = withPlayerNames(pgn, ['A "B"', "Ben"]);
    expect(out).toContain('[White "A \\"B\\""]');
    expect(out).toContain('[Black "Ben"]');
    expect(out).toContain("1. e4 *");
    expect(withPlayerNames(pgn, null)).toBe(pgn);
  });
});
