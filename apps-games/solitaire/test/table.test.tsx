import {
  type GameState,
  klondikeOptions,
  type Move,
  makeCard,
  move,
  newGame,
} from "@web-games/solitaire-core";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computeGeometry, computeLayout } from "../src/table/layout";
import { Table, type TableProps } from "../src/table/Table";
import { pointer } from "./helpers";

const SIZE = { width: 390, height: 640 };
const c = (suit: number, rank: number): number => makeCard(suit, rank);

const crafted = (): GameState => ({
  ...newGame({ options: klondikeOptions(1), seed: 3 }),
  stock: [c(0, 9)],
  waste: [],
  tableau: [[c(3, 8)], [c(2, 7)], [], [], [], [], []],
  down: [0, 0, 0, 0, 0, 0, 0],
  foundation: [0, 0, 0, 0],
});

const metricsFor = (state: GameState) =>
  computeLayout({
    variant: state.options.variant,
    width: SIZE.width,
    height: SIZE.height,
    leftHanded: false,
    largeIndex: false,
  });

interface Spy {
  moves: Move[];
  taps: string[];
  rejects: number;
  picks: number;
  cursors: string[];
}

const mountTable = async (state: GameState, extra: Partial<TableProps> = {}) => {
  const host = document.createElement("div");
  document.body.append(host);
  const spy: Spy = { moves: [], taps: [], rejects: 0, picks: 0, cursors: [] };
  const props: TableProps = {
    state,
    size: SIZE,
    settings: { leftHanded: false, largeIndex: false, cardBack: "brass-lattice" },
    hint: null,
    locked: false,
    onMove: (m) => spy.moves.push(m),
    onTap: (s) => spy.taps.push(`${s.pile}:${s.index}`),
    onReject: () => {
      spy.rejects += 1;
    },
    onPick: () => {
      spy.picks += 1;
    },
    onCursor: (text) => spy.cursors.push(text),
    ...extra,
  };
  await act(() => {
    render(<Table {...props} />, host);
  });
  return { host, spy, table: host.querySelector(".table") as HTMLElement };
};

const centreOf = (state: GameState, pile: string): { x: number; y: number } => {
  const m = metricsFor(state);
  const slot = m.slots[pile] as { x: number; y: number; w: number; h: number };
  return { x: slot.x + slot.w / 2, y: slot.y + slot.h / 2 };
};

afterEach(() => {
  document.body.replaceChildren();
});

describe("table rendering", () => {
  it("draws every card once with a screen-reader label and pile structure", async () => {
    const state = newGame({ options: klondikeOptions(3), seed: 5 });
    const { host } = await mountTable(state);
    const cards = host.querySelectorAll("[data-card]");
    expect(cards).toHaveLength(52);
    for (const card of cards) {
      expect(card.getAttribute("aria-label")).toMatch(/./);
    }
    expect(host.querySelectorAll("[data-face='up']").length).toBe(7 + 0);
    expect(host.querySelectorAll("[data-slot]")).toHaveLength(7 + 6);
    expect(host.querySelector("[data-slot='t3']")?.getAttribute("aria-label")).toMatch(/^Column 4/);
    expect(host.querySelector("[data-slot='stock']")?.getAttribute("aria-label")).toMatch(
      /Stock: 24 cards/,
    );
  });

  it("places cards at the computed geometry", async () => {
    const state = crafted();
    const { host } = await mountTable(state);
    const geometry = computeGeometry(state, metricsFor(state));
    for (const placement of geometry.placements) {
      const el = host.querySelector(`[data-card='${placement.card}']`) as HTMLElement;
      expect(el.style.transform).toBe(`translate(${placement.x}px, ${placement.y}px)`);
    }
  });
});

