import { core as bubbleNimCore } from "@web-games/two-player-core/games/55-bubble-nim";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import {
  bubbleAt,
  bubbleCentre,
  COLUMNS,
  columnNear,
  leftRow,
  nimLayout,
  pendingRun,
  ROWS,
} from "./geometry";
import { game } from "./index";

const entry: GameEntry = {
  id: 55,
  slug: "bubble-nim",
  name: "Bubble Nim",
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
const layout = nimLayout({ width: 390, height: 380 });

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
  void act(() => router.push("play", { slug: "bubble-nim", mode, level, seed: 5 }));
  await settle();
  await settle();
  frames(app, 200);
  await settle();
  return app;
};

/** happy-dom has no layout: give the seat's zone the real seat size so its touches mirror. */
const fire = (
  seat: "p1" | "p2",
  type: string,
  row: number,
  column: number,
  dy = 0,
  id = 1,
): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
  const c = bubbleCentre(layout, row, column);
  const [x, y] = seat === "p1" ? [c.x, c.y + dy] : [layout.width - c.x, layout.height - c.y - dy];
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
/** Press at (row, from), slide to column `to` (same row, `dy` pixels off the centre line), lift. */
const slide = async (
  seat: "p1" | "p2",
  row: number,
  from: number,
  to: number,
  dy = 0,
): Promise<void> => {
  fire(seat, "pointerdown", row, from);
  fire(seat, "pointermove", row, to, dy);
  fire(seat, "pointerup", row, to, dy);
  await settle();
};
const pressed = (seat: "p1" | "p2", row: number): string =>
  Array.from(
    { length: COLUMNS },
    (_, column) => q(`bn-board-${seat}-b-${row}-${column}`)?.dataset.pressed === "true",
  )
    .map((down) => (down ? "x" : "."))
    .join("");

describe("bubble nim view: geometry", () => {
  it("matches the core's 6 by 6 sheet and maps fingers back to bubbles", () => {
    const state = bubbleNimCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    expect(state.pressed).toHaveLength(ROWS * COLUMNS);
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        expect(bubbleAt(layout, bubbleCentre(layout, row, column))).toEqual({ row, column });
      }
    }
    expect(bubbleAt(layout, { x: layout.left - 2, y: layout.sheetTop + 10 })).toBeNull();
    expect(columnNear(layout, -50)).toBe(0);
    expect(columnNear(layout, 900)).toBe(COLUMNS - 1);
    expect(leftRow(layout, 2, bubbleCentre(layout, 2, 0).y + layout.cell * 0.9)).toBe(false);
    expect(leftRow(layout, 2, bubbleCentre(layout, 2, 0).y + layout.cell * 1.1)).toBe(true);
    expect(leftRow(layout, 5, layout.sheetTop + ROWS * layout.cell + 2)).toBe(true);
  });

  it("stops a slide before the first pressed bubble", () => {
    const flags = Array.from({ length: ROWS * COLUMNS }, () => false);
    flags[3 * COLUMNS + 2] = true;
    expect(pendingRun(flags, 3, 0, 5)).toEqual({ from: 0, to: 1 });
    expect(pendingRun(flags, 3, 5, 0)).toEqual({ from: 3, to: 5 });
    expect(pendingRun(flags, 3, 4, 4)).toEqual({ from: 4, to: 4 });
    expect(pendingRun(flags, 0, 2, 5)).toEqual({ from: 2, to: 5 });
  });
});

