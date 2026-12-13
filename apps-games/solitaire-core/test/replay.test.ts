import { describe, expect, it } from "vitest";
import { decodeMoves, encodeMove, encodeMoves } from "../src/codec";
import { newGame } from "../src/deal";
import { applyMove, isWon } from "../src/game";
import { move } from "../src/moves";
import { replay, replayFor } from "../src/replay";
import { mulberry32 } from "../src/rng";
import { startSession } from "../src/session";
import { solveDeal } from "../src/solver";
import { defaultOptions, MOVE_KINDS, type Move, spiderOptions } from "../src/types";
import { randomPlay } from "./helpers/random-play";

const FC = defaultOptions("freecell");

describe("move codec", () => {
  it("round-trips every kind with extreme fields", () => {
    const moves: Move[] = MOVE_KINDS.flatMap((kind) => [
      { kind, from: 0, to: 0, count: 0 },
      { kind, from: 9, to: 9, count: 13 },
      { kind, from: 15, to: 15, count: 15 },
    ]);
    const text = encodeMoves(moves);
    expect(text).toHaveLength(moves.length * 3);
    const back = decodeMoves(text);
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.moves).toEqual(moves);
  });

  it("uses three url-safe characters per move", () => {
    expect(encodeMove(move("tt", 3, 5, 2))).toMatch(/^[A-Za-z0-9_-]{3}$/);
  });

  it("rejects bad lengths, characters and kinds", () => {
    expect(decodeMoves("AB").ok).toBe(false);
    expect(decodeMoves("A!B").ok).toBe(false);
    expect(decodeMoves("___").ok).toBe(false);
    expect(decodeMoves("").ok).toBe(true);
  });
});

describe("replay", () => {
  it("replays an empty log to the start of the deal", () => {
    const result = replay({ options: FC, seed: 4 }, []);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state).toEqual(newGame({ options: FC, seed: 4 }));
      expect(result.won).toBe(false);
      expect(result.moves).toBe(0);
    }
  });

  it("round-trips solver solutions for each variant, as moves and as text", () => {
    const options = [defaultOptions("klondike"), spiderOptions(1), FC];
    for (const opts of options) {
      let proved = 0;
      for (let seed = 1; seed <= 12 && proved < 2; seed++) {
        const deal = { options: opts, seed };
        const solved = solveDeal(deal, { budget: 60000 });
        if (solved.status !== "winnable") continue;
        proved++;
        const asMoves = replay(deal, solved.moves);
        const asText = replay(deal, encodeMoves(solved.moves));
        expect(asMoves.ok && asMoves.won).toBe(true);
        expect(asText).toEqual(asMoves);
      }
      expect(proved).toBe(2);
    }
  });

  it("gives the same score and move count as the live game", () => {
    for (const options of [defaultOptions("klondike"), spiderOptions(2), FC]) {
      const rng = mulberry32(5);
      const live = randomPlay(startSession({ options, seed: 21 }), 150, rng);
      const again = replay({ options, seed: 21 }, live.log);
      expect(again.ok).toBe(true);
      if (again.ok) {
        expect(again.score).toBe(live.state.score);
        expect(again.moves).toBe(live.state.moves);
        expect(again.state).toEqual(live.state);
      }
    }
  });

  it("returns a typed error with the index of the first illegal move", () => {
    const bad = replay({ options: FC, seed: 4 }, [
      move("tc", 0, 0),
      move("tc", 1, 1),
      move("cf", 3),
    ]);
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error.code).toBe("illegal-move");
      expect(bad.error.index).toBe(2);
    }
  });

  it("rejects malformed moves, bad encodings and bad seeds", () => {
    const malformed = replay({ options: FC, seed: 4 }, [
      { kind: "nope", from: 0, to: 0, count: 0 } as unknown as Move,
    ]);
    expect(!malformed.ok && malformed.error.code).toBe("bad-move");
    const text = replay({ options: FC, seed: 4 }, "xx");
    expect(!text.ok && text.error.code).toBe("bad-encoding");
    const seed = replay({ options: FC, seed: -4 }, []);
    expect(!seed.ok && seed.error.code).toBe("bad-deal");
    const fractional = replay({ options: FC, seed: 1.5 }, []);
    expect(!fractional.ok && fractional.error.code).toBe("bad-deal");
  });

  it("rejects a move made after the deal was won", () => {
    const deal = { options: FC, seed: 4 };
    const solved = solveDeal(deal);
    expect(solved.status).toBe("winnable");
    const extra = replay(deal, [...solved.moves, move("tc", 0, 0)]);
    expect(!extra.ok && extra.error.code).toBe("after-win");
  });

  it("supports the variant and seed form", () => {
    const ok = replayFor("freecell", 4, []);
    expect(ok.ok).toBe(true);
    const mismatch = replayFor("klondike", 4, [], FC);
    expect(!mismatch.ok && mismatch.error.code).toBe("bad-deal");
  });

  it("agrees with applyMove step by step", () => {
    const deal = { options: FC, seed: 8 };
    const solved = solveDeal(deal);
    let state = newGame(deal);
    for (const m of solved.moves) {
      const next = applyMove(state, m);
      expect(next).not.toBeNull();
      state = next ?? state;
    }
    expect(isWon(state)).toBe(true);
  });
});
