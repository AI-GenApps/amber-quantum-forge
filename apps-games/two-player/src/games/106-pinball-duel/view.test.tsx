import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  captionFor,
  fieldPath,
  flipperPath,
  frameFor,
  glowOf,
  litFor,
  pipsOf,
  stripShare,
  toPixel,
  zoneAt,
} from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
  Reflect.deleteProperty(navigator, "maxTouchPoints");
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

const num = (id: string, key: string): number => Number(q(id)?.dataset[key]);
const ballAt = (seat: Seat): { x: number; y: number } => ({
  x: num(`pd-ball-${seat}`, "x"),
  y: num(`pd-ball-${seat}`, "y"),
});
const lift = (id: string): number => num(id, "lift");

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
  touchPoints?: number,
): Promise<Harness> => {
  if (touchPoints !== undefined) {
    Object.defineProperty(navigator, "maxTouchPoints", { value: touchPoints, configurable: true });
  }
  const entry = makeEntry(106, "RP", {
    slug: "pinball-duel",
    name: "Pinball Duel",
    minTouchPoints: 4,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "pinball-duel", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(190);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

describe("pinball duel view: table maths", () => {
  it("fits the 100 by 190 table to the region and keeps backdrop past the side walls", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(2, 5);
    expect(frame.left).toBeLessThan(0);
    expect(frame.top).toBeCloseTo(0, 5);
    expect(toPixel(frame, { x: 50, y: 95 })).toEqual({ x: 195, y: 190 });
    expect(frameFor({ width: 200, height: 500 }).top).toBeLessThan(0);
  });

  it("reads a touch as the left half, the right half or the centre strip", () => {
    expect(zoneAt(40, 390, 0.06)).toBe("left");
    expect(zoneAt(350, 390, 0.06)).toBe("right");
    expect(zoneAt(195, 390, 0.06)).toBe("both");
    expect(zoneAt(215, 390, 0.06)).toBe("both");
    expect(zoneAt(215, 390, 0.02)).toBe("right");
    expect(stripShare(4)).toBeLessThan(stripShare(2));
    expect(stripShare(0)).toBe(stripShare(1));
  });

  it("swaps the two side posts for the top seat and counts point pips", () => {
    const view = (you: Seat) =>
      ({ you, lit: [1, 2, null] }) as unknown as Parameters<typeof litFor>[0];
    expect(litFor(view("p1"))).toEqual([1, 2, null]);
    expect(litFor(view("p2"))).toEqual([1, null, 2]);
    expect(pipsOf(2)).toEqual([true, true, false, false, false]);
    expect(glowOf(null, 18)).toBe(0);
    expect(glowOf(0, 18)).toBe(1);
    expect(glowOf(30, 18)).toBe(0);
  });

  it("draws the field and a flipper as closed shapes", () => {
    expect(fieldPath()).toMatch(/^M.*Z$/);
    const flipper = { lift: 0, down: false, pivot: { x: 0, y: 0 }, tip: { x: 10, y: 0 } };
    expect(flipperPath(flipper, 2, 1)).toBe("M0.00 2.00L10.00 1.00L10.00 -1.00L0.00 -2.00Z");
  });

  it("words the line under the table for the serve, a bot seat and the result", () => {
    const view = (patch: object) =>
      ({
        waiting: false,
        ended: false,
        points: { own: 0, rival: 0 },
        ...patch,
      }) as Parameters<typeof captionFor>[0];
    expect(captionFor(view({}), "playing", false).text).toBe("Tap each side to flip");
    expect(captionFor(view({ waiting: true }), "playing", false).text).toBe("Ball coming");
    expect(captionFor(view({}), "playing", true).text).toBe("Bot flips here");
    expect(captionFor(view({}), "countdown", false).text).toBe("Get ready");
    expect(captionFor(view({ ended: true, points: { own: 5, rival: 2 } }), "x", false).tone).toBe(
      "go",
    );
    expect(captionFor(view({ ended: true, points: { own: 1, rival: 5 } }), "x", false).tone).toBe(
      "warn",
    );
    expect(captionFor(view({ ended: true }), "x", false).text).toMatch(/draw/);
  });
});

describe("pinball duel view: vs Friend", () => {
  it("draws the same table in both seats, half a turn apart, with the serve waiting", async () => {
    await play("friend");
    expect(q("pd-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='pd-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(ballAt("p1").x + ballAt("p2").x).toBeCloseTo(100, 1);
    expect(ballAt("p1").y + ballAt("p2").y).toBeCloseTo(190, 1);
    expect(q("pd-serve-p1")).not.toBeNull();
    expect(q("pd-caption-p1")?.textContent).toBe("Ball coming");
    expect(q("pd-pips-mine-p1")?.children).toHaveLength(5);
    expect(lift("pd-flipper-own-left-p1")).toBe(0);
    expect(document.querySelectorAll("[data-testid^='pd-post-p1-']")).toHaveLength(3);
  });

  it("raises the left flipper from the left half and shows it to the rival at once", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 60, 300);
    await run(8);
    expect(lift("pd-flipper-own-left-p1")).toBeGreaterThan(0.9);
    expect(lift("pd-flipper-own-right-p1")).toBe(0);
    expect(q("pd-pad-left-p1")?.dataset.down).toBe("true");
    expect(q("pd-pad-right-p1")?.dataset.down).toBe("false");
    // The rival's picture turns the same flipper half a turn: still p1's left flipper.
    expect(lift("pd-flipper-rival-left-p2")).toBeGreaterThan(0.9);
    expect(lift("pd-flipper-rival-right-p2")).toBe(0);
    touch("p1", "pointerup", 1, 60, 300);
    await run(12);
    expect(lift("pd-flipper-own-left-p1")).toBe(0);
    expect(q("pd-pad-left-p1")?.dataset.down).toBe("false");
  });

  it("flips both from the centre strip, and drops them after the 0.5 s hold limit", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 300);
    await run(8);
    expect(lift("pd-flipper-own-left-p1")).toBeGreaterThan(0.9);
    expect(lift("pd-flipper-own-right-p1")).toBeGreaterThan(0.9);
    await run(40);
    expect(lift("pd-flipper-own-left-p1")).toBe(0);
    touch("p1", "pointerup", 1, 195, 300);
  });

  it("flips both sides at once with two fingers, and the top seat flips its own left and right", async () => {
    await play("friend", null, false, 4);
    expect(q("pd-p1")?.dataset.strip).toBe("0.06");
    touch("p1", "pointerdown", 1, 60, 300);
    touch("p1", "pointerdown", 2, 340, 300);
    // The top zone is turned: its own left is still read in its own upright frame.
    touch("p2", "pointerdown", 7, 50, 100);
    await run(8);
    expect(lift("pd-flipper-own-left-p1")).toBeGreaterThan(0.9);
    expect(lift("pd-flipper-own-right-p1")).toBeGreaterThan(0.9);
    expect(lift("pd-flipper-own-right-p2")).toBeGreaterThan(0.9);
    expect(lift("pd-flipper-own-left-p2")).toBe(0);
    expect(lift("pd-flipper-rival-right-p1")).toBeGreaterThan(0.9);
    touch("p1", "pointerup", 1, 60, 300);
    await run(12);
    expect(lift("pd-flipper-own-left-p1")).toBe(0);
    expect(lift("pd-flipper-own-right-p1")).toBeGreaterThan(0.2);
  });

  it("widens the centre strip when the device has fewer than four touch points", async () => {
    await play("friend", null, false, 2);
    expect(q("pd-p1")?.dataset.strip).toBe("0.22");
    // 110 px from the centre is outside the narrow strip but inside the wide one.
    touch("p1", "pointerdown", 1, 195 - 70, 300);
    await run(8);
    expect(lift("pd-flipper-own-left-p1")).toBeGreaterThan(0.9);
    expect(lift("pd-flipper-own-right-p1")).toBeGreaterThan(0.9);
  });

  it("scores a drain for the other seat and shows it in both pictures", async () => {
    await play("friend");
    for (
      let i = 0;
      i < 60 && num("pd-p1", "pointsMine") + num("pd-p1", "pointsRival") === 0;
      i += 1
    ) {
      await run(100);
    }
    const mine = num("pd-p1", "pointsMine");
    const theirs = num("pd-p1", "pointsRival");
    expect(mine + theirs).toBeGreaterThan(0);
    expect(num("pd-p2", "pointsMine")).toBe(theirs);
    expect(q("pd-pips-mine-p1")?.querySelectorAll(".pd__pip--on")).toHaveLength(mine);
    expect(q("pd-pips-rival-p1")?.querySelectorAll(".pd__pip--on")).toHaveLength(theirs);
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
  });
});

