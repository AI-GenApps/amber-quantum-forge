import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  captionFor,
  dashLeft,
  dashReady,
  frameFor,
  isTap,
  panelPath,
  pipsOf,
  secondsLeft,
  stickToSteer,
  toPixel,
  wavePath,
} from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const zone = (seat: Seat): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};
const touch = (
  seat: Seat,
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  x: number,
  y: number,
): void => {
  zone(seat).dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};

const at = (id: string): { x: number; y: number } => ({
  x: Number(q(id)?.dataset.x),
  y: Number(q(id)?.dataset.y),
});

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(111, "RP", {
    slug: "beach-ball",
    name: "Otter Splash",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "beach-ball", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("beach ball view: pool maths", () => {
  it("fits the 100 by 160 pool to the region and keeps lawn past the side walls", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(380 / 160, 5);
    expect(frame.left).toBeLessThan(0);
    expect(frame.top).toBeCloseTo(0, 5);
    expect(toPixel(frame, { x: 50, y: 80 })).toEqual({ x: 195, y: 190 });
    expect(frameFor({ width: 200, height: 380 }).top).toBeLessThan(0);
  });

  it("sends the stick with up as positive y and rounds it", () => {
    expect(stickToSteer({ x: 0.5, y: -1 })).toEqual({ x: 0.5, y: 1 });
    expect(stickToSteer({ x: 0.123456, y: 0.5 })).toEqual({ x: 0.12, y: -0.5 });
    expect(Object.is(stickToSteer({ x: 0, y: 0 }).y, 0)).toBe(true);
  });

  it("counts a short touch that barely moved as a tap", () => {
    expect(isTap(1000, 1100, 2)).toBe(true);
    expect(isTap(1000, 1200, 2)).toBe(false);
    expect(isTap(1000, 1100, 12)).toBe(false);
  });

  it("turns the dash cooldown into a ring and the burst into a fade", () => {
    expect(dashReady(0)).toBe(1);
    expect(dashReady(72)).toBe(0);
    expect(dashReady(36)).toBeCloseTo(0.5, 5);
    expect(dashReady(500)).toBe(0);
    expect(dashLeft(15)).toBe(1);
    expect(dashLeft(0)).toBe(0);
    expect(secondsLeft(2400)).toBe(40);
    expect(secondsLeft(1)).toBe(1);
    expect(pipsOf(2)).toEqual([true, true, false]);
  });

  it("draws a wavy stripe across the pool and ball panels as wedges", () => {
    const wave = wavePath(4.5, 2, 5);
    expect(wave.startsWith("M0 4.5")).toBe(true);
    expect(wave.match(/Q/g)).toHaveLength(10);
    expect(wave.endsWith("100.00 4.5")).toBe(true);
    expect(panelPath(8, 0, Math.PI / 3)).toMatch(/^M0 0L8\.000 0\.000A8 8 0 0 1 4\.000 6\.928Z$/);
  });

  it("words the line under the pool for goals, the clock and a bot seat", () => {
    const view = (patch: object) =>
      ({ you: "p1", result: null, clockLeft: 900, ...patch }) as Parameters<typeof captionFor>[0];
    expect(captionFor(view({ result: "p1" }), "round-end", false).text).toBe(
      "Goal! Your bump got through",
    );
    expect(captionFor(view({ result: "p2" }), "round-end", false).text).toBe("Goal against you");
    expect(captionFor(view({ result: "p1", clockLeft: 0 }), "round-end", false).text).toBe(
      "Time! The ball is on their side",
    );
    expect(captionFor(view({ result: "p2", clockLeft: 0 }), "round-end", false).tone).toBe("warn");
    expect(captionFor(view({ result: "draw", clockLeft: 0 }), "round-end", false).text).toMatch(
      /replay/,
    );
    expect(captionFor(view({}), "playing", true).text).toBe("Bot swims here");
    expect(captionFor(view({}), "countdown", false).text).toBe("Get ready");
    expect(captionFor(view({}), "playing", false).text).toBe("Drag to swim, tap to dash");
  });
});

describe("beach ball view: vs Friend", () => {
  it("draws the pool upright in both seats, each swimmer at the bottom of its own picture", async () => {
    await play("friend");
    expect(q("bb-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bb-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(at("bb-swimmer-own-p1")).toEqual({ x: 50, y: 130 });
    expect(at("bb-swimmer-own-p2")).toEqual({ x: 50, y: 130 });
    expect(at("bb-swimmer-rival-p1")).toEqual({ x: 50, y: 30 });
    expect(at("bb-swimmer-rival-p2")).toEqual({ x: 50, y: 30 });
    expect(at("bb-ball-p1").x).toBeCloseTo(50, 0);
    expect(at("bb-ball-p1").y).toBeGreaterThan(74);
    expect(at("bb-ball-p1").y).toBeLessThan(86);
    // The two pictures are the same pool half a turn apart.
    expect(at("bb-ball-p1").x + at("bb-ball-p2").x).toBeCloseTo(100, 1);
    expect(at("bb-ball-p1").y + at("bb-ball-p2").y).toBeCloseTo(160, 1);
    expect(q("bb-caption-p1")?.textContent).toBe("Drag to swim, tap to dash");
    expect(q("bb-pips-mine-p1")?.children).toHaveLength(3);
    expect(q("bb-clock-p1")?.textContent).toMatch(/^\d+s$/);
  });

  it("swims seat 1 up its half and the rival's copy mirrors it", async () => {
    await play("friend");
    const start = at("bb-swimmer-own-p1");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 264);
    await run(30);
    const moved = at("bb-swimmer-own-p1");
    expect(moved.y).toBeLessThan(start.y - 5);
    expect(Math.abs(moved.x - start.x)).toBeLessThan(1);
    expect(Number(q("bb-knob-p1")?.getAttribute("cy"))).toBeCloseTo(300 - 36, 0);
    expect(at("bb-swimmer-rival-p2").y).toBeCloseTo(160 - moved.y, 0);
    touch("p1", "pointerup", 1, 195, 264);
    await run(40);
    const stopped = at("bb-swimmer-own-p1");
    await run(20);
    expect(at("bb-swimmer-own-p1")).toEqual(stopped);
    expect(q("bb-knob-p1")).toBeNull();
  });

  it("keeps a swimmer in its own half", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 250);
    await run(150);
    expect(at("bb-swimmer-own-p1").y).toBeGreaterThanOrEqual(84 - 0.01);
  });

  it("reads seat 2's stick in its own turned frame while seat 1 swims at the same time", async () => {
    await play("friend");
    const a = at("bb-swimmer-own-p1");
    const b = at("bb-swimmer-own-p2");
    // The top zone is turned: a drag down the screen is "up" in the seat's own frame.
    touch("p2", "pointerdown", 7, 195, 100);
    touch("p1", "pointerdown", 8, 195, 300);
    touch("p2", "pointermove", 7, 195, 136);
    touch("p1", "pointermove", 8, 159, 300);
    await run(30);
    expect(at("bb-swimmer-own-p2").y).toBeLessThan(b.y - 5);
    expect(Math.abs(at("bb-swimmer-own-p2").x - b.x)).toBeLessThan(1);
    expect(at("bb-swimmer-own-p1").x).toBeLessThan(a.x - 5);
  });

  it("dashes on a quick tap from a second finger while the first keeps swimming", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 264);
    await run(10);
    expect(Number(q("bb-swimmer-own-p1")?.dataset.dash)).toBe(0);
    touch("p1", "pointerdown", 2, 300, 300);
    touch("p1", "pointerup", 2, 300, 300);
    await run(3);
    expect(Number(q("bb-swimmer-own-p1")?.dataset.dash)).toBeGreaterThan(0);
    expect(Number(q("bb-swimmer-own-p1")?.dataset.cooldown)).toBeGreaterThan(0);
    expect(q("bb-swimmer-own-p1-splash")).not.toBeNull();
    // The rival's picture shows the same dash on its own copy.
    expect(Number(q("bb-swimmer-rival-p2")?.dataset.dash)).toBeGreaterThan(0);
    expect(q("bb-p1")).not.toBeNull();
    await run(40);
    expect(q("bb-swimmer-own-p1-splash")).toBeNull();
    expect(Number(q("bb-swimmer-own-p1")?.dataset.cooldown)).toBeGreaterThan(0);
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
  });

  it("dashes on a lone quick tap but not on a long press", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointerup", 1, 195, 300);
    await run(3);
    expect(Number(q("bb-swimmer-own-p1")?.dataset.dash)).toBeGreaterThan(0);
    await run(120);
    expect(Number(q("bb-swimmer-own-p1")?.dataset.cooldown)).toBe(0);
    touch("p1", "pointerdown", 2, 195, 300);
    await wait(260);
    touch("p1", "pointerup", 2, 195, 300);
    await run(3);
    expect(Number(q("bb-swimmer-own-p1")?.dataset.dash)).toBe(0);
  });

  it("ends the round on the clock and shows the point in both seats", async () => {
    await play("friend");
    await run(2395);
    const mine = Number(q("bb-p1")?.dataset.goalsMine);
    const theirs = Number(q("bb-p1")?.dataset.goalsRival);
    expect(mine + theirs).toBeLessThanOrEqual(1);
    expect(Number(q("bb-p2")?.dataset.goalsMine)).toBe(theirs);
    expect(q("bb-caption-p1")?.textContent).toMatch(/^(Time!|Goal|Level)/);
    expect(q("bb-pips-mine-p1")?.querySelectorAll(".bb__pip--on")).toHaveLength(mine);
  });
});