describe("pointer input", () => {
  it("drags a card onto a legal column", async () => {
    const state = crafted();
    const { host, spy } = await mountTable(state);
    const card = host.querySelector(`[data-card='${c(2, 7)}']`) as HTMLElement;
    const from = centreOf(state, "t1");
    const to = centreOf(state, "t0");
    await act(() => pointer(card, "pointerdown", from.x, from.y));
    await act(() => pointer(card, "pointermove", from.x + 20, from.y + 5));
    expect(card.classList.contains("card--drag")).toBe(true);
    await act(() => pointer(card, "pointermove", to.x, to.y));
    await act(() => pointer(card, "pointerup", to.x, to.y));
    expect(spy.moves).toEqual([move("tt", 1, 0, 1)]);
    expect(spy.picks).toBe(1);
    expect(card.classList.contains("card--drag")).toBe(false);
  });

  it("snaps a card back when it is dropped somewhere illegal", async () => {
    const state = crafted();
    const { host, spy } = await mountTable(state);
    const card = host.querySelector(`[data-card='${c(2, 7)}']`) as HTMLElement;
    const from = centreOf(state, "t1");
    const wrong = centreOf(state, "t5");
    await act(() => pointer(card, "pointerdown", from.x, from.y));
    await act(() => pointer(card, "pointermove", wrong.x, wrong.y));
    await act(() => pointer(card, "pointerup", wrong.x, wrong.y));
    expect(spy.moves).toEqual([]);
    expect(spy.rejects).toBe(1);
    expect(card.style.transform).toBe(
      `translate(${centreOf(state, "t1").x - metricsFor(state).cw / 2}px, ${metricsFor(state).tableauY}px)`,
    );
  });

  it("treats a press without movement as a tap", async () => {
    const state = crafted();
    const { host, spy } = await mountTable(state);
    const card = host.querySelector(`[data-card='${c(3, 8)}']`) as HTMLElement;
    const at = centreOf(state, "t0");
    await act(() => pointer(card, "pointerdown", at.x, at.y));
    await act(() => pointer(card, "pointerup", at.x, at.y));
    expect(spy.taps).toEqual(["t0:0"]);
    expect(spy.picks).toBe(0);
  });

  it("ignores input while locked", async () => {
    const state = crafted();
    const { host, spy } = await mountTable(state, { locked: true });
    const card = host.querySelector(`[data-card='${c(3, 8)}']`) as HTMLElement;
    const at = centreOf(state, "t0");
    await act(() => pointer(card, "pointerdown", at.x, at.y));
    await act(() => pointer(card, "pointerup", at.x, at.y));
    expect(spy.taps).toEqual([]);
  });

  it("drags a whole run as one", async () => {
    const state: GameState = {
      ...crafted(),
      tableau: [[c(3, 9)], [c(2, 8), c(3, 7)], [], [], [], [], []],
    };
    const { host, spy } = await mountTable(state);
    const head = host.querySelector(`[data-card='${c(2, 8)}']`) as HTMLElement;
    const tail = host.querySelector(`[data-card='${c(3, 7)}']`) as HTMLElement;
    const from = centreOf(state, "t1");
    const to = centreOf(state, "t0");
    await act(() => pointer(head, "pointerdown", from.x, from.y));
    await act(() => pointer(head, "pointermove", from.x + 30, from.y + 30));
    expect(head.classList.contains("card--drag")).toBe(true);
    expect(tail.classList.contains("card--drag")).toBe(true);
    await act(() => pointer(head, "pointermove", to.x, to.y));
    await act(() => pointer(head, "pointerup", to.x, to.y));
    expect(spy.moves).toEqual([move("tt", 1, 0, 2)]);
  });
});

describe("keyboard input", () => {
  const key = (table: HTMLElement, name: string) =>
    act(() => {
      table.dispatchEvent(
        new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }),
      );
    });

  it("moves the cursor with arrows and announces the pile", async () => {
    const state = crafted();
    const { table, host, spy } = await mountTable(state);
    await key(table, "ArrowRight");
    await key(table, "ArrowDown");
    expect(spy.cursors.length).toBe(2);
    expect(host.querySelector("[data-testid=cursor]")).not.toBeNull();
  });

  it("picks up with Enter and places with a second Enter", async () => {
    const state = crafted();
    const { table, spy } = await mountTable(state);
    // From the default cursor (stock) go down to column 1 (red 7), pick it up, go left, place.
    await key(table, "ArrowDown");
    await key(table, "ArrowRight");
    await key(table, "Enter");
    expect(spy.picks).toBe(1);
    await key(table, "ArrowLeft");
    await key(table, "Enter");
    expect(spy.moves).toEqual([move("tt", 1, 0, 1)]);
  });

  it("cancels a pick-up with Escape and rejects an impossible place", async () => {
    const state = crafted();
    const { table, spy } = await mountTable(state);
    await key(table, "ArrowDown");
    await key(table, "ArrowRight");
    await key(table, "Enter");
    await key(table, "Escape");
    await key(table, "ArrowRight");
    await key(table, "Enter");
    expect(spy.moves).toEqual([]);
    expect(spy.rejects).toBe(1);
  });

  it("moves a card for the player with Space", async () => {
    const state = crafted();
    const { table, spy } = await mountTable(state);
    await key(table, "ArrowDown");
    await key(table, " ");
    expect(spy.taps).toEqual(["t0:0"]);
  });

  it("draws from the stock with Enter on the stock pile", async () => {
    const { table, spy } = await mountTable(crafted());
    await key(table, "Enter");
    expect(spy.taps).toEqual(["stock:0"]);
  });
});

describe("hints and selection", () => {
  it("rings the card and its destination for a full hint, only the card for a nudge", async () => {
    const state = crafted();
    const hint = move("tt", 1, 0, 1);
    const full = await mountTable(state, { hint, hintTarget: true });
    expect(full.host.querySelector(".card--hint")).not.toBeNull();
    expect(full.host.querySelector("[data-testid=hint-target]")).not.toBeNull();
    const nudge = await mountTable(state, { hint, hintTarget: false });
    expect(nudge.host.querySelectorAll(".card--hint").length).toBeGreaterThan(0);
    expect(nudge.host.querySelectorAll("[data-testid=hint-target]").length).toBe(0);
  });

  it("lights the legal drop piles while a card is held", async () => {
    const state = crafted();
    const { table, host } = await mountTable(state);
    const press = (name: string) =>
      act(() => {
        table.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
      });
    await press("ArrowDown");
    await press("ArrowRight");
    await press("Enter");
    expect(host.querySelector("[data-slot='t0']")?.classList.contains("slot--target")).toBe(true);
    expect(host.querySelector("[data-slot='t4']")?.classList.contains("slot--target")).toBe(false);
  });
});

describe("spider completed runs", () => {
  it("shows a king for each finished run", async () => {
    const base = newGame({ options: { variant: "spider", suits: 1, dealOnEmpty: false }, seed: 9 });
    const state: GameState = { ...base, foundation: [3, 3] };
    const { host } = await mountTable(state, { size: { width: 360, height: 640 } });
    expect(host.querySelectorAll(".card--run")).toHaveLength(2);
  });
});

void vi;
