import { describe, expect, test } from "bun:test";
import { START_FEN } from "../../../apps-games/chess-core/src/index";
import { UsageError } from "../ludo-admin/args";
import { parseTimeControl } from "./commands";
import { chooseUci, parsePersona, parseStrategy } from "./strategy";

const LEGAL_FIRST_MOVES = new Set([
  "a2a3",
  "a2a4",
  "b2b3",
  "b2b4",
  "c2c3",
  "c2c4",
  "d2d3",
  "d2d4",
  "e2e3",
  "e2e4",
  "f2f3",
  "f2f4",
  "g2g3",
  "g2g4",
  "h2h3",
  "h2h4",
  "b1a3",
  "b1c3",
  "g1f3",
  "g1h3",
]);

describe("strategy", () => {
  test("random picks a legal move, driven by the injected rng", () => {
    const options = { strategy: "random", persona: "odette", rng: () => 0 } as const;
    expect(LEGAL_FIRST_MOVES.has(chooseUci(START_FEN, options) ?? "")).toBe(true);
    for (const roll of [0.1, 0.5, 0.99999]) {
      expect(
        LEGAL_FIRST_MOVES.has(chooseUci(START_FEN, { ...options, rng: () => roll }) ?? ""),
      ).toBe(true);
    }
  });

  test("ai plays a legal move and finds mate in one", () => {
    const options = { strategy: "ai", persona: "pip", rng: () => 0.3 } as const;
    expect(LEGAL_FIRST_MOVES.has(chooseUci(START_FEN, options) ?? "")).toBe(true);
    // White to move: Qh5 is not mate, but Ra8# is (back-rank).
    expect(
      chooseUci("6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1", { ...options, persona: "cordelia" }),
    ).toBe("a1a8");
  });

  test("no legal move yields null", () => {
    const options = { strategy: "random", persona: "pip", rng: () => 0 } as const;
    expect(chooseUci("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", options)).toBeNull();
  });

  test("flag parsing rejects unknown names", () => {
    expect(parseStrategy(undefined)).toBe("random");
    expect(parseStrategy("ai")).toBe("ai");
    expect(() => parseStrategy("minimax")).toThrow(UsageError);
    expect(parsePersona(undefined)).toBe("odette");
    expect(() => parsePersona("magnus")).toThrow(UsageError);
  });
});

describe("--time", () => {
  test("parses minutes+increment", () => {
    expect(parseTimeControl(undefined)).toEqual({ baseSeconds: 600, incrementSeconds: 0 });
    expect(parseTimeControl("3+2")).toEqual({ baseSeconds: 180, incrementSeconds: 2 });
    expect(parseTimeControl("0.5+0")).toEqual({ baseSeconds: 30, incrementSeconds: 0 });
    expect(parseTimeControl("untimed")).toEqual({ baseSeconds: 0, incrementSeconds: 0 });
  });

  test("rejects malformed and out-of-range controls", () => {
    for (const bad of ["abc", "10+", "0.1+0", "10+61", "200+0"]) {
      expect(() => parseTimeControl(bad)).toThrow(UsageError);
    }
  });
});
