import { createRng } from "@web-games/kit";
import { core as dotsAndBoxesCore } from "@web-games/two-player-core/games/84-dots-and-boxes";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, click as rawClick, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { statusText } from "./DotsSeat";
import { game } from "./index";
import {
  BOX_COUNT,
  boxLines,
  dotsLayout,
  LINE_COUNT,
  lineEnds,
  lineMid,
  nearestLine,
} from "./layout";

const entry: GameEntry = {
  id: 84,
  slug: "dots-and-boxes",
  name: "Dots and Boxes",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 2,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

/** Display frames and input run inside act(): Preact flushes state and effects on exit, so no assertion races a post-paint timer. */
const runFrames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
const click = (el: Element | null | undefined): void => {
  void act(() => {
    rawClick(el);
  });
};

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const count = (selector: string): number => app?.host.querySelectorAll(selector).length ?? 0;
const layout = dotsLayout({ width: 390, height: 380 });

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: Parameters<typeof mountApp>[0] = {},
) => {
  app = await mountApp({ games: [entry], ...options });
  app.services.router.push("play", { slug: "dots-and-boxes", mode, level, seed: 7 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  runFrames(200);
  await settle();
  return app;
};

/** happy-dom has no layout: give the seat's zone the real seat size so its touches mirror. */
const fire = (seat: "p1" | "p2", type: string, x: number, y: number, id = 1): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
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
/** Where a seat's own-frame point lands on the screen (the top zone is turned half a turn). */
const onScreen = (seat: "p1" | "p2", p: { x: number; y: number }): [number, number] =>
  seat === "p1" ? [p.x, p.y] : [layout.width - p.x, layout.height - p.y];

/** A press at `from`, a slide to `to` and a lift, in the seat's own frame. */
const drag = (
  seat: "p1" | "p2",
  from: { x: number; y: number },
  to: { x: number; y: number },
): void => {
  fire(seat, "pointerdown", ...onScreen(seat, from));
  fire(seat, "pointermove", ...onScreen(seat, to));
  fire(seat, "pointerup", ...onScreen(seat, to));
};

/** A point 6 px off the middle of a line, as a finger would land. */
const near = (line: number): { x: number; y: number } => {
  const mid = lineMid(layout, line);
  return { x: mid.x + 3, y: mid.y + 4 };
};

const choose = (seat: "p1" | "p2", line: number): void => {
  click(q(`dab-pick-${seat}-${line}`));
};

describe("84 Dots and Boxes view: layout", () => {
  it("matches the core's 60 lines and the four lines around each box", () => {
    let state = dotsAndBoxesCore.init({
      seed: 1,
      options: {},
      rng: createRng(1),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    expect(state.lines).toHaveLength(LINE_COUNT);
    expect(state.owners).toHaveLength(BOX_COUNT);
    // Drawing the four lines of every box one by one completes exactly that box in the core.
    for (const box of [0, 12, 24]) {
      const sides = boxLines(box);
      expect(new Set(sides).size).toBe(4);
      for (const line of sides) {
        state = dotsAndBoxesCore.apply(state, state.turn, { line }, { rng: createRng(0) });
      }
      expect(state.owners[box]).not.toBeNull();
    }
  });

  it("picks the nearest open line within reach and nothing outside it", () => {
    const open = (line: number): boolean => line !== 7;
    expect(nearestLine(layout, near(3), open)).toBe(3);
    expect(nearestLine(layout, near(40), open)).toBe(40);
    // The middle of a drawn line is further than reach from every open one.
    expect(nearestLine(layout, lineMid(layout, 7), open)).toBeNull();
    expect(nearestLine(layout, { x: 2, y: 2 }, open)).toBeNull();
    const [a, b] = lineEnds(layout, 0);
    expect(b.x - a.x).toBe(layout.spacing);
  });
});

describe("84 Dots and Boxes view: vs Friend", () => {
  it("keeps the shell's seat measure clean: no inner element answers to data-seat", async () => {
    await play("friend");
    for (const seat of ["p1", "p2"]) {
      const first = app?.host.querySelector(`[data-seat='${seat}']`);
      expect(first?.classList.contains("duo-seat")).toBe(true);
    }
    expect(app?.host.querySelectorAll(".duo-zone [data-seat]").length).toBe(0);
  });

  it("draws the grid in both seats, the top one turned, and starts on seat 1", async () => {
    await play("friend");
    expect(app?.host.querySelector("[data-seat='p2'] .duo-face--p2 .dab-board")).not.toBeNull();
    expect(app?.host.querySelector("[data-seat='p1'] .duo-face--p1 .dab-board")).not.toBeNull();
    expect(count("[data-testid='dab-board-p1'] .dab-dot")).toBe(36);
    expect(q("dab-p1")?.dataset.enabled).toBe("true");
    expect(q("dab-p2")?.dataset.enabled).toBe("false");
    expect(q("dab-status-p1")?.textContent).toContain("Your move");
    expect(q("dab-status-p2")?.textContent).toContain("Red's turn");
    expect(count("[data-testid^='dab-pick-p2-']")).toBe(0);
  });

  it("previews the nearest line on press and slide, and draws the one under the lifted finger", async () => {
    await play("friend");
    fire("p1", "pointerdown", ...onScreen("p1", near(3)));
    await settle();
    expect(q("dab-preview-p1")?.dataset.line).toBe("3");
    fire("p1", "pointermove", ...onScreen("p1", near(4)));
    await settle();
    expect(q("dab-preview-p1")?.dataset.line).toBe("4");
    fire("p1", "pointerup", ...onScreen("p1", near(4)));
    await settle();
    expect(q("dab-preview-p1")).toBeNull();
    expect(q("dab-p1")?.dataset.drawn).toBe("1");
    expect(q("dab-line-p1-4-drawn")?.dataset.drawer).toBe("p1");
    expect(q("dab-line-p2-4-drawn")?.dataset.drawer).toBe("p1");
    expect(q("dab-p2")?.dataset.enabled).toBe("true");
    expect(app?.audioPlayed).toContain("tap");
  });

  it("takes the mirrored touches of the top seat", async () => {
    await play("friend");
    drag("p1", near(0), near(0));
    await settle();
    drag("p2", near(32), near(32));
    await settle();
    expect(q("dab-line-p1-0-drawn")?.dataset.drawer).toBe("p1");
    expect(q("dab-line-p1-32-drawn")?.dataset.drawer).toBe("p2");
    expect(q("dab-p1")?.dataset.drawn).toBe("2");
  });

  it("cancels when the finger lifts away from every open line or the second finger lifts", async () => {
    await play("friend");
    drag("p1", near(3), { x: 5, y: 5 });
    await settle();
    expect(q("dab-p1")?.dataset.drawn).toBe("0");
    fire("p1", "pointerdown", ...onScreen("p1", near(3)), 1);
    fire("p1", "pointerdown", ...onScreen("p1", near(9)), 2);
    fire("p1", "pointerup", ...onScreen("p1", near(9)), 2);
    await settle();
    expect(q("dab-p1")?.dataset.drawn).toBe("0");
    fire("p1", "pointerup", ...onScreen("p1", near(3)), 1);
    await settle();
    expect(q("dab-p1")?.dataset.drawn).toBe("1");
  });

  it("offers keyboard buttons for every open line and drops a line once drawn", async () => {
    await play("friend");
    expect(count("[data-testid^='dab-pick-p1-']")).toBe(60);
    choose("p1", 10);
    await settle();
    expect(q("dab-pick-p1-10")).toBeNull();
    expect(count("[data-testid^='dab-pick-p2-']")).toBe(59);
  });

  it("marks a three-sided box, then gives the box and another go to the seat that closes it", async () => {
    await play("friend");
    choose("p1", 0);
    await settle();
    choose("p2", 5);
    await settle();
    choose("p1", 30);
    await settle();
    expect(q("dab-box-p1-0")?.dataset.sides).toBe("3");
    expect(count("[data-testid='dab-notch-p1-0']")).toBe(1);
    choose("p2", 10);
    await settle();
    choose("p1", 31);
    await settle();
    expect(q("dab-box-p1-0")?.dataset.owner).toBe("p1");
    expect(q("dab-box-p2-0")?.dataset.owner).toBe("p1");
    expect(count("[data-testid='dab-notch-p1-0']")).toBe(0);
    expect(q("dab-score-p1-p1")?.textContent).toBe("1");
    expect(q("dab-score-p2-p1")?.textContent).toBe("1");
    expect(q("dab-p1")?.dataset.enabled).toBe("true");
    expect(q("dab-status-p1")?.textContent).toContain("Go again");
    expect(app?.audioPlayed).toContain("score");
  });

  it("plays a whole round through taps and names the winner in both seats", async () => {
    await play("friend");
    for (let i = 0; i < LINE_COUNT; i += 1) {
      const seat = q("dab-p1")?.dataset.enabled === "true" ? "p1" : "p2";
      const next = app?.host.querySelector<HTMLElement>(`[data-testid^='dab-pick-${seat}-']`);
      click(next);
      await settle();
    }
    expect(q("dab-p1")?.dataset.drawn).toBe("60");
    expect(q("match")?.dataset.phase).not.toBe("playing");
    const p1 = Number(q("dab-score-p1-p1")?.textContent);
    const p2 = Number(q("dab-score-p1-p2")?.textContent);
    expect(p1 + p2).toBe(25);
    const winner = p1 > p2 ? "p1" : "p2";
    expect(q(`dab-status-${winner}`)?.textContent).toContain("Blue wins");
    expect(q(`dab-status-${winner === "p1" ? "p2" : "p1"}`)?.textContent).toContain("Blue wins");
  });
});

describe("84 Dots and Boxes view: vs Bot", () => {
  it("shuts the bot seat's touches and lets the bot answer through the core", async () => {
    await play("bot", 2);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    drag("p2", near(1), near(1));
    await settle();
    expect(q("dab-p1")?.dataset.drawn).toBe("0");
    drag("p1", near(20), near(20));
    await settle();
    expect(q("dab-p1")?.dataset.drawn).toBe("1");
    expect(q("dab-status-p2")?.textContent).toContain("Thinking");
    runFrames(150);
    await settle();
    expect(q("dab-p1")?.dataset.drawn).toBe("2");
    expect(q("dab-p1")?.dataset.enabled).toBe("true");
    expect(count("[data-testid^='dab-pick-p2-']")).toBe(0);
  });
});

describe("84 Dots and Boxes view: motion and text", () => {
  it("draws lines and boxes without animation when motion is reduced", async () => {
    await play("friend", null, { systemReducedMotion: () => true });
    choose("p1", 0);
    await settle();
    expect(q("dab-p1")?.dataset.drawn).toBe("1");
    expect(count(".dab-line--fresh")).toBe(0);
    expect(count(".dab-claim")).toBe(0);
  });

  it("names waiting, thinking and winning states", () => {
    const view = { turn: "p1", winner: null, completed: [] } as never;
    const base = { seat: "p1", view, phase: "playing", isBot: false, mode: "bot" } as const;
    expect(statusText(base)).toBe("Your move");
    expect(statusText({ ...base, seat: "p2" })).toBe("Your turn");
    expect(statusText({ ...base, phase: "countdown" })).toBe("Get ready");
    expect(statusText({ ...base, view: { ...(view as object), completed: [3] } as never })).toBe(
      "Go again",
    );
    expect(statusText({ ...base, view: { ...(view as object), winner: "p2" } as never })).toBe(
      "Bot wins",
    );
  });
});