describe("beach ball view: vs Bot", () => {
  it.each([1, 2, 3] as const)("leaves the top seat to a level %i bot", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("bb-caption-p2")?.textContent).toBe("Bot swims here");
    const start = at("bb-swimmer-own-p2");
    await run(240);
    expect(at("bb-swimmer-own-p2")).not.toEqual(start);
    touch("p2", "pointerdown", 9, 195, 100);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(q("bb-knob-p2")).toBeNull();
  });

  it("still lets the human seat swim and dash", async () => {
    await play("bot", 1);
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 264);
    await run(30);
    expect(at("bb-swimmer-own-p1").y).toBeLessThan(125);
    touch("p1", "pointerdown", 2, 300, 300);
    touch("p1", "pointerup", 2, 300, 300);
    await run(3);
    expect(Number(q("bb-swimmer-own-p1")?.dataset.dash)).toBeGreaterThan(0);
  });
});

describe("beach ball view: reduced motion", () => {
  it("plays the same pool without drifting glints, a turning ball or ripples", async () => {
    await play("friend", null, true);
    expect(q("bb-p1")?.dataset.reduced).toBe("true");
    const glint = () =>
      app?.host.querySelector("[data-testid='bb-p1'] .bb-glint")?.getAttribute("d");
    const first = glint();
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 264);
    await run(40);
    expect(glint()).toBe(first);
    expect(app?.host.querySelector("[data-testid='bb-p1'] .bb-ripple")).toBeNull();
    expect(at("bb-swimmer-own-p1").y).toBeLessThan(125);
  });

  it("drifts the glints and trails ripples when motion is allowed", async () => {
    await play("friend");
    const glint = () =>
      app?.host.querySelector("[data-testid='bb-p1'] .bb-glint")?.getAttribute("d");
    const first = glint();
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 264);
    await run(40);
    expect(glint()).not.toBe(first);
    expect(app?.host.querySelector("[data-testid='bb-p1'] .bb-ripple")).not.toBeNull();
  });
});
