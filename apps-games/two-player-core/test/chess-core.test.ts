import { createPosition, parseFen, START_FEN, toFen } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";

describe("chess-core import (game 74 reuses its rules)", () => {
  it("resolves from this workspace and gives the initial position", () => {
    const parsed = parseFen(START_FEN);
    expect(parsed.ok).toBe(true);
    expect(toFen(createPosition())).toBe(START_FEN);
  });
});
