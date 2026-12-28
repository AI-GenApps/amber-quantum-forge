import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  ARRIVE_TICKS,
  boardLayout,
  canStartAt,
  flightProgress,
  inSeatFrame,
  missed,
  originFor,
  START_SHARE,
  toPixels,
} from "./geometry";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string => q(id)?.textContent ?? "";
const value = (id: string): string | null =>
  document.querySelector(`[data-testid="${id}"] .duo-hud__value`)?.textContent ?? null;
const all = (selector: string): HTMLElement[] => [
  ...(app?.host.querySelectorAll<HTMLElement>(selector) ?? []),
];

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };

const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

/** A pointer event with a fixed time stamp, at a point in the seat's own frame. */
const touch = (seat: Seat, type: string, point: { x: number; y: number }, t: number): void => {
  const client = seat === "p1" ? point : { x: REGION.width - point.x, y: REGION.height - point.y };
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    clientX: client.x,
    clientY: client.y,
  });
  Object.defineProperty(event, "timeStamp", { value: t });
  sizeZone(seat).dispatchEvent(event);
};

/** A swipe up from the throwing circle lasting 100 ms at `speed` points a second, leaning `lean` points. */
const swipe = async (
  seat: Seat,
  speed: number,
  options: { x?: number; y?: number; lean?: number } = {},
): Promise<void> => {
  const { x = 195, y = 340, lean = 0 } = options;
  const rise = speed * 0.1;
  touch(seat, "pointerdown", { x, y }, 0);
  touch(seat, "pointermove", { x: x + lean / 2, y: y - rise / 2 }, 50);
  touch(seat, "pointerup", { x: x + lean, y: y - rise }, 100);
  await settle();
};

/** The speed that lands a bag on the hole, 67 units from the foul line. */
const HOLE_SPEED = ((67 - 34) / 70) * 1500;
/** A hard lean that sends a bag over the rail. */
const WIDE = { lean: 100 };
const WIDE_SPEED = 1000;

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(60, "AS", {
    slug: "bag-toss",
    name: "Bag Toss",
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "bag-toss", mode, level, seed: 3 });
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

const bags = (seat: Seat): HTMLElement[] => all(`[data-testid^='bag-${seat}-']`);

describe("Bag Toss view: layout", () => {
  it("fits the board, the throwing circle and both bag stacks in phone sized seats", () => {
    for (const size of [REGION, { width: 320, height: 300 }, { width: 430, height: 420 }]) {
      const layout = boardLayout(size);
      expect(toPixels(layout, 0, -38).y).toBeGreaterThanOrEqual(layout.stripHeight - 0.001);
      expect(toPixels(layout, 0, 92).y).toBeLessThanOrEqual(
        size.height - layout.footHeight + 0.001,
      );
      expect(toPixels(layout, -18, 0).x).toBeGreaterThan(60);
      expect(toPixels(layout, 18, 0).x).toBeLessThan(size.width - 60);
    }
  });

  it("turns the world by half a turn for the top seat, and starts a rival's bag at the top", () => {
    expect(inSeatFrame("p1", { x: 5, y: -20 })).toEqual({ x: 5, y: -20 });
    expect(inSeatFrame("p2", { x: 5, y: -20 })).toEqual({ x: -5, y: 20 });
    expect(originFor("p1", "p1").y).toBeGreaterThan(0);
    expect(originFor("p1", "p2").y).toBeLessThan(0);
  });

  it("lets a swipe start in the lower part of the seat only, and flies a bag from 0 to 1", () => {
    expect(canStartAt(REGION, { y: REGION.height * (1 - START_SHARE) })).toBe(true);
    expect(canStartAt(REGION, { y: 90 })).toBe(false);
    expect(flightProgress(4, 4, false)).toBe(0);
    expect(flightProgress(4 + ARRIVE_TICKS, 4, false)).toBe(1);
    expect(flightProgress(4, 4, true)).toBe(1);
    expect(missed("side")).toBe(true);
    expect(missed("hole")).toBe(false);
  });
});

