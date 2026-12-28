import { core as checkersCore } from "@web-games/two-player-core/games/45-checkers";
import { render as mount } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { CheckersSeat } from "./CheckersSeat";
import {
  checkersLayout,
  columnOf,
  rowOf,
  SQUARES,
  squareAt,
  squareCentre,
  squareFromPoint,
} from "./geometry";
import { game } from "./index";

const entry: GameEntry = {
  id: 45,
  slug: "checkers",
  name: "Checkers",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 2,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

/*
 * Preact runs effects after paint (rAF or a timeout), so one fixed sleep is racy under load.
 * Every input goes through act(), which flushes renders and effects before it returns.
 */
const settle = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
const click = (el: Element | null | undefined): void => {
  if (!el) throw new Error("element not found");
  void act(() => (el as HTMLElement).click());
};
const render = (vnode: Parameters<typeof mount>[0], el: HTMLElement): void =>
  void act(() => {
    mount(vnode, el);
  });
const frames = (target: Harness, count: number): void =>
  void act(() => {
    target.frames(count);
  });

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const layout = checkersLayout({ width: 390, height: 380 });
const topLayout = checkersLayout({ width: 390, height: 380 }, true);

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  const router = app.services.router;
  void act(() => router.push("play", { slug: "checkers", mode, level, seed: 5 }));
  await settle();
  await settle();
  frames(app, 200);
  await settle();
  return app;
};

/** happy-dom has no layout: give the seat's zone the real seat size so its touches mirror. */
const fire = (seat: "p1" | "p2", type: string, square: number, id = 1): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
  // Each seat draws its own upright frame (its pieces at the bottom); the top seat's frame is turned
  // 180 degrees on screen, so a touch lands at the mirror of the square's place in that frame.
  const c = squareCentre(seat === "p1" ? layout : topLayout, square);
  const [x, y] = seat === "p1" ? [c.x, c.y] : [layout.width - c.x, layout.height - c.y];
  void act(() => {
    zone.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: x,
        clientY: y,
      }),
    );
  });
};
const tap = async (seat: "p1" | "p2", square: number): Promise<void> => {
  fire(seat, "pointerdown", square);
  fire(seat, "pointerup", square);
  await settle();
};
const drag = async (seat: "p1" | "p2", from: number, to: number): Promise<void> => {
  fire(seat, "pointerdown", from);
  fire(seat, "pointermove", to);
  fire(seat, "pointerup", to);
  await settle();
};
const squaresWithButtons = (seat: "p1" | "p2"): number[] =>
  [...(app?.host.querySelectorAll<HTMLElement>(`[data-testid^='ck-sq-${seat}-']`) ?? [])]
    .map((el) => Number(el.dataset.testid?.split("-").pop()))
    .sort((a, b) => a - b);
const dots = (seat: "p1" | "p2"): number[] =>
  [...(app?.host.querySelectorAll<HTMLElement>(`[data-testid^='ck-board-${seat}-dot-']`) ?? [])]
    .map((el) => Number(el.dataset.testid?.split("-").pop()))
    .sort((a, b) => a - b);

