import { core as dotBloomCore } from "@web-games/two-player-core/games/64-dot-bloom";
import { render as mount } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { DotBloomSeat } from "./DotBloomSeat";
import { bloomLayout, CELLS, cellAtPoint, cellCentre, SIZE } from "./geometry";
import { game } from "./index";
import { buildFrames, pictureOf, spread } from "./replay";
import { WAVE_MS } from "./useBloomReplay";

const entry: GameEntry = {
  id: 64,
  slug: "dot-bloom",
  name: "Dot Bloom",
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

let app = null as Harness | null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const layout = bloomLayout({ width: 390, height: 380 });
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** Long enough for a chain reaction of `waves` waves to finish. */
const bloomed = (waves = 1): Promise<void> => wait(WAVE_MS * waves + 120);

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
  void act(() => router.push("play", { slug: "dot-bloom", mode, level, seed: 5 }));
  await settle();
  await settle();
  frames(app, 200);
  await settle();
  return app;
};

/** happy-dom has no layout: give the seat's zone the real seat size so its touches mirror. */
const fire = (seat: "p1" | "p2", type: string, cell: number, id = 1): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
  const c = cellCentre(layout, cell);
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
const tap = async (seat: "p1" | "p2", cell: number): Promise<void> => {
  fire(seat, "pointerdown", cell);
  fire(seat, "pointerup", cell);
  await settle();
};
const cell = (
  seat: "p1" | "p2",
  index: number,
): { owner: string | undefined; dots: string | undefined } => ({
  owner: q(`bd-board-${seat}-cell-${index}`)?.dataset.owner,
  dots: q(`bd-board-${seat}-cell-${index}`)?.dataset.dots,
});

describe("dot bloom view: geometry and replay", () => {
  it("maps fingers to the 5 by 5 cells of the core", () => {
    const state = dotBloomCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    expect(state.owner).toHaveLength(CELLS);
    expect(CELLS).toBe(SIZE * SIZE);
    for (let index = 0; index < CELLS; index += 1) {
      expect(cellAtPoint(layout, cellCentre(layout, index))).toBe(index);
    }
    expect(cellAtPoint(layout, { x: layout.left - 1, y: layout.boardTop + 5 })).toBeNull();
    expect(cellAtPoint(layout, { x: layout.left + 5, y: layout.boardTop - 1 })).toBeNull();
  });

  it("replays every wave the core reports into exactly the core's board", () => {
    let seed = 7;
    const next = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    let longest = 0;
    for (let game = 0; game < 25; game += 1) {
      let state = dotBloomCore.init({
        seed: 1,
        options: {},
        rng: undefined as never,
        firstSeat: "p1",
        mode: "friend",
        level: null,
      });
      for (let turn = 0; turn < 60 && dotBloomCore.outcome(state) === null; turn += 1) {
        const seat = state.turn;
        const moves = dotBloomCore.legalActions?.(state, seat) ?? [];
        const action = moves[Math.floor(next() * moves.length)];
        if (!action) break;
        const before = pictureOf({ ...state, you: seat });
        state = dotBloomCore.apply(state, seat, action, { rng: undefined as never });
        const after = { ...state, you: seat };
        const frames = buildFrames(before, after);
        expect(frames.length).toBe(after.waves.length);
        longest = Math.max(longest, frames.length);
        const lastFrame = frames[frames.length - 1];
        if (lastFrame) {
          const end = spread(lastFrame, lastFrame.burst, seat);
          expect(end.owner).toEqual(after.owner);
          expect(end.dots).toEqual(after.dots);
        }
      }
    }
    expect(longest).toBeGreaterThan(1);
  });
});