describe("bubble nim view: vs Friend", () => {
  it("keeps the shell's seat attribute off its own drawing, so the seat regions measure right", async () => {
    await play("friend");
    expect(app?.host.querySelectorAll(".duo-face [data-seat]")).toHaveLength(0);
  });

  it("shows the sheet in both seats, the top seat turned, and starts on seat 1", async () => {
    await play("friend");
    expect(q("bn-board-p1")).not.toBeNull();
    expect(q("bn-board-p2")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bn-p2']"),
    ).not.toBeNull();
    expect(q("bn-p1")?.dataset.enabled).toBe("true");
    expect(q("bn-p2")?.dataset.enabled).toBe("false");
    expect(q("bn-left-p1")?.textContent).toBe("36 left");
    expect(app?.host.querySelectorAll("[data-testid^='bn-board-p1-b-']")).toHaveLength(36);
  });

  it("presses a single bubble on a quick tap and hands the turn over", async () => {
    await play("friend");
    await slide("p1", 2, 3, 3);
    expect(pressed("p1", 2)).toBe("...x..");
    expect(pressed("p2", 2)).toBe("...x..");
    expect(q("bn-p1")?.dataset.left).toBe("35");
    expect(q("bn-p2")?.dataset.enabled).toBe("true");
    expect(q("bn-p1")?.dataset.enabled).toBe("false");
  });

  it("lights the run while sliding and presses it when the finger lifts", async () => {
    await play("friend");
    fire("p1", "pointerdown", 1, 1);
    fire("p1", "pointermove", 1, 4);
    await settle();
    const lit = (): number =>
      app?.host.querySelectorAll("[data-testid^='bn-board-p1-b-'][data-lit='true']").length ?? 0;
    expect(lit()).toBe(4);
    expect(q("bn-board-p1-b-1-2")?.dataset.lit).toBe("true");
    fire("p1", "pointerup", 1, 4);
    await settle();
    expect(lit()).toBe(0);
    expect(pressed("p1", 1)).toBe(".xxxx.");
    expect(q("bn-left-p1")?.textContent).toBe("32 left");
  });

  it("slides to the left as well", async () => {
    await play("friend");
    await slide("p1", 0, 4, 1);
    expect(pressed("p1", 0)).toBe(".xxxx.");
  });

  it("cannot build a run across a pressed bubble", async () => {
    await play("friend");
    await slide("p1", 3, 2, 2);
    await slide("p2", 3, 0, 5);
    expect(pressed("p1", 3)).toBe("xxx...");
    expect(q("bn-left-p1")?.textContent).toBe("33 left");
    expect(q("bn-p1")?.dataset.enabled).toBe("true");
  });

  it("cancels when the finger slides more than half a bubble out of the row", async () => {
    await play("friend");
    await slide("p1", 2, 0, 3, layout.cell * 1.2);
    expect(q("bn-left-p1")?.textContent).toBe("36 left");
    expect(app?.host.querySelectorAll("[data-lit='true']")).toHaveLength(0);
    await slide("p1", 2, 0, 3, layout.cell * 0.9);
    expect(pressed("p1", 2)).toBe("xxxx..");
  });

  it("ignores a press on a bubble that is already down and a second finger", async () => {
    await play("friend");
    await slide("p1", 0, 0, 0);
    await slide("p2", 0, 0, 0);
    expect(q("bn-left-p1")?.textContent).toBe("35 left");
    fire("p1", "pointerdown", 4, 0, 0, 1);
    fire("p1", "pointerdown", 5, 5, 0, 2);
    fire("p1", "pointerup", 5, 5, 0, 2);
    await settle();
    expect(q("bn-left-p1")?.textContent).toBe("35 left");
    fire("p1", "pointerup", 4, 0, 0, 1);
    await settle();
  });

  it("takes the mirrored touches of the top seat", async () => {
    await play("friend");
    await slide("p1", 0, 0, 0);
    await slide("p2", 5, 5, 2);
    expect(pressed("p1", 5)).toBe("..xxxx");
    expect(q("bn-p1")?.dataset.enabled).toBe("true");
  });

  it("offers keyboard buttons for every bubble that is up", async () => {
    await play("friend");
    click(q("bn-btn-p1-4-4"));
    await settle();
    expect(pressed("p2", 4)).toBe("....x.");
    expect(q("bn-btn-p1-4-4")).toBeNull();
  });

  it("plays the sound and haptic for a press", async () => {
    await play("friend");
    await slide("p1", 0, 0, 0);
    expect(app?.audioPlayed).toContain("tap");
    await slide("p2", 1, 0, 2);
    expect(app?.audioPlayed).toContain("score");
  });

  it("ends the round on the last bubble: the seat that pressed it loses", async () => {
    await play("friend");
    for (let row = 0; row < ROWS; row += 1) {
      await slide(row % 2 === 0 ? "p1" : "p2", row, 0, 5);
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("bn-status-p1")?.textContent).toContain("Red wins!");
    expect(q("bn-status-p2")?.textContent).toContain("Blue pressed the last");
    expect(q("bn-left-p1")?.textContent).toBe("0 left");
    expect(q("bn-p1")?.dataset.enabled).toBe("false");
  });
});

describe("bubble nim view: vs Bot", () => {
  it("lets the bot answer through the core after the player's press", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    await slide("p1", 0, 0, 5);
    expect(q("bn-status-p2")?.textContent).toContain("Thinking");
    if (app) frames(app, 200);
    await settle();
    expect(Number(q("bn-p1")?.dataset.left)).toBeLessThan(30);
    expect(q("bn-p1")?.dataset.enabled).toBe("true");
  });

  it("takes no touches for the bot's seat", async () => {
    await play("bot", 3);
    await slide("p2", 0, 0, 5);
    expect(q("bn-left-p1")?.textContent).toBe("36 left");
  });
});

describe("bubble nim view: reduced motion", () => {
  it("pops pressed bubbles when motion is allowed", async () => {
    await play("friend");
    await slide("p1", 0, 0, 2);
    expect(app?.host.querySelectorAll("[data-testid='bn-board-p1'] .bn-pop")).toHaveLength(3);
  });

  it("shows pressed bubbles without the pop when motion is reduced", async () => {
    await play("friend", null, true);
    await slide("p1", 0, 0, 2);
    expect(app?.host.querySelector(".bn-pop")).toBeNull();
    expect(pressed("p1", 0)).toBe("xxx...");
  });
});
