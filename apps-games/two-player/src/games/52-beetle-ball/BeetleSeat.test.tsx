import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { alarmOf, frameFor, headingOf, secondsLeft, toPixels, warning, wordsFor } from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const REGION = { width: 390, height: 380 };

const zone = (seat: "p1" | "p2"): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};

/** Fires a pointer at a point of the seat's own upright frame (the top region is turned half a turn). */
const touch = (
  seat: "p1" | "p2",
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  at: { x: number; y: number },
): void => {
  const x = seat === "p1" ? at.x : REGION.width - at.x;
  const y = seat === "p1" ? at.y : REGION.height - at.y;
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

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(52, "RP", {
    slug: "beetle-ball",
    name: "Beetle Ball",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "beetle-ball", mode, level, seed: 3 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  for (let left = frames; left > 0; left -= 20) {
    app?.frames(Math.min(20, left));
    await settle();
  }
};

const pos = (id: string): { x: number; y: number } => ({
  x: Number(q(id)?.dataset.x),
  y: Number(q(id)?.dataset.y),
});

const START = { x: 200, y: 300 };
const UP = { x: 200, y: 240 };

describe("beetle ball view: maths", () => {
  it("fits the whole arena into a seat region, upright", () => {
    const frame = frameFor({ width: 390, height: 380 });
    expect(frame.vh).toBeGreaterThanOrEqual(160);
    expect(frame.vw * frame.scale).toBeCloseTo(390, 5);
    const corner = toPixels(frame, { x: 0, y: 0 });
    const far = toPixels(frame, { x: 100, y: 160 });
    expect(far.y - corner.y).toBeCloseTo(160 * frame.scale, 5);
  });

  it("counts seconds up, warns near a mite and words the round", () => {
    expect(secondsLeft(2400)).toBe(40);
    expect(secondsLeft(1)).toBe(1);
    expect(secondsLeft(-5)).toBe(0);
    expect(warning(40)).toBe(0);
    expect(warning(10)).toBe(1);
    const view = {
      me: { x: 20, y: 20 },
      rival: { x: 90, y: 90 },
    } as unknown as Parameters<typeof alarmOf>[0];
    expect(alarmOf(view, { x: 8, y: 8 })).toBeGreaterThan(0.5);
    expect(alarmOf(view, { x: 8, y: 152 })).toBe(0);
    expect(wordsFor("p1", "p1", false, "playing", false, false).text).toBe("Goal!");
    expect(wordsFor("p2", "p1", false, "playing", false, false).text).toBe("Rival scored");
    expect(wordsFor("draw", "p1", false, "playing", false, false).tone).toBe("info");
    expect(wordsFor(null, "p2", true, "playing", false, false).text).toBe("Bot pushes here");
    expect(wordsFor(null, "p1", false, "playing", true, true).tone).toBe("warn");
  });

  it("turns a beetle toward its heading and keeps it when still", () => {
    const memory = { angle: 0 };
    expect(headingOf(0, -10, memory)).toBeCloseTo(0);
    expect(headingOf(10, 0, memory)).toBeCloseTo(90);
    expect(headingOf(0, 0, memory)).toBeCloseTo(90);
  });
});

describe("beetle ball view: vs Friend", () => {
  it("draws the whole arena in each seat, the top copy turned, your base at the bottom", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bb-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(pos(`bb-beetle-me-${seat}`)).toEqual({ x: 50, y: 120 });
      expect(pos(`bb-beetle-rival-${seat}`)).toEqual({ x: 50, y: 40 });
      expect(pos(`bb-ball-${seat}`)).toEqual({ x: 50, y: 80 });
      expect(q(`bb-label-${seat}`)?.textContent).toBe("Press and drag to steer");
      expect(q(`bb-clock-${seat}`)?.dataset.left).toBeDefined();
    }
    expect(app?.host.querySelectorAll("[data-testid='bb-arena']").length).toBe(2);
    expect(app?.host.querySelectorAll("[data-testid^='bb-mite-p1']").length).toBe(4);
  });

  it("drives the dragged seat's beetle toward the middle and mirrors it in the rival's arena", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, START);
    touch("p1", "pointermove", 1, UP);
    await settle();
    expect(q("bb-knob-p1")).not.toBeNull();
    expect(q("zone-p1")?.dataset.pointers).toBe("1");
    await run(30);
    const mine = pos("bb-beetle-me-p1");
    expect(mine.y).toBeLessThan(118);
    const seen = pos("bb-beetle-rival-p2");
    expect(seen.y).toBeCloseTo(160 - mine.y, 1);
    expect(seen.x).toBeCloseTo(100 - mine.x, 1);
    expect(pos("bb-beetle-me-p2")).toEqual({ x: 50, y: 120 });
  });

  it("stops the beetle when the thumb lifts and ignores a second finger", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, START);
    touch("p1", "pointermove", 1, UP);
    touch("p1", "pointerdown", 2, { x: 100, y: 300 });
    touch("p1", "pointermove", 2, { x: 100, y: 240 });
    await run(20);
    expect(Math.abs(pos("bb-beetle-me-p1").x - 50)).toBeLessThan(1);
    touch("p1", "pointerup", 1, UP);
    await settle();
    expect(q("bb-knob-p1")).toBeNull();
    await run(30);
    const a = pos("bb-beetle-me-p1");
    await run(20);
    expect(pos("bb-beetle-me-p1")).toEqual(a);
  });

  it("reads each seat's stick in its own frame: up on its own screen is toward the middle", async () => {
    await play("friend");
    touch("p2", "pointerdown", 3, START);
    touch("p2", "pointermove", 3, UP);
    await run(30);
    expect(pos("bb-beetle-me-p2").y).toBeLessThan(118);
    expect(pos("bb-beetle-me-p1")).toEqual({ x: 50, y: 120 });
  });

  it("pushes the ball when a beetle drives into it and shows the round clock running", async () => {
    await play("friend");
    const left = Number(q("bb-clock-p1")?.dataset.left);
    touch("p1", "pointerdown", 1, START);
    touch("p1", "pointermove", 1, UP);
    await run(140);
    const ball = pos("bb-ball-p1");
    expect(Math.hypot(ball.x - 50, ball.y - 80)).toBeGreaterThan(1);
    expect(Number(q("bb-clock-p1")?.dataset.left)).toBeLessThan(left);
    expect(pos("bb-ball-p2").y).toBeCloseTo(160 - ball.y, 1);
  });
});

