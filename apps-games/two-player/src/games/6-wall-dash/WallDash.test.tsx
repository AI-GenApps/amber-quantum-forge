import { core as wallDashCore } from "@web-games/two-player-core/games/6-wall-dash";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, click as press, settle as rawSettle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import {
  ANCHORS,
  anchorAt,
  centreOf,
  flipAnchor,
  flipCell,
  LIFT,
  SIZE,
  wallBox,
  wallClashes,
  wallLayout,
} from "./layout";

const entry: GameEntry = {
  id: 6,
  slug: "wall-dash",
  name: "Wall Dash",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 2,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;

/** Input, frames and waits run inside act(): Preact flushes state and effects on exit, so no assertion races a post-paint effect. */
const settle = (): Promise<void> => act(async () => rawSettle());
const frames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const layout = wallLayout({ width: 390, height: 380 });
/** SVG elements have no click(): send the event a finger lift would. */
const click = (el: Element | null | undefined): void => {
  if (!el) throw new Error("element not found");
  void act(() => {
    if (el instanceof HTMLButtonElement) press(el);
    else el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};
const startCell = { p1: 45, p2: 3 };

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "wall-dash", mode, level, seed: 5 });
  await settle();
  await settle();
  frames(200);
  await settle();
  return app;
};

const sizeZone = (seat: "p1" | "p2"): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
};
const fire = (seat: "p1" | "p2", type: string, x: number, y: number, id = 1): void => {
  sizeZone(seat);
  void act(() => {
    q(`zone-${seat}`)?.dispatchEvent(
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

/** The screen point whose ghost wall lands on the shown anchor, in the seat's frame. */
const fingerFor = (row: number, col: number, orient: "flat" | "upright") => {
  const c = centreOf(wallBox(layout, orient, { row, col }));
  return { x: c.x, y: c.y + LIFT };
};
/** Press, slide and lift over a shown anchor. The test zone is empty, so seat 2 sends mirrored points. */
const dragWall = (seat: "p1" | "p2", row: number, col: number, orient: "flat" | "upright") => {
  const f = fingerFor(row, col, orient);
  const at = (): [number, number] =>
    seat === "p1" ? [f.x, f.y] : [layout.width - f.x, layout.height - f.y];
  fire(seat, "pointerdown", ...at());
  fire(seat, "pointermove", ...at());
  fire(seat, "pointerup", ...at());
};
const chooseWall = async (seat: "p1" | "p2", orient: "flat" | "upright" = "flat") => {
  click(q(`wd-mode-${seat}-wall`));
  await settle();
  click(q(`wd-orient-${seat}-${orient}`));
  await settle();
};
const wallsOn = (seat: "p1" | "p2"): number =>
  app?.host.querySelectorAll(`[data-testid='wd-board-${seat}'] .wd-wall`).length ?? 0;

describe("wall dash view: layout", () => {
  it("maps anchors and cells back and forth for both seats", () => {
    expect(SIZE).toBe(7);
    expect(ANCHORS).toBe(6);
    expect(flipAnchor("p2", flipAnchor("p2", { row: 1, col: 4 }))).toEqual({ row: 1, col: 4 });
    expect(flipAnchor("p2", { row: 0, col: 0 })).toEqual({ row: 5, col: 5 });
    expect(flipCell("p2", { x: 3, y: 6 })).toEqual({ x: 3, y: 0 });
    for (const orient of ["flat", "upright"] as const) {
      for (let row = 0; row < ANCHORS; row += 1) {
        for (let col = 0; col < ANCHORS; col += 1) {
          expect(anchorAt(layout, fingerFor(row, col, orient))).toEqual({ row, col });
        }
      }
    }
  });

  it("starts the core's pawns where the view draws them", () => {
    const state = wallDashCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    expect(state.pawns).toEqual(startCell);
  });

  it("knows which walls clash", () => {
    const walls = [{ orient: "flat" as const, row: 2, col: 2, seat: "p1" as const }];
    expect(wallClashes(walls, "upright", 2, 2)).toBe(true);
    expect(wallClashes(walls, "flat", 2, 3)).toBe(true);
    expect(wallClashes(walls, "flat", 2, 4)).toBe(false);
    expect(wallClashes(walls, "upright", 3, 3)).toBe(false);
    const upright = [{ orient: "upright" as const, row: 2, col: 2, seat: "p2" as const }];
    expect(wallClashes(upright, "upright", 1, 2)).toBe(true);
    expect(wallClashes(upright, "upright", 0, 2)).toBe(false);
    expect(wallClashes(upright, "flat", 2, 2)).toBe(true);
  });
});

describe("wall dash view: vs Friend", () => {
  it("draws the board in both seats, the top seat turned, and lets seat 1 start", async () => {
    await play("friend");
    expect(q("wd-board-p1")).not.toBeNull();
    expect(q("wd-board-p2")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='wd-p2']"),
    ).not.toBeNull();
    expect(q("wd-p1")?.dataset.enabled).toBe("true");
    expect(q("wd-p2")?.dataset.enabled).toBe("false");
    // Each seat's own pawn starts at the bottom of its own copy of the board.
    const bottom = (seat: "p1" | "p2") =>
      Number(
        q(`wd-board-${seat}-pawn-${seat}`)
          ?.getAttribute("style")
          ?.match(/, ([\d.]+)px/)?.[1],
      );
    expect(bottom("p1")).toBeGreaterThan(layout.boardTop + 5 * layout.pitch - 1);
    expect(bottom("p2")).toBeGreaterThan(layout.boardTop + 5 * layout.pitch - 1);
  });

  it("rings the cells the pawn can step to and moves it on a tap", async () => {
    await play("friend");
    expect(app?.host.querySelectorAll("[data-testid^='wd-board-p1-step-']")).toHaveLength(3);
    expect(q("wd-board-p2-step-3")).toBeNull();
    click(q("wd-board-p1-step-38"));
    await settle();
    expect(q("wd-p1")?.dataset.turns).toBe("1");
    expect(q("wd-p2")?.dataset.enabled).toBe("true");
    expect(q("wd-p1")?.dataset.enabled).toBe("false");
    expect(app?.host.querySelectorAll("[data-testid^='wd-board-p2-step-']")).toHaveLength(3);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("slides a wall to its anchor, places it on lift and hands the turn over", async () => {
    await play("friend");
    await chooseWall("p1");
    const f = fingerFor(2, 2, "flat");
    fire("p1", "pointerdown", f.x, f.y);
    await settle();
    expect(q("wd-board-p1-ghost")?.dataset.legal).toBe("true");
    expect(q("wd-board-p1-ghost")?.dataset.orient).toBe("flat");
    fire("p1", "pointerup", f.x, f.y);
    await settle();
    expect(q("wd-board-p1-ghost")).toBeNull();
    expect(wallsOn("p1")).toBe(1);
    expect(wallsOn("p2")).toBe(1);
    expect(q("wd-board-p2-wall-flat-2-2")?.dataset.by).toBe("p1");
    expect(q("wd-walls-p1")?.dataset.left).toBe("6");
    expect(q("wd-p2")?.dataset.enabled).toBe("true");
    expect(q("wd-p1")?.dataset.mode).toBe("step");
  });

  it("takes the mirrored touches of the top seat", async () => {
    await play("friend");
    click(q("wd-board-p1-step-38"));
    await settle();
    await chooseWall("p2", "upright");
    dragWall("p2", 0, 1, "upright");
    await settle();
    // Seat 2's shown anchor (0, 1) is the core anchor (5, 4), and both boards agree.
    expect(q("wd-board-p2-wall-upright-5-4")).not.toBeNull();
    expect(q("wd-board-p1-wall-upright-5-4")?.dataset.by).toBe("p2");
    expect(q("wd-p1")?.dataset.enabled).toBe("true");
  });

  it("refuses a wall that overlaps another and says why", async () => {
    await play("friend");
    await chooseWall("p1");
    dragWall("p1", 2, 2, "flat");
    await settle();
    await chooseWall("p2");
    // Seat 2's shown (3, 3) is core (2, 2): the same spot.
    dragWall("p2", 3, 3, "flat");
    await settle();
    expect(wallsOn("p1")).toBe(1);
    expect(q("wd-status-p2")?.textContent).toContain("Walls cannot overlap");
    expect(q("wd-p2")?.dataset.enabled).toBe("true");
  });

  it("shows a red ghost for a refused spot", async () => {
    await play("friend");
    await chooseWall("p1");
    dragWall("p1", 2, 2, "flat");
    await settle();
    await chooseWall("p2");
    const f = fingerFor(3, 3, "flat");
    fire("p2", "pointerdown", layout.width - f.x, layout.height - f.y);
    await settle();
    expect(q("wd-board-p2-ghost")?.dataset.legal).toBe("false");
    fire("p2", "pointercancel", layout.width - f.x, layout.height - f.y);
    await settle();
    expect(q("wd-board-p2-ghost")).toBeNull();
  });

  it("cancels the wall when the finger slides off the board", async () => {
    await play("friend");
    await chooseWall("p1");
    const f = fingerFor(2, 2, "flat");
    fire("p1", "pointerdown", f.x, f.y);
    fire("p1", "pointermove", f.x, 2);
    await settle();
    expect(q("wd-board-p1-ghost")).toBeNull();
    fire("p1", "pointerup", f.x, 2);
    await settle();
    expect(wallsOn("p1")).toBe(0);
    expect(q("wd-p1")?.dataset.enabled).toBe("true");
  });

  it("ignores a second finger", async () => {
    await play("friend");
    await chooseWall("p1");
    const a = fingerFor(1, 1, "flat");
    const b = fingerFor(4, 4, "flat");
    fire("p1", "pointerdown", a.x, a.y, 1);
    fire("p1", "pointerdown", b.x, b.y, 2);
    fire("p1", "pointerup", b.x, b.y, 2);
    await settle();
    expect(wallsOn("p1")).toBe(0);
    fire("p1", "pointerup", a.x, a.y, 1);
    await settle();
    expect(q("wd-board-p1-wall-flat-1-1")).not.toBeNull();
  });

  it("locks the waiting seat out of steps, walls and the switch", async () => {
    await play("friend");
    expect((q("wd-mode-p2-wall") as HTMLButtonElement).disabled).toBe(true);
    dragWall("p2", 2, 2, "flat");
    await settle();
    expect(wallsOn("p1")).toBe(0);
  });

  it("ends the round when a pawn reaches the goal row", async () => {
    await play("friend");
    // Seat 1 walks straight up the middle column while seat 2 sidesteps and walks down.
    const column = [38, 31, 24, 17, 10, 3];
    const down = [2, 9, 16, 23, 30];
    for (let i = 0; i < 5; i += 1) {
      click(q(`wd-board-p1-step-${column[i]}`));
      await settle();
      click(q(`wd-board-p2-step-${down[i]}`));
      await settle();
    }
    click(q("wd-board-p1-step-3"));
    await settle();
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("wd-status-p1")?.textContent).toContain("Goal reached!");
  });
});

describe("wall dash view: vs Bot", () => {
  it("lets the bot answer through the core after the player's step", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    click(q("wd-board-p1-step-38"));
    await settle();
    expect(q("wd-p1")?.dataset.turns).toBe("1");
    expect(q("wd-p2")?.textContent).toContain("Thinking");
    frames(120);
    await settle();
    expect(q("wd-p1")?.dataset.turns).toBe("2");
    expect(q("wd-p1")?.dataset.enabled).toBe("true");
  });

  it("plays at every level", async () => {
    for (const level of [1, 2, 3] as const) {
      await play("bot", level);
      click(q("wd-board-p1-step-38"));
      await settle();
      frames(160);
      await settle();
      expect(q("wd-p1")?.dataset.turns).toBe("2");
      document.body.replaceChildren();
    }
  });

  it("takes no touches for the bot's seat", async () => {
    await play("bot", 3);
    expect((q("wd-mode-p2-wall") as HTMLButtonElement).disabled).toBe(true);
    dragWall("p2", 2, 2, "flat");
    await settle();
    expect(wallsOn("p1")).toBe(0);
  });
});

describe("wall dash view: reduced motion", () => {
  it("places walls without the slide-in", async () => {
    await play("friend", null, true);
    await chooseWall("p1");
    dragWall("p1", 2, 2, "flat");
    await settle();
    expect(wallsOn("p1")).toBe(1);
    expect(app?.host.querySelector(".wd-wall--new")).toBeNull();
    expect(q("wd-p1")?.className).toContain("wd--still");
  });

  it("slides new walls in when motion is allowed", async () => {
    await play("friend");
    await chooseWall("p1");
    dragWall("p1", 2, 2, "flat");
    await settle();
    expect(app?.host.querySelector(".wd-wall--new")).not.toBeNull();
  });
});
