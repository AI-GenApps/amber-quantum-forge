import { core } from "@web-games/two-player-core/games/9-super-tic-tac-toe";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, click as rawClick } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { BOARDS, CELLS, cellAtPoint, cellLabel, cellScreenCentre, superLayout } from "./layout";
import { SuperBoard } from "./SuperBoard";
import { legalKeys, statusText } from "./SuperSeat";

const entry: GameEntry = {
  id: 9,
  slug: "super-tic-tac-toe",
  name: "Super Tic Tac Toe",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 2,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

/** Everything that changes state runs inside act(): Preact flushes state and effects on exit, so no assertion races a post-paint timer. */
const settle = (): Promise<void> =>
  act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 30));
  });
const click = (el: Element | null | undefined): void => {
  void act(() => {
    rawClick(el);
  });
};
const runFrames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const SEAT = { width: 390, height: 380 };
const layout = superLayout(SEAT);
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const markOf = (seat: "p1" | "p2", board: number, cell: number): string | undefined =>
  q(`sttt-board-${seat}-cell-${board}-${cell}`)?.dataset.mark;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "super-tic-tac-toe", mode, level, seed: 4 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  runFrames(190);
  await settle();
  return app;
};

/** happy-dom has no layout: give the zone the real seat size so the top seat's touches mirror. */
const sizeZone = (seat: "p1" | "p2"): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: SEAT.width,
      bottom: SEAT.height,
      width: SEAT.width,
      height: SEAT.height,
      x: 0,
      y: 0,
    }) as DOMRect;
};
const fire = (seat: "p1" | "p2", type: string, x: number, y: number, id = 1): void => {
  sizeZone(seat);
  // The seat frame is what the player sees; the top seat's screen position is its mirror image.
  const [sx, sy] = seat === "p1" ? [x, y] : [SEAT.width - x, SEAT.height - y];
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: id,
    clientX: sx,
    clientY: sy,
  });
  void act(() => {
    q(`zone-${seat}`)?.dispatchEvent(event);
  });
};
const at = (board: number, cell: number) => cellScreenCentre(layout, board, cell);
/** Press, slide and release over the seat's grid. */
const place = (seat: "p1" | "p2", from: [number, number], to: [number, number]): void => {
  const a = at(...from);
  const b = at(...to);
  fire(seat, "pointerdown", a.x, a.y);
  fire(seat, "pointermove", b.x, b.y);
  fire(seat, "pointerup", b.x, b.y);
};

const fresh = () =>
  core.view(
    core.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    }),
    "p1",
  );

describe("super tic tac toe view: layout", () => {
  it("maps every finger position back to its cell and ignores the gaps between boards", () => {
    expect(BOARDS * CELLS).toBe(81);
    for (let board = 0; board < BOARDS; board += 1) {
      for (let cell = 0; cell < CELLS; cell += 1) {
        expect(cellAtPoint(layout, cellScreenCentre(layout, board, cell))).toEqual({ board, cell });
      }
    }
    const gapX = layout.left + layout.board + layout.gap / 2;
    expect(cellAtPoint(layout, { x: gapX, y: layout.top + 10 })).toBeNull();
    expect(cellAtPoint(layout, { x: layout.left - 3, y: layout.top + 10 })).toBeNull();
    expect(
      cellAtPoint(layout, { x: layout.left + 10, y: layout.top + layout.side + 3 }),
    ).toBeNull();
    expect(layout.cell).toBeGreaterThanOrEqual(32);
    expect(layout.left + layout.side).toBeLessThanOrEqual(SEAT.width);
  });

  it("agrees with the core on the legal cells and names a cell in one line", () => {
    const view = fresh();
    expect(legalKeys(view).size).toBe(81);
    expect(cellLabel({ board: 4, cell: 0 })).toBe("centre board, top left");
    const forced = core.view(
      core.apply(
        core.init({
          seed: 1,
          options: {},
          rng: undefined as never,
          firstSeat: "p1",
          mode: "friend",
          level: null,
        }),
        "p1",
        { board: 4, cell: 2 },
        { rng: undefined as never },
      ),
      "p2",
    );
    expect(legalKeys(forced).size).toBe(9);
    expect(statusText("p2", forced, "playing", false, "friend")).toBe("Your turn, top right board");
  });
});

