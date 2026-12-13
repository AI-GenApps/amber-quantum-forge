import {
  applyMove,
  type GameState,
  klondikeOptions,
  legalMoves,
  type Move,
  makeCard,
  move,
  newGame,
} from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import {
  dropMove,
  dropTargets,
  grabCount,
  heldCards,
  moveSource,
  movesFrom,
  moveTarget,
  resolveDrop,
  tapChoice,
} from "../src/table/input";

const base = (patch: Partial<GameState>): GameState => ({
  ...newGame({ options: klondikeOptions(1), seed: 1 }),
  stock: [],
  waste: [],
  tableau: [[], [], [], [], [], [], []],
  down: [0, 0, 0, 0, 0, 0, 0],
  foundation: [0, 0, 0, 0],
  ...patch,
});

// suits: 0 clubs, 1 diamonds, 2 hearts, 3 spades
const c = (suit: number, rank: number): number => makeCard(suit, rank);

describe("grab and drop mapping", () => {
  it("only lets a face-up valid run be grabbed", () => {
    const state = base({
      tableau: [[c(0, 5), c(3, 8), c(2, 7), c(3, 6)], [], [], [], [], [], []],
      down: [1, 0, 0, 0, 0, 0, 0],
    });
    expect(grabCount(state, { pile: "t0", index: 0 })).toBeNull();
    expect(grabCount(state, { pile: "t0", index: 1 })).toBe(3);
    expect(heldCards(state, { pile: "t0", index: 2 })).toEqual([c(2, 7), c(3, 6)]);
    expect(grabCount(state, { pile: "stock", index: 0 })).toBeNull();
  });

  it("maps a drop target to the legal move", () => {
    const state = base({
      tableau: [[c(3, 8)], [c(2, 7)], [], [], [], [], []],
    });
    const src = { pile: "t1", index: 0 };
    expect(dropTargets(state, movesFrom(state, src))).toEqual(new Set(["t0"]));
    expect(dropMove(state, src, "t0")).toEqual(move("tt", 1, 0, 1));
    expect(dropMove(state, src, "t3")).toBeNull();
  });

  it("sends a card to the foundation of its suit", () => {
    const state = base({ tableau: [[c(2, 1)], [], [], [], [], [], []] });
    const m = dropMove(state, { pile: "t0", index: 0 }, "f2");
    expect(m).toEqual(move("tf", 0));
    expect(moveTarget(state, move("tf", 0))).toBe("f2");
    expect(moveSource(move("wf"))).toBe("waste");
  });

  it("picks the pile under the pointer, else the one the card overlaps most", () => {
    const zones = {
      t0: { x: 0, y: 100, w: 50, h: 400 },
      t1: { x: 60, y: 100, w: 50, h: 400 },
    };
    const targets = new Set(["t0", "t1"]);
    expect(resolveDrop(zones, { x: 70, y: 300 }, { x: 0, y: 0, w: 1, h: 1 }, targets)).toBe("t1");
    expect(resolveDrop(zones, { x: 500, y: 500 }, { x: 52, y: 120, w: 50, h: 70 }, targets)).toBe(
      "t1",
    );
    expect(
      resolveDrop(zones, { x: 500, y: 500 }, { x: 300, y: 120, w: 50, h: 70 }, targets),
    ).toBeNull();
    expect(
      resolveDrop(zones, { x: 5, y: 300 }, { x: 0, y: 0, w: 1, h: 1 }, new Set(["t1"])),
    ).toBeNull();
  });
});

describe("tap-to-move target choice", () => {
  it("builds a run on a matching card rather than parking it in a free column", () => {
    const state = base({
      tableau: [[c(3, 8)], [c(2, 7)], [], [], [], [], []],
    });
    const choice = tapChoice(state, { pile: "t1", index: 0 });
    expect(choice.primary).toEqual(move("tt", 1, 0, 1));
    expect(choice.ambiguous).toBe(false);
  });

  it("chooses the foundation when it is the only good answer", () => {
    const state = base({ tableau: [[c(3, 1)], [], [], [], [], [], []] });
    const choice = tapChoice(state, { pile: "t0", index: 0 });
    expect(choice.primary).toEqual(move("tf", 0));
    expect(choice.ambiguous).toBe(false);
  });

  it("is ambiguous when a card can go up and also onto a column", () => {
    const withBuild = base({
      tableau: [[c(3, 2)], [c(2, 3)], [], [], [], [], []],
      foundation: [0, 0, 0, 1],
    });
    const choice = tapChoice(withBuild, { pile: "t0", index: 0 });
    expect(choice.foundation).toEqual(move("tf", 0));
    expect(choice.primary?.kind).toBe("tt");
    expect(choice.ambiguous).toBe(true);
  });

  it("never moves a king that fills a whole column to another empty column", () => {
    const state = base({ tableau: [[c(3, 13)], [], [], [], [], [], []] });
    expect(tapChoice(state, { pile: "t0", index: 0 }).primary).toBeNull();
  });

  it("draws from the stock and recycles the waste", () => {
    const fresh = newGame({ options: klondikeOptions(1), seed: 4 });
    expect(tapChoice(fresh, { pile: "stock", index: 0 }).primary?.kind).toBe("draw");
    const empty = base({ waste: [c(0, 3)] });
    expect(tapChoice(empty, { pile: "stock", index: 0 }).primary?.kind).toBe("recycle");
  });

  it("only offers legal moves for every grabbable card of a dealt game", () => {
    const state = newGame({ options: klondikeOptions(3), seed: 21 });
    const legal = legalMoves(state);
    for (let pile = 0; pile < 7; pile++) {
      const src = { pile: `t${pile}`, index: (state.tableau[pile] as number[]).length - 1 };
      for (const m of movesFrom(state, src)) {
        expect(legal.some((l) => l.kind === m.kind && l.from === m.from && l.to === m.to)).toBe(
          true,
        );
        expect(applyMove(state, m as Move)).not.toBeNull();
      }
    }
  });
});