describe("Bag Toss view: vs Friend", () => {
  it("draws the board in each seat, the top seat in its turned face, with four bags each to throw", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bag-seat-p2']"),
    ).not.toBeNull();
    expect(q("bag-board")).not.toBeNull();
    expect(q("bag-stack-p1")?.dataset.count).toBe("4");
    expect(q("bag-stack-rival-p1")?.dataset.count).toBe("4");
    expect(text("bag-label-p1")).toBe("Your throw: swipe up");
    expect(text("bag-label-p2")).toBe("Red is throwing");
    expect(text("bag-round-p1")).toBe("Round 1");
  });

  it("drops a bag in the hole on a good swipe, and each seat sees it in its own colour", async () => {
    await play("friend");
    await swipe("p1", HOLE_SPEED);
    expect(q("bag-stack-p1")?.dataset.count).toBe("3");
    expect(text("bag-label-p1")).toBe("Bag on the move");
    await run(ARRIVE_TICKS + 4);
    expect(q("bag-puff")).not.toBeNull();
    expect(text("bag-result-p1")).toBe("Red: In the hole!");
    expect(text("bag-result-p2")).toBe("Red: In the hole!");
    expect(app?.audioPlayed).toContain("score");
    expect(bags("p1")).toHaveLength(1);
    expect(bags("p1")[0]?.dataset.hole).toBe("true");
    expect(bags("p1")[0]?.dataset.owner).toBe("own");
    expect(bags("p2")[0]?.dataset.owner).toBe("rival");
    expect(q("bag-stack-rival-p2")?.dataset.count).toBe("3");
  });

  it("leaves a short throw on the board and lets the other seat throw next, from its own side", async () => {
    await play("friend");
    await swipe("p1", 400);
    await run(110);
    expect(bags("p1")[0]?.dataset.hole).toBe("false");
    expect(q("bag-seat-p2")?.dataset.turn).toBe("yours");
    expect(text("bag-label-p2")).toBe("Your throw: swipe up");
    await swipe("p2", HOLE_SPEED);
    await run(ARRIVE_TICKS + 4);
    expect(bags("p2")).toHaveLength(2);
    expect(bags("p1").filter((bag) => bag.dataset.hole === "true")).toHaveLength(1);
    expect(text("bag-result-p1")).toBe("Blue: In the hole!");
  });

  it("flies a bag over the rail off the board and tells both seats", async () => {
    await play("friend");
    await swipe("p1", WIDE_SPEED, WIDE);
    await run(4);
    expect(q("bag-stray-p1")).not.toBeNull();
    await run(ARRIVE_TICKS);
    expect(text("bag-result-p1")).toBe("Red: Off the rail");
    expect(bags("p1")).toHaveLength(0);
    expect(app?.audioPlayed).toContain("miss");
  });

  it("ignores a swipe from the seat that is not throwing, and one that starts too high", async () => {
    await play("friend");
    await swipe("p2", HOLE_SPEED);
    expect(q("bag-stack-p2")?.dataset.count).toBe("4");
    await swipe("p1", HOLE_SPEED, { y: 110 });
    expect(q("bag-stack-p1")?.dataset.count).toBe("4");
  });

  it("asks for a longer, quicker swipe when it is too slow", async () => {
    await play("friend");
    await swipe("p1", 100);
    expect(text("bag-label-p1")).toBe("Swipe up, longer and quicker");
    expect(q("bag-stack-p1")?.dataset.count).toBe("4");
  });

  it("follows the finger with a short ghost line while swiping", async () => {
    await play("friend");
    touch("p1", "pointerdown", { x: 195, y: 340 }, 0);
    touch("p1", "pointermove", { x: 195, y: 300 }, 40);
    await settle();
    expect(q("bag-ghost-p1")).not.toBeNull();
    touch("p1", "pointerup", { x: 195, y: 300 }, 50);
    await settle();
    expect(q("bag-ghost-p1")).toBeNull();
  });

  it("scores a round once all eight bags are thrown and shows the net in both seats", async () => {
    await play("friend");
    for (let bag = 0; bag < 4; bag += 1) {
      await swipe("p1", HOLE_SPEED);
      await run(110);
      await swipe("p2", WIDE_SPEED, WIDE);
      await run(110);
    }
    let seen = false;
    for (let i = 0; i < 60 && !seen; i += 1) {
      await run(2);
      seen = q("bag-tally-p1") !== null;
    }
    expect(text("bag-tally-p1")).toBe("Round 1: Red 12, Blue 0, +12 to Red");
    expect(text("bag-tally-p2")).toBe("Round 1: Blue 0, Red 12, +12 to Red");
    expect(value("bag-total-p1")).toBe("12");
    expect(value("bag-rival-p2")).toBe("12");
    expect(text("bag-label-p1")).toBe("Round 1 done");
  });
});

describe("Bag Toss view: vs Bot", () => {
  it("leaves the top seat to the bot, which throws through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    await swipe("p1", 400);
    await run(110);
    expect(text("bag-label-p2")).toBe("Bot is throwing");
    await run(300);
    expect(text("bag-result-p1")).toMatch(/^Bot: /);
    expect(q("bag-stack-rival-p1")?.dataset.count).toBe("3");
  });

  it("lets the player throw against the bot", async () => {
    await play("bot", 1);
    await swipe("p1", HOLE_SPEED);
    expect(q("bag-stack-p1")?.dataset.count).toBe("3");
  });
});

describe("Bag Toss view: reduced motion", () => {
  it("still plays, with no puff and the bag on the board at once", async () => {
    await play("friend", null, true);
    expect(q("bag-seat-p1")?.dataset.reduced).toBe("true");
    await swipe("p1", HOLE_SPEED);
    await run(ARRIVE_TICKS + 4);
    expect(q("bag-puff")).toBeNull();
    expect(text("bag-result-p1")).toBe("Red: In the hole!");
    expect(bags("p1")[0]?.dataset.hole).toBe("true");
  });
});