describe("dot bloom view: vs Friend", () => {
  it("keeps the shell's seat attribute off its own drawing, so the seat regions measure right", async () => {
    await play("friend");
    expect(app?.host.querySelectorAll(".duo-face [data-seat]")).toHaveLength(0);
  });

  it("shows the board in both seats, the top seat turned, and starts on seat 1", async () => {
    await play("friend");
    expect(q("bd-board-p1")).not.toBeNull();
    expect(q("bd-board-p2")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bd-p2']"),
    ).not.toBeNull();
    expect(q("bd-p1")?.dataset.enabled).toBe("true");
    expect(q("bd-p2")?.dataset.enabled).toBe("false");
    expect(q("bd-count-p1")?.textContent).toBe("Cells 1 v 1");
    expect(cell("p1", 17)).toEqual({ owner: "p1", dots: "3" });
    expect(cell("p2", 7)).toEqual({ owner: "p2", dots: "3" });
  });

  it("adds a petal to an own cell and hands over the turn", async () => {
    await play("friend");
    await tap("p1", 17);
    await bloomed();
    // 3 + 1 petals burst: the four neighbours become Red's
    expect(cell("p1", 17)).toEqual({ owner: "none", dots: "0" });
    for (const index of [12, 16, 18, 22])
      expect(cell("p2", index)).toEqual({ owner: "p1", dots: "1" });
    expect(q("bd-count-p1")?.textContent).toBe("Cells 4 v 1");
    expect(q("bd-p2")?.dataset.enabled).toBe("true");
    expect(q("bd-p1")?.dataset.enabled).toBe("false");
  });

  it("plays the chain reaction wave by wave and locks touches meanwhile", async () => {
    await play("friend");
    await tap("p1", 17);
    expect(q("bd-p1")?.dataset.busy).toBe("true");
    expect(q("bd-status-p2")?.textContent).toContain("Blooming");
    expect(cell("p2", 17).dots).toBe("4");
    expect(q("bd-board-p1-burst-17")).not.toBeNull();
    expect(q("bd-p2")?.dataset.enabled).toBe("false");
    await tap("p2", 7);
    expect(q("bd-p1")?.dataset.moves).toBe("1");
    await bloomed();
    expect(q("bd-p1")?.dataset.busy).toBe("false");
    expect(q("bd-board-p1-burst-17")).toBeNull();
    expect(q("bd-p2")?.dataset.enabled).toBe("true");
  });

  it("takes the mirrored touches of the top seat and grows a cell without a burst", async () => {
    await play("friend");
    await tap("p1", 17);
    await bloomed();
    await tap("p2", 7);
    await bloomed();
    expect(q("bd-p1")?.dataset.moves).toBe("2");
    await tap("p1", 16);
    await bloomed();
    expect(q("bd-p1")?.dataset.moves).toBe("3");
    expect(cell("p1", 16).dots).toBe("2");
    expect(cell("p1", 12).owner).toBe("p2");
    expect(q("bd-p1")?.dataset.busy).toBe("false");
  });

  it("shakes a rival or empty cell and does not move", async () => {
    await play("friend");
    await tap("p1", 7);
    expect(q("bd-p1")?.dataset.moves).toBe("0");
    expect(
      app?.host.querySelector("[data-testid='bd-board-p1-cell-7'] .bd-tile--refused"),
    ).not.toBeNull();
    await tap("p1", 0);
    expect(q("bd-p1")?.dataset.moves).toBe("0");
    expect(q("bd-p1")?.dataset.enabled).toBe("true");
    expect(app?.audioPlayed).toContain("miss");
  });

  it("ignores a press that slides to another cell and a second finger", async () => {
    await play("friend");
    fire("p1", "pointerdown", 17, 1);
    fire("p1", "pointerdown", 17, 2);
    fire("p1", "pointerup", 17, 2);
    fire("p1", "pointerup", 18, 1);
    await settle();
    expect(q("bd-p1")?.dataset.moves).toBe("0");
  });

  it("marks the seat's own cells as tappable and a cell with 3 petals as ripe", async () => {
    await play("friend");
    expect(app?.host.querySelectorAll("[data-testid='bd-board-p1'] .bd-tile--mine")).toHaveLength(
      1,
    );
    expect(app?.host.querySelectorAll("[data-testid='bd-board-p2'] .bd-tile--mine")).toHaveLength(
      0,
    );
    expect(app?.host.querySelectorAll("[data-testid='bd-board-p1'] .bd-tile--ripe")).toHaveLength(
      2,
    );
  });

  it("offers keyboard buttons for the seat's own cells", async () => {
    await play("friend");
    click(q("bd-btn-p1-17"));
    await bloomed();
    expect(cell("p1", 16)).toEqual({ owner: "p1", dots: "1" });
    expect(q("bd-btn-p1-17")).toBeNull();
  });

  it("plays the burst sound", async () => {
    await play("friend");
    await tap("p1", 17);
    expect(app?.audioPlayed).toContain("hit");
  });
});

describe("dot bloom view: vs Bot", () => {
  it("lets the bot answer through the core after the player's tap", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    await tap("p1", 17);
    await bloomed();
    expect(q("bd-status-p2")?.textContent).toContain("Thinking");
    if (app) frames(app, 200);
    await bloomed(3);
    expect(Number(q("bd-p1")?.dataset.moves)).toBeGreaterThanOrEqual(2);
    expect(q("bd-p1")?.dataset.enabled).toBe("true");
  });

  it("takes no touches for the bot's seat", async () => {
    await play("bot", 3);
    await tap("p2", 7);
    expect(q("bd-p1")?.dataset.moves).toBe("0");
  });
});

describe("dot bloom view: reduced motion", () => {
  it("shows the resolved board at once, with no burst layer", async () => {
    await play("friend", null, true);
    await tap("p1", 17);
    expect(q("bd-p1")?.dataset.busy).toBe("false");
    expect(cell("p1", 12)).toEqual({ owner: "p1", dots: "1" });
    expect(app?.host.querySelector("[data-testid^='bd-board-p1-burst-']")).toBeNull();
    expect(app?.host.querySelector(".bd-tile--pop")).toBeNull();
    expect(q("bd-p2")?.dataset.enabled).toBe("true");
  });
});

describe("dot bloom view: results", () => {
  it("announces a win, a loss and a draw", async () => {
    const base = dotBloomCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    const el = document.createElement("div");
    document.body.append(el);
    const props = (winner: "p1" | "p2" | "draw") => ({
      seat: "p1" as const,
      view: { ...base, winner, you: "p1" as const },
      phase: "round-end" as const,
      mode: "bot" as const,
      isBot: false,
      scores: { p1: 0, p2: 0 },
      submit: vi.fn(() => true),
      size: { width: 390, height: 380 },
      feel: { emit: vi.fn() } as never,
      reducedMotion: true,
    });
    const text = () => el.querySelector("[data-testid='bd-status-p1']")?.textContent ?? "";
    render(<DotBloomSeat {...props("p1")} />, el);
    await settle();
    expect(text()).toContain("You win!");
    render(<DotBloomSeat {...props("p2")} />, el);
    await settle();
    expect(text()).toContain("Bot wins");
    render(<DotBloomSeat {...props("draw")} />, el);
    await settle();
    expect(text()).toContain("Draw");
  });
});