describe("beetle ball view: vs Bot", () => {
  it("leaves the top seat to the bot, which steers through the same action", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("bb-label-p2")?.textContent).toBe("Bot pushes here");
    const before = pos("bb-beetle-me-p2");
    await run(60);
    const after = pos("bb-beetle-me-p2");
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(5);
  });
});

describe("beetle ball view: reduced motion", () => {
  it("keeps the mite rings still", async () => {
    await play("friend", null, { reduced: true });
    expect(q("bb-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector(".bb__warn--pulse")).toBeNull();
  });

  it("pulses a mite's ring and shows the dizzy beetle when one is driven into its corner", async () => {
    await play("friend");
    expect(q("bb-p1")?.dataset.reduced).toBe("false");
    expect(Number(q("bb-mite-p1-2")?.dataset.alarm)).toBe(0);
    touch("p1", "pointerdown", 1, START);
    touch("p1", "pointermove", 1, { x: 140, y: 340 });
    await run(50);
    expect(Number(q("bb-mite-p1-2")?.dataset.alarm)).toBeGreaterThan(0);
    expect(app?.host.querySelector(".bb__warn--pulse")).not.toBeNull();
    await run(30);
    expect(q("bb-beetle-me-p1")?.dataset.stunned).toBe("true");
    expect(q("bb-beetle-me-p1-dizzy")).not.toBeNull();
    expect(q("bb-label-p1")?.textContent).toBe("Scared by a mite!");
    expect(app?.audioPlayed).toContain("hit");
  });
});