describe("super tic tac toe view: vs Friend", () => {
  it("shows the whole grid in both seats, the top one turned, and starts on seat 1", async () => {
    await play("friend");
    expect(app?.host.querySelector("[data-seat='p2'] .duo-face--p2 .sttt")).not.toBeNull();
    expect(app?.host.querySelector("[data-seat='p1'] .duo-face--p1 .sttt")).not.toBeNull();
    expect(app?.host.querySelectorAll("[data-testid^='sttt-board-p1-cell-']")).toHaveLength(81);
    expect(q("sttt-p1")?.dataset.enabled).toBe("true");
    expect(q("sttt-p2")?.dataset.enabled).toBe("false");
    expect(q("sttt-status-p1")?.textContent).toContain("Your turn");
    expect(q("sttt-status-p2")?.textContent).toContain("Their turn");
    // Free choice at the start: every board is framed.
    expect(
      app?.host.querySelectorAll("[data-testid^='sttt-board-p1-board-'] .sttt-frame"),
    ).toHaveLength(9);
  });

  it("shows a raised ghost with the cell name while the finger is down, then places on release", async () => {
    await play("friend");
    const a = at(4, 0);
    fire("p1", "pointerdown", a.x, a.y);
    await settle();
    expect(q("sttt-callout-p1")?.textContent).toContain("centre board, top left");
    expect(q("sttt-callout-p1")?.dataset.legal).toBe("true");
    expect(q("sttt-board-p1-aim")).not.toBeNull();
    const b = at(4, 8);
    fire("p1", "pointermove", b.x, b.y);
    await settle();
    expect(q("sttt-callout-p1")?.textContent).toContain("centre board, bottom right");
    fire("p1", "pointerup", b.x, b.y);
    await settle();
    expect(q("sttt-callout-p1")).toBeNull();
    expect(markOf("p1", 4, 8)).toBe("p1");
    expect(markOf("p2", 4, 8)).toBe("p1");
    expect(markOf("p1", 4, 0)).toBe("empty");
    expect(q("sttt-p2")?.dataset.enabled).toBe("true");
    expect(q("sttt-p1")?.dataset.enabled).toBe("false");
  });

  it("sends the rival to the board of the cell, lights it, and takes the top seat's mirrored touch", async () => {
    await play("friend");
    place("p1", [0, 5], [0, 5]);
    await settle();
    expect(q("sttt-p2")?.dataset.forced).toBe("5");
    expect(q("sttt-status-p2")?.textContent).toContain("right board");
    expect(q("sttt-board-p2-board-5")?.dataset.forced).toBe("true");
    expect(q("sttt-board-p2-board-4")?.dataset.forced).toBe("false");
    place("p2", [5, 2], [5, 2]);
    await settle();
    expect(markOf("p1", 5, 2)).toBe("p2");
    expect(markOf("p2", 5, 2)).toBe("p2");
    expect(q("sttt-p1")?.dataset.forced).toBe("2");
  });

  it("cancels with no move when the finger lifts over a board it may not play or off the grid", async () => {
    await play("friend");
    place("p1", [0, 5], [0, 5]);
    await settle();
    const wrong = at(0, 1);
    fire("p2", "pointerdown", wrong.x, wrong.y);
    await settle();
    expect(q("sttt-callout-p2")?.dataset.legal).toBe("false");
    expect(q("sttt-callout-p2")?.textContent).toContain("Not here");
    fire("p2", "pointerup", wrong.x, wrong.y);
    await settle();
    expect(q("sttt-p2")?.dataset.moves).toBe("1");
    const ok = at(5, 0);
    fire("p2", "pointerdown", ok.x, ok.y);
    fire("p2", "pointermove", layout.left - 20, layout.top + 20);
    fire("p2", "pointerup", layout.left - 20, layout.top + 20);
    await settle();
    expect(q("sttt-p2")?.dataset.moves).toBe("1");
    expect(q("sttt-callout-p2")).toBeNull();
  });

  it("ignores a second finger and a finger on the waiting seat", async () => {
    await play("friend");
    const a = at(0, 0);
    const b = at(8, 8);
    fire("p1", "pointerdown", a.x, a.y, 1);
    fire("p1", "pointerdown", b.x, b.y, 2);
    fire("p1", "pointerup", b.x, b.y, 2);
    await settle();
    expect(q("sttt-p1")?.dataset.moves).toBe("0");
    fire("p1", "pointerup", a.x, a.y, 1);
    await settle();
    expect(q("sttt-p1")?.dataset.moves).toBe("1");
    expect(markOf("p1", 0, 0)).toBe("p1");
    fire("p1", "pointerdown", b.x, b.y, 3);
    fire("p1", "pointerup", b.x, b.y, 3);
    await settle();
    expect(q("sttt-p1")?.dataset.moves).toBe("1");
  });

  it("offers a keyboard button for every legal cell and plays the sound and haptic", async () => {
    await play("friend");
    click(q("sttt-cell-p1-3-7"));
    await settle();
    expect(markOf("p1", 3, 7)).toBe("p1");
    expect(q("sttt-cell-p1-7-0")).toBeNull();
    expect(q("sttt-cell-p2-7-0")).not.toBeNull();
    expect(q("sttt-cell-p2-6-0")).toBeNull();
    expect(app?.audioPlayed).toContain("tap");
    expect(app?.buzzed.some((b) => b.startsWith("impact"))).toBe(true);
  });

  it("plays a whole round to the result: marks, won boards and the end of the round", async () => {
    await play("friend", null, { reduced: true });
    for (let turn = 0; turn < 90 && q("match")?.dataset.phase === "playing"; turn += 1) {
      const seat = q("sttt-p1")?.dataset.enabled === "true" ? "p1" : "p2";
      const buttons = [
        ...(app?.host.querySelectorAll<HTMLElement>(`[data-testid^='sttt-cell-${seat}-']`) ?? []),
      ];
      const pick = buttons[(turn * 5 + 3) % buttons.length];
      if (!pick) break;
      click(pick);
      await settle();
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    const decided = app?.host.querySelectorAll(
      "[data-testid^='sttt-board-p1-board-']:not([data-owner='open'])",
    );
    expect((decided?.length ?? 0) > 0).toBe(true);
    expect(q("sttt-p1")?.dataset.enabled).toBe("false");
    expect(q("sttt-p2")?.dataset.enabled).toBe("false");
  });
});

describe("super tic tac toe view: board art", () => {
  it("draws a big mark on a won board, a flat tile on a drawn one, and the sweep over a won line", () => {
    const view = {
      ...fresh(),
      owners: ["p1", "p1", "p1", "none", null, null, null, null, null] as const,
      line: [0, 1, 2] as const,
      winner: "p1" as const,
      forced: null,
    };
    const host = document.createElement("div");
    document.body.append(host);
    render(<SuperBoard layout={layout} view={view} seat="p1" aim={null} testId="art" />, host);
    expect(host.querySelectorAll(".sttt-big")).toHaveLength(3);
    expect(host.querySelectorAll(".sttt-flat")).toHaveLength(1);
    expect(host.querySelector("[data-testid='art-sweep']")).not.toBeNull();
    expect(host.querySelector(".sttt-frame")).toBeNull();
    render(null, host);
  });
});

describe("super tic tac toe view: vs Bot", () => {
  it("takes no touches in the top seat and lets the bot answer through the core", async () => {
    await play("bot", 2);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("sttt-status-p2")?.textContent).toContain("Their turn");
    place("p1", [4, 4], [4, 4]);
    await settle();
    expect(q("sttt-p1")?.dataset.moves).toBe("1");
    expect(q("sttt-status-p2")?.textContent).toContain("Bot is thinking");
    expect(q("sttt-cell-p2-4-0")).toBeNull();
    runFrames(120);
    await settle();
    expect(q("sttt-p1")?.dataset.moves).toBe("2");
    expect(q("sttt-p1")?.dataset.enabled).toBe("true");
    const bot = Array.from({ length: 9 }, (_, cell) => markOf("p1", 4, cell)).filter(
      (m) => m === "p2",
    );
    expect(bot).toHaveLength(1);
    // The player's first mark was in the centre cell of the centre board: the bot had to answer there.
    expect(q("sttt-p1")?.dataset.turn).toBe("p1");
  });

  it("draws the bot seat without taking its touches", async () => {
    await play("bot", 3);
    const a = at(2, 2);
    fire("p2", "pointerdown", a.x, a.y);
    fire("p2", "pointerup", a.x, a.y);
    await settle();
    expect(q("sttt-p1")?.dataset.moves).toBe("0");
  });
});

describe("super tic tac toe view: reduced motion", () => {
  it("stops the mark animations", async () => {
    await play("friend", null, { reduced: true });
    expect(q("sttt-p1")?.classList.contains("sttt--still")).toBe(true);
    expect(q("sttt-p2")?.classList.contains("sttt--still")).toBe(true);
  });
});