describe("checkers view: geometry", () => {
  it("numbers the dark squares the way the core's hops move over them", () => {
    const state = checkersCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    for (const seat of ["p1", "p2"] as const) {
      for (const hop of checkersCore.legalActions?.({ ...state, turn: seat }, seat) ?? []) {
        expect(Math.abs(rowOf(hop.to) - rowOf(hop.from))).toBe(1);
        expect(Math.abs(columnOf(hop.to) - columnOf(hop.from))).toBe(1);
      }
    }
    for (let square = 0; square < SQUARES; square += 1) {
      expect(squareAt(rowOf(square), columnOf(square))).toBe(square);
      expect(squareFromPoint(layout, squareCentre(layout, square))).toBe(square);
    }
    // seat 1's near-left corner is dark, and so is the opposite corner
    expect(squareAt(7, 0)).toBe(28);
    expect(squareAt(0, 7)).toBe(3);
    expect(squareFromPoint(layout, { x: layout.left - 4, y: layout.boardTop + 4 })).toBeNull();
  });

  it("turns the board for the top seat so its own squares 0 to 11 sit in its bottom rows", () => {
    for (let square = 0; square < SQUARES; square += 1) {
      const c = squareCentre(topLayout, square);
      expect(squareFromPoint(topLayout, c)).toBe(square);
      // the top seat's frame is the first seat's frame turned half a turn about the board centre
      const base = squareCentre(layout, 31 - square);
      expect(c.x).toBeCloseTo(base.x);
      expect(c.y).toBeCloseTo(base.y);
    }
    const bottomThird = topLayout.boardTop + 5 * topLayout.cell;
    for (let square = 0; square < 12; square += 1) {
      expect(squareCentre(topLayout, square).y).toBeGreaterThan(bottomThird);
    }
    for (let square = 20; square < 32; square += 1) {
      expect(squareCentre(layout, square).y).toBeGreaterThan(bottomThird);
      expect(squareCentre(topLayout, square).y).toBeLessThan(
        topLayout.boardTop + 3 * topLayout.cell,
      );
    }
  });
});

