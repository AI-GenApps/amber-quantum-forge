import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { frameFor, goalShare, headingOf, seconds, toPixels, wordsFor } from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const REGION = { width: 390, height: 380 };

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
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
  const entry = makeEntry(53, "RP", {
    slug: "crown-chase",
    name: "Crown Chase",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "crown-chase", mode, level, seed: 3 });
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

describe("crown chase view: maths", () => {
  it("fits the whole yard into a seat region, upright, with room for the meters", () => {
    const frame = frameFor({ width: 390, height: 380 });
    expect(frame.vh).toBeGreaterThanOrEqual(160);
    expect(frame.vw * frame.scale).toBeCloseTo(390, 5);
    const corner = toPixels(frame, { x: 0, y: 0 });
    const far = toPixels(frame, { x: 100, y: 160 });
    expect(far.y - corner.y).toBeCloseTo(160 * frame.scale, 5);
    expect(corner.x).toBeGreaterThanOrEqual(44 - 1e-6);
    expect(390 - far.x).toBeGreaterThanOrEqual(44 - 1e-6);
  });

  it("words the hold times and the crown's state", () => {
    expect(seconds(450)).toBe("7.5s");
    expect(goalShare(450)).toBe(0.5);
    expect(goalShare(5000)).toBe(1);
    expect(wordsFor("you", false, "playing", true).tone).toBe("good");
    expect(wordsFor("rival", false, "playing", true).text).toMatch(/steal/);
    expect(wordsFor(null, true, "playing", false).text).toBe("Bot runs here");
    expect(wordsFor(null, false, "countdown", false).text).toBe("Get ready");
  });

  it("turns a runner toward its heading and keeps it when still", () => {
    const memory = { angle: 0 };
    expect(headingOf(0, -1, memory)).toBeCloseTo(0);
    expect(headingOf(1, 0, memory)).toBeCloseTo(90);
    expect(headingOf(0, 0, memory)).toBeCloseTo(90);
  });
});

describe("crown chase view: vs Friend", () => {
  it("draws the whole yard in each seat, the top copy turned, you at the bottom", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='crown-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`crown-lawn`)).not.toBeNull();
      expect(pos(`crown-runner-me-${seat}`)).toEqual({ x: 50, y: 130 });
      expect(pos(`crown-runner-rival-${seat}`)).toEqual({ x: 50, y: 30 });
      expect(q(`crown-gold-${seat}`)).not.toBeNull();
      expect(q(`crown-label-${seat}`)?.textContent).toBe("Press and drag to run");
    }
    expect(
      app?.host.querySelectorAll("[data-testid='crown-bush'], [data-testid='crown-box']").length,
    ).toBe(16);
  });

  it("runs the dragged seat toward the middle and mirrors the move in the rival's yard", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, START);
    touch("p1", "pointermove", 1, UP);
    await settle();
    expect(q("crown-knob-p1")).not.toBeNull();
    expect(q("zone-p1")?.dataset.pointers).toBe("1");
    await run(20);
    const mine = pos("crown-runner-me-p1");
    expect(mine.y).toBeLessThan(128);
    // seat 2 sees seat 1 as its rival, half a turn round
    const seen = pos("crown-runner-rival-p2");
    expect(seen.y).toBeCloseTo(160 - mine.y, 1);
    expect(seen.x).toBeCloseTo(100 - mine.x, 1);
    expect(pos("crown-runner-me-p2")).toEqual({ x: 50, y: 130 });
  });

  it("stops the runner when the thumb lifts and ignores a second finger", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, START);
    touch("p1", "pointermove", 1, UP);
    touch("p1", "pointerdown", 2, { x: 100, y: 300 });
    touch("p1", "pointermove", 2, { x: 100, y: 240 });
    await run(20);
    expect(Math.abs(pos("crown-runner-me-p1").x - 50)).toBeLessThan(1);
    touch("p1", "pointerup", 1, UP);
    await settle();
    expect(q("crown-knob-p1")).toBeNull();
    await run(20);
    const a = pos("crown-runner-me-p1");
    await run(20);
    expect(pos("crown-runner-me-p1")).toEqual(a);
  });

  it("reads each seat's stick in its own frame: up on its own screen is toward the middle", async () => {
    await play("friend");
    touch("p2", "pointerdown", 3, START);
    touch("p2", "pointermove", 3, UP);
    await run(20);
    expect(pos("crown-runner-me-p2").y).toBeLessThan(128);
    expect(pos("crown-runner-me-p1")).toEqual({ x: 50, y: 130 });
  });

  it("hands the crown to the runner that reaches it first and shows the hold time", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, START);
    touch("p1", "pointermove", 1, UP);
    await run(140);
    expect(q("crown-p1")?.dataset.holder).toBe("you");
    expect(q("crown-p2")?.dataset.holder).toBe("rival");
    expect(q("crown-piece-p1")?.dataset.holder).toBe("you");
    expect(Number(q("crown-meter-mine-p1")?.dataset.steps)).toBeGreaterThan(0);
    expect(q("crown-meter-rival-p2")?.dataset.steps).toBe(q("crown-meter-mine-p1")?.dataset.steps);
    expect(q("crown-label-p1")?.textContent).toBe("Keep the crown away!");
    expect(app?.audioPlayed).toContain("tap");
  });
});

describe("crown chase view: vs Bot", () => {
  it("leaves the top seat to the bot, which runs through the same steer action", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("crown-label-p2")?.textContent).toBe("Bot runs here");
    const before = pos("crown-runner-me-p2");
    await run(60);
    const after = pos("crown-runner-me-p2");
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(5);
    expect(q("crown-runner-rival-p1")?.dataset.y).not.toBe("30.0");
  });
});

describe("crown chase view: reduced motion", () => {
  it("keeps the crown still on the ground", async () => {
    await play("friend", null, { reduced: true });
    expect(q("crown-p1")?.dataset.reduced).toBe("true");
    expect(q("crown-gold-p1")?.getAttribute("class")).toBeNull();
  });

  it("bobs the crown otherwise", async () => {
    await play("friend");
    expect(q("crown-gold-p1")?.getAttribute("class")).toBe("crown__bob");
  });
});