describe("pinball duel view: vs Bot", () => {
  it.each([1, 2, 3] as const)("leaves the top seat to a level %i bot", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("pd-caption-p2")?.textContent).toBe("Bot flips here");
    touch("p2", "pointerdown", 9, 60, 100);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(lift("pd-flipper-own-left-p2")).toBe(0);
  });

  it("lets the bot flip its own flippers through the same actions", async () => {
    await play("bot", 3);
    let seen = 0;
    for (let i = 0; i < 60 && seen === 0; i += 1) {
      await run(30);
      seen = Math.max(
        lift("pd-flipper-own-left-p2"),
        lift("pd-flipper-own-right-p2"),
        lift("pd-flipper-rival-left-p1"),
        lift("pd-flipper-rival-right-p1"),
      );
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("still lets the human seat flip", async () => {
    await play("bot", 1);
    touch("p1", "pointerdown", 1, 340, 300);
    await run(8);
    expect(lift("pd-flipper-own-right-p1")).toBeGreaterThan(0.9);
  });
});

describe("pinball duel view: reduced motion", () => {
  it("plays the same table without the serve pulse or the ball streak", async () => {
    await play("friend", null, true);
    expect(q("pd-p1")?.dataset.reduced).toBe("true");
    expect(q("pd-serve-p1")).toBeNull();
    touch("p1", "pointerdown", 1, 60, 300);
    await run(8);
    expect(lift("pd-flipper-own-left-p1")).toBeGreaterThan(0.9);
    await run(300);
    expect(q("pd-ball-p1-streak")).toBeNull();
  });

  it("streaks the ball while it flies when motion is allowed", async () => {
    await play("friend");
    await run(80);
    expect(q("pd-ball-p1-streak")).not.toBeNull();
  });
});