describe("checkers view: vs Friend", () => {
  it("keeps the shell's seat attribute off its own drawing, so the seat regions measure right", async () => {
    await play("friend");
    expect(app?.host.querySelectorAll(".duo-face [data-seat]")).toHaveLength(0);
  });

  it("draws each seat's own pieces in the bottom rows of its own frame", async () => {
    await play("friend");
    for (const seat of ["p1", "p2"] as const) {
      const frame = seat === "p1" ? layout : topLayout;
      const pieces = [
        ...(app?.host.querySelectorAll<SVGGElement>(`[data-testid^='ck-board-${seat}-piece-']`) ??
          []),
      ];
      expect(pieces).toHaveLength(24);
      for (const piece of pieces) {
        const y = Number(piece.getAttribute("transform")?.match(/translate\([^ ]+ ([^)]+)\)/)?.[1]);
        const mine = piece.dataset.owner === seat;
        expect(
          mine ? y > frame.boardTop + 5 * frame.cell : y < frame.boardTop + 3 * frame.cell,
        ).toBe(true);
      }
    }
  });

  it("shows the board in both seats, the top seat turned, and starts on seat 1", async () => {
    await play("friend");
    expect(q("ck-board-p1")).not.toBeNull();
    expect(q("ck-board-p2")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='ck-p2']"),
    ).not.toBeNull();
    expect(q("ck-p1")?.dataset.enabled).toBe("true");
    expect(q("ck-p2")?.dataset.enabled).toBe("false");
    expect(q("ck-count-p1")?.textContent).toBe("Pieces 12 v 12");
    expect(q("ck-status-p2")?.textContent).toContain("Red's turn");
  });

  it("selects a piece, lights its landings, and moves on the tap of a dot", async () => {
    await play("friend");
    await tap("p1", 21);
    expect(q("ck-board-p1-select")?.dataset.square).toBe("21");
    expect(dots("p1")).toEqual([16, 17]);
    expect(dots("p2")).toEqual([]);
    await tap("p1", 17);
    expect(q("ck-p1")?.dataset.plies).toBe("1");
    expect(q("ck-board-p2-piece-17")?.dataset.owner).toBe("p1");
    expect(q("ck-board-p1-piece-21")).toBeNull();
    expect(q("ck-p2")?.dataset.enabled).toBe("true");
    expect(q("ck-p1")?.dataset.enabled).toBe("false");
  });

  it("moves a piece that is pressed, slid and released on a dot", async () => {
    await play("friend");
    await drag("p1", 22, 18);
    expect(q("ck-board-p1-piece-18")?.dataset.owner).toBe("p1");
    expect(q("ck-p1")?.dataset.plies).toBe("1");
  });

  it("puts the piece down on a second tap or a tap elsewhere, and ignores blocked pieces", async () => {
    await play("friend");
    await tap("p1", 21);
    await tap("p1", 21);
    expect(q("ck-board-p1-select")).toBeNull();
    await tap("p1", 21);
    await tap("p1", 25);
    expect(q("ck-board-p1-select")).toBeNull();
    await tap("p1", 24);
    expect(q("ck-board-p1-select")).toBeNull();
    expect(dots("p1")).toEqual([]);
    await tap("p1", 21);
    await tap("p1", 22);
    expect(q("ck-board-p1-select")?.dataset.square).toBe("22");
    expect(q("ck-p1")?.dataset.plies).toBe("0");
  });

  it("takes the mirrored touches of the top seat", async () => {
    await play("friend");
    await tap("p1", 21);
    await tap("p1", 17);
    await tap("p2", 8);
    expect(dots("p2")).toEqual([12, 13]);
    await tap("p2", 12);
    expect(q("ck-board-p1-piece-12")?.dataset.owner).toBe("p2");
    expect(q("ck-p1")?.dataset.enabled).toBe("true");
  });

  it("ignores a second finger and a seat that is waiting", async () => {
    await play("friend");
    fire("p1", "pointerdown", 21, 1);
    fire("p1", "pointerdown", 22, 2);
    fire("p1", "pointerup", 22, 2);
    await settle();
    expect(q("ck-board-p1-select")?.dataset.square).toBe("21");
    fire("p1", "pointerup", 21, 1);
    await tap("p2", 8);
    expect(q("ck-board-p2-select")).toBeNull();
    expect(q("ck-p1")?.dataset.plies).toBe("0");
  });

  it("forces a capture: only the capturing piece can be picked, and the rival's piece goes", async () => {
    await play("friend");
    await tap("p1", 21);
    await tap("p1", 17);
    await tap("p2", 10);
    await tap("p2", 14);
    expect(squaresWithButtons("p1")).toEqual([17]);
    expect(q("ck-status-p1")?.textContent).toContain("You must capture");
    await tap("p1", 22);
    expect(q("ck-board-p1-select")).toBeNull();
    await tap("p1", 17);
    expect(dots("p1")).toEqual([10]);
    await tap("p1", 10);
    expect(q("ck-board-p1-piece-14")).toBeNull();
    expect(q("ck-board-p1-piece-10")?.dataset.owner).toBe("p1");
    expect(q("ck-count-p1")?.textContent).toBe("Pieces 12 v 11");
    expect(app?.audioPlayed).toContain("hit");
  });

  it("offers keyboard buttons that pick a piece and move it", async () => {
    await play("friend");
    expect(squaresWithButtons("p1")).toEqual([20, 21, 22, 23]);
    click(q("ck-sq-p1-22"));
    await settle();
    expect(squaresWithButtons("p1")).toEqual([17, 18, 20, 21, 22, 23]);
    expect(dots("p1")).toEqual([17, 18]);
    click(q("ck-sq-p1-18"));
    await settle();
    expect(q("ck-board-p1-piece-18")?.dataset.owner).toBe("p1");
  });

  it("plays the sound for a hop", async () => {
    await play("friend");
    await tap("p1", 21);
    await tap("p1", 16);
    expect(app?.audioPlayed).toContain("tap");
  });
});

describe("checkers view: vs Bot", () => {
  it("lets the bot answer through the core after the player's hop", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    await tap("p1", 21);
    await tap("p1", 17);
    expect(q("ck-p1")?.dataset.plies).toBe("1");
    expect(q("ck-status-p2")?.textContent).toContain("Thinking");
    if (app) frames(app, 200);
    await settle();
    expect(Number(q("ck-p1")?.dataset.plies)).toBeGreaterThanOrEqual(2);
    expect(q("ck-p1")?.dataset.enabled).toBe("true");
    expect(q("ck-status-p1")?.textContent).toMatch(/Your move|must capture/);
  });

  it("takes no touches for the bot's seat", async () => {
    await play("bot", 3);
    await tap("p2", 8);
    expect(q("ck-board-p2-select")).toBeNull();
    expect(q("ck-p1")?.dataset.plies).toBe("0");
  });
});

