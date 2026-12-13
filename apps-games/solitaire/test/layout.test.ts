import { newGame, type VariantId } from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import { computeGeometry, computeLayout, MAX_CARD_WIDTH } from "../src/table/layout";

const SIZES: ReadonlyArray<readonly [number, number]> = [
  [360, 640],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1440, 900],
];
const VARIANTS: readonly VariantId[] = ["klondike", "spider", "freecell"];

const stateFor = (variant: VariantId) =>
  newGame({
    options:
      variant === "klondike"
        ? { variant, draw: 1, redeals: null }
        : variant === "spider"
          ? { variant, suits: 1, dealOnEmpty: false }
          : { variant },
    seed: 7,
  });

describe("table layout fit", () => {
  for (const variant of VARIANTS) {
    for (const [width, height] of SIZES) {
      it(`${variant} fits ${width}x${height} without horizontal overflow`, () => {
        const state = stateFor(variant);
        for (const largeIndex of [false, true]) {
          for (const leftHanded of [false, true]) {
            const m = computeLayout({ variant, width, height, leftHanded, largeIndex });
            const geometry = computeGeometry(state, m);
            for (const p of geometry.placements) {
              expect(p.x).toBeGreaterThanOrEqual(0);
              expect(p.x + m.cw).toBeLessThanOrEqual(width);
              expect(p.y).toBeGreaterThanOrEqual(0);
            }
            for (const slot of Object.values(m.slots)) {
              expect(slot.x).toBeGreaterThanOrEqual(0);
              expect(slot.x + slot.w).toBeLessThanOrEqual(width);
            }
            expect(m.cw).toBeLessThanOrEqual(MAX_CARD_WIDTH);
          }
        }
      });
    }
  }

  it("keeps Spider's ten columns readable at 360px", () => {
    const m = computeLayout({
      variant: "spider",
      width: 360,
      height: 640,
      leftHanded: false,
      largeIndex: false,
    });
    expect(m.cols).toBe(10);
    // The rank is drawn at 33 of 100 units, so a 33px card still gives an 11px index.
    expect(m.cw).toBeGreaterThanOrEqual(32);
    expect(m.offUp / m.ch).toBeGreaterThanOrEqual(0.22);
  });

  it("gives a card 40px wide or more for Klondike and FreeCell on a phone", () => {
    for (const variant of ["klondike", "freecell"] as const) {
      const m = computeLayout({
        variant,
        width: 360,
        height: 640,
        leftHanded: false,
        largeIndex: false,
      });
      expect(m.cw).toBeGreaterThanOrEqual(40);
    }
  });

  it("uses the extra width on desktop without stretching the cards", () => {
    const phone = computeLayout({
      variant: "klondike",
      width: 390,
      height: 844,
      leftHanded: false,
      largeIndex: false,
    });
    const desktop = computeLayout({
      variant: "klondike",
      width: 1100,
      height: 760,
      leftHanded: false,
      largeIndex: false,
    });
    expect(desktop.cw).toBeGreaterThan(phone.cw * 1.6);
    expect(desktop.cw).toBeLessThanOrEqual(MAX_CARD_WIDTH);
    expect(Math.abs(desktop.ch / desktop.cw - 1.4)).toBeLessThan(0.02);
    const wide = computeLayout({
      variant: "klondike",
      width: 2400,
      height: 1200,
      leftHanded: false,
      largeIndex: false,
    });
    expect(wide.cw).toBe(MAX_CARD_WIDTH);
    expect(wide.startX).toBeGreaterThan(300);
  });

  it("mirrors the top row for left-handed play and keeps the tableau order", () => {
    const right = computeLayout({
      variant: "klondike",
      width: 390,
      height: 700,
      leftHanded: false,
      largeIndex: false,
    });
    const left = computeLayout({
      variant: "klondike",
      width: 390,
      height: 700,
      leftHanded: true,
      largeIndex: false,
    });
    expect((right.slots.stock as { x: number }).x).toBeLessThan(
      (right.slots.f0 as { x: number }).x,
    );
    expect((left.slots.stock as { x: number }).x).toBeGreaterThan(
      (left.slots.f0 as { x: number }).x,
    );
    expect(left.slots.t0).toEqual(right.slots.t0);
  });

  it("compresses a tall pile to fit the table height", () => {
    const state = stateFor("freecell");
    const tall = {
      ...state,
      tableau: state.tableau.map((pile, i) =>
        i === 0 ? [...pile, ...pile, ...pile.slice(0, 5)] : pile,
      ),
    };
    const m = computeLayout({
      variant: "freecell",
      width: 390,
      height: 640,
      leftHanded: false,
      largeIndex: false,
    });
    const g = computeGeometry(tall, m);
    const bottoms = g.placements.filter((p) => p.pile === "t0").map((p) => p.y + m.ch);
    expect(Math.max(...bottoms)).toBeLessThanOrEqual(g.contentHeight);
    const steps = g.placements.filter((p) => p.pile === "t0");
    const gap = (steps[1]?.y ?? 0) - (steps[0]?.y ?? 0);
    expect(gap).toBeGreaterThanOrEqual(m.minUp);
  });
});
