import { describe, expect, it } from "vitest";
import { keyHint } from "../src/game/hud";
import { pointerAims } from "../src/game/input";

const move = { type: "pointermove", buttons: 0, overArena: false };

describe("pointerAims", () => {
  it("a mouse aims on hover in the portrait layout, wherever it is", () => {
    expect(pointerAims({ ...move, pointerType: "mouse", landscape: false })).toBe(true);
  });

  it("in landscape a hovering mouse aims only over the arena", () => {
    expect(pointerAims({ ...move, pointerType: "mouse", landscape: true })).toBe(false);
    expect(pointerAims({ ...move, pointerType: "mouse", landscape: true, overArena: true })).toBe(
      true,
    );
  });

  it("in landscape a held mouse button aims even off the arena (a drag that leaves it)", () => {
    expect(pointerAims({ ...move, pointerType: "mouse", landscape: true, buttons: 1 })).toBe(true);
    expect(
      pointerAims({
        ...move,
        type: "pointerdown",
        pointerType: "mouse",
        landscape: true,
        buttons: 1,
      }),
    ).toBe(true);
  });

  it("touch and pen aim only while pressed, in both layouts", () => {
    for (const pointerType of ["touch", "pen"]) {
      for (const landscape of [false, true]) {
        expect(pointerAims({ ...move, pointerType, landscape })).toBe(false);
        expect(pointerAims({ ...move, pointerType, landscape, buttons: 1 })).toBe(true);
        expect(pointerAims({ ...move, pointerType, landscape, type: "pointerdown" })).toBe(true);
      }
    }
  });
});

describe("keyHint", () => {
  it("names only the keys that do something", () => {
    expect(keyHint({ champion: 0, hasTint: false })).toBe("Move: arrows or A / D. P pauses.");
    expect(keyHint({ champion: 1, hasTint: false })).toBe(
      "Move: arrows or A / D. Space calls the champion. P pauses.",
    );
    expect(keyHint({ champion: 0, hasTint: true })).toBe(
      "Move: arrows or A / D. S swaps the light. P pauses.",
    );
    expect(keyHint({ champion: 3, hasTint: true })).toBe(
      "Move: arrows or A / D. Space calls the champion. S swaps the light. P pauses.",
    );
  });
});