describe("checkers view: reduced motion", () => {
  it("moves pieces without the slide", async () => {
    await play("friend", null, true);
    await tap("p1", 21);
    await tap("p1", 17);
    expect(app?.host.querySelector(".ck-slide")).toBeNull();
    expect(q("ck-board-p1-piece-17")?.dataset.owner).toBe("p1");
  });

  it("slides the moved piece when motion is allowed", async () => {
    await play("friend");
    await tap("p1", 21);
    await tap("p1", 17);
    expect(app?.host.querySelectorAll(".ck-slide")).toHaveLength(2);
  });
});

describe("checkers view: crafted positions", () => {
  const empty = Array.from({ length: 32 }, () => 0);
  const base = checkersCore.init({
    seed: 1,
    options: {},
    rng: undefined as never,
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });
  const seatProps = (view: unknown, submit = vi.fn(() => true), emit = vi.fn()) => ({
    seat: "p1" as const,
    view: view as never,
    phase: "playing" as const,
    mode: "friend" as const,
    isBot: false,
    scores: { p1: 0, p2: 0 },
    submit,
    size: { width: 390, height: 380 },
    feel: { emit } as never,
    reducedMotion: false,
  });
  const host = (): HTMLElement => {
    const el = document.createElement("div");
    document.body.append(el);
    return el;
  };

  it("keeps the chain piece lit and offers only its next landing", () => {
    const squares = empty.slice();
    squares[17] = 1;
    squares[14] = 3;
    squares[0] = 3;
    const submit = vi.fn(() => true);
    const el = host();
    render(<CheckersSeat {...seatProps({ ...base, squares, chain: 17, you: "p1" }, submit)} />, el);
    return new Promise<void>((done) => {
      setTimeout(() => {
        expect(
          el.querySelector("[data-testid='ck-board-p1-select']")?.getAttribute("data-square"),
        ).toBe("17");
        expect(el.querySelectorAll("[data-testid^='ck-board-p1-dot-']")).toHaveLength(1);
        expect(el.querySelector("[data-testid='ck-status-p1']")?.textContent).toContain(
          "Keep jumping",
        );
        el.querySelector<HTMLElement>("[data-testid='ck-sq-p1-10']")?.click();
        expect(submit).toHaveBeenCalledWith({ from: 17, to: 10 });
        done();
      }, 30);
    });
  });

  it("draws a crest on a king and plays the score sound when a man is crowned", async () => {
    const before = empty.slice();
    before[4] = 1;
    before[31] = 3;
    const after = empty.slice();
    after[0] = 2;
    after[31] = 3;
    const emit = vi.fn();
    const el = host();
    const props = (view: unknown) => seatProps(view, undefined, emit);
    render(<CheckersSeat {...props({ ...base, squares: before, plies: 4, you: "p1" })} />, el);
    await settle();
    render(
      <CheckersSeat
        {...props({
          ...base,
          turn: "p2",
          squares: after,
          plies: 5,
          last: { from: 4, to: 0, captured: -1 },
          you: "p1",
        })}
      />,
      el,
    );
    await settle();
    expect(el.querySelector("[data-testid='ck-board-p1-piece-0']")?.getAttribute("data-king")).toBe(
      "true",
    );
    expect(el.querySelector("[data-testid='ck-board-p1-piece-0'] .ck-crown")).not.toBeNull();
    expect(emit).toHaveBeenCalledWith("score", expect.anything());
  });

  it("announces a win, a loss and a draw", async () => {
    const el = host();
    const text = () => el.querySelector("[data-testid='ck-status-p1']")?.textContent ?? "";
    render(<CheckersSeat {...seatProps({ ...base, winner: "p1", you: "p1" })} />, el);
    await settle();
    expect(text()).toContain("Red wins!");
    render(<CheckersSeat {...seatProps({ ...base, winner: "p2", you: "p1" })} />, el);
    await settle();
    expect(text()).toContain("Blue wins");
    render(<CheckersSeat {...seatProps({ ...base, winner: "draw", you: "p1" })} />, el);
    await settle();
    expect(text()).toContain("Draw");
  });
});
