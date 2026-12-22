import type { ShieldView } from "@web-games/two-player-core/games/41-shield-fleet";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import {
  aimLineX,
  barrelAngle,
  captionFor,
  MIDDLE_Y,
  originY,
  resultFor,
  STRIP_HALF,
  seaLayout,
  toPixel,
  toSeaX,
} from "./layout";

const BOX = { width: 390, height: 380 };
let app: Harness | null = null;

beforeEach(() => {
  // happy-dom has no layout: give every region the size the shell gives a seat.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
    left: 0,
    top: 0,
    right: BOX.width,
    bottom: BOX.height,
    x: 0,
    y: 0,
    ...BOX,
    toJSON: () => ({}),
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const num = (id: string, key: string): number => Number(q(id)?.getAttribute(key));
const layout = seaLayout(BOX);
/** The pixel x of a sea x in the seat's own frame. */
const px = (x: number): number => toPixel(layout, { x, y: 0 }).x;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean; seed?: number } = {},
): Promise<Harness> => {
  const entry = makeEntry(41, "RP", {
    slug: "shield-fleet",
    name: "Shield Fleet",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", {
    slug: "shield-fleet",
    mode,
    level,
    seed: options.seed ?? 3,
  });
  await settle();
  await settle();
  return app;
};

/** A pointer at a sea x in the seat's own frame (the top seat's region is turned half a turn). */
const touch = (
  seat: "p1" | "p2",
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  x: number,
): void => {
  const clientX = seat === "p1" ? px(x) : BOX.width - px(x);
  const clientY = seat === "p1" ? 300 : BOX.height - 300;
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX, clientY }),
  );
};

const live = async (): Promise<void> => {
  app?.frames(185);
  await settle();
};
const run = async (frames: number): Promise<void> => {
  for (let i = 0; i < frames; i += 15) {
    app?.frames(15);
    await settle();
  }
};

const baseView = (patch: Partial<ShieldView> = {}): ShieldView => ({
  you: "p1",
  tick: 0,
  over: false,
  shields: { p1: 50, p2: 50 },
  aims: { p1: 50, p2: 50 },
  telegraphs: { p1: null, p2: null },
  balls: [],
  hits: { p1: 0, p2: 0 },
  blocks: { p1: 0, p2: 0 },
  target: 10,
  events: [],
  ...patch,
});

describe("shield fleet view: layout and wording", () => {
  it("runs the middle of the sea through the middle of the strip and keeps the boat in the region", () => {
    expect(toPixel(layout, { x: 0, y: MIDDLE_Y }).y).toBeCloseTo(-STRIP_HALF);
    expect(originY(layout) + MIDDLE_Y * layout.scale).toBeCloseTo(-STRIP_HALF);
    expect(toPixel(layout, { x: 0, y: 174 }).y).toBeLessThan(BOX.height);
    expect(toPixel(layout, { x: 0, y: 0 }).x).toBeGreaterThanOrEqual(0);
    expect(toPixel(layout, { x: 100, y: 0 }).x).toBeLessThanOrEqual(BOX.width);
  });

  it("maps a finger x to a sea x and back", () => {
    expect(toSeaX(layout, px(37))).toBeCloseTo(37, 6);
    expect(toSeaX(layout, px(0))).toBeCloseTo(0, 6);
  });

  it("draws the warning line from the rival cannon to the aimed spot", () => {
    expect(aimLineX(4, 156, 80, 4)).toBe(50);
    expect(aimLineX(4, 156, 80, 156)).toBeCloseTo(80, 6);
    expect(aimLineX(4, 156, 80, 80)).toBeCloseTo(65, 6);
    expect(barrelAngle(50)).toBe(0);
    expect(barrelAngle(80)).toBeGreaterThan(0);
    expect(barrelAngle(20)).toBeLessThan(0);
  });

  it("decides the result by hits, then blocks, once the match is over", () => {
    expect(resultFor(baseView(), "p1")).toBe("open");
    const won = baseView({ over: true, hits: { p1: 10, p2: 6 } });
    expect(resultFor(won, "p1")).toBe("won");
    expect(resultFor(won, "p2")).toBe("lost");
    expect(resultFor(baseView({ over: true, blocks: { p1: 2, p2: 5 } }), "p2")).toBe("won");
    expect(resultFor(baseView({ over: true }), "p1")).toBe("draw");
    expect(captionFor(baseView(), "p1", "countdown", false).text).toBe("Get ready");
    expect(captionFor(baseView(), "p1", "playing", true).text).toBe("Bot defends here");
    expect(captionFor(won, "p1", "playing", false).tone).toBe("good");
  });
});

describe("shield fleet view: vs Friend", () => {
  it("shows a boat and a shield in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("sf-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='sf-p2']"),
    ).not.toBeNull();
    expect(q("sf-boat-p1")).not.toBeNull();
    expect(q("sf-boat-p2")).not.toBeNull();
    expect(num("sf-shield-p1", "data-x")).toBe(50);
    expect(num("sf-shield-p1", "data-y")).toBe(142);
    expect(q("sf-caption-p1")?.textContent).toBe("Get ready");
    expect(q("sf-hits-p1")?.textContent).toBe("0");
  });

  it("slides each shield toward its own finger, in each seat's own frame, at the same time", async () => {
    await play("friend");
    await live();
    touch("p1", "pointerdown", 1, 85);
    touch("p2", "pointerdown", 4, 15);
    await run(30);
    expect(num("sf-shield-p1", "data-x")).toBeGreaterThan(80);
    expect(num("sf-shield-p2", "data-x")).toBeLessThan(20);
    expect(Number(q("sf-aim-point-p1")?.getAttribute("cx"))).toBeCloseTo(85, 0);
    touch("p1", "pointermove", 1, 30);
    await run(30);
    expect(num("sf-shield-p1", "data-x")).toBeLessThan(40);
    // Lifting the finger leaves the shield where it stands.
    touch("p1", "pointerup", 1, 30);
    const x = num("sf-shield-p1", "data-x");
    await run(15);
    expect(num("sf-shield-p1", "data-x")).toBeCloseTo(x, 3);
  });

  it("moves no faster than the speed cap", async () => {
    await play("friend");
    await live();
    touch("p1", "pointerdown", 1, 95);
    app?.frames(6);
    await settle();
    expect(num("sf-shield-p1", "data-x")).toBeLessThan(50 + 140 * 0.2);
  });

  it("warns before every shot: the cannon flashes and a line shows where it lands", async () => {
    await play("friend");
    await live();
    let seenLine = false;
    let seenFlash = false;
    let seenBall = false;
    for (let i = 0; i < 80 && !seenBall; i += 1) {
      app?.frames(3);
      await settle();
      seenLine = seenLine || q("sf-aim-p1") !== null;
      seenFlash = seenFlash || q("sf-flash-p1") !== null;
      seenBall = q("sf-p1")?.querySelector("[data-shooter]") != null;
    }
    expect(seenLine).toBe(true);
    expect(seenFlash).toBe(true);
    expect(seenBall).toBe(true);
  });

  it("blocks a ball by sliding onto the aimed spot and counts the block in both seats", async () => {
    await play("friend");
    await live();
    let aimed: number | null = null;
    for (let i = 0; i < 60 && aimed === null; i += 1) {
      app?.frames(2);
      await settle();
      aimed = q("sf-aim-p1") ? num("sf-aim-p1", "data-target-x") : null;
    }
    expect(aimed).not.toBeNull();
    touch("p1", "pointerdown", 1, aimed ?? 50);
    let blocks = 0;
    let splash = false;
    for (let i = 0; i < 100 && blocks === 0; i += 1) {
      app?.frames(3);
      await settle();
      splash = splash || q("sf-splash-block") !== null;
      blocks = num("sf-p1", "data-blocks-mine");
    }
    expect(blocks).toBe(1);
    expect(splash).toBe(true);
    expect(num("sf-p2", "data-blocks-rival")).toBe(1);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("scores a hit for the shooter when nobody defends, mirrored in both seats", async () => {
    await play("friend");
    await live();
    for (let i = 0; i < 120; i += 1) {
      app?.frames(5);
      await settle();
      if (num("sf-p1", "data-hits-rival") + num("sf-p2", "data-hits-rival") >= 2) break;
    }
    expect(num("sf-p1", "data-hits-mine")).toBe(num("sf-p2", "data-hits-rival"));
    expect(num("sf-p2", "data-hits-mine")).toBe(num("sf-p1", "data-hits-rival"));
    expect(num("sf-p1", "data-hits-mine") + num("sf-p2", "data-hits-mine")).toBeGreaterThan(0);
    expect(q("sf-hits-p1")?.textContent).toBe(String(num("sf-p1", "data-hits-mine")));
    expect(app?.audioPlayed.some((id) => id === "hit" || id === "score")).toBe(true);
  });

  it("ignores a second finger in the same seat", async () => {
    await play("friend");
    await live();
    touch("p1", "pointerdown", 1, 50);
    touch("p1", "pointerdown", 2, 90);
    touch("p1", "pointermove", 2, 95);
    await run(30);
    expect(num("sf-shield-p1", "data-x")).toBeCloseTo(50, 0);
  });
});

describe("shield fleet view: vs Bot", () => {
  it("leaves the top seat to the bot, which defends through the core", async () => {
    await play("bot", 3);
    await live();
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("sf-caption-p2")?.textContent).toBe("Bot defends here");
    let moved = false;
    for (let i = 0; i < 200 && !moved; i += 1) {
      app?.frames(5);
      await settle();
      moved = Math.abs(num("sf-shield-p2", "data-x") - 50) > 1;
    }
    expect(moved).toBe(true);
  });

  it("lets the human defend while the bot fires back", async () => {
    await play("bot", 1);
    await live();
    touch("p1", "pointerdown", 1, 20);
    await run(30);
    expect(num("sf-shield-p1", "data-x")).toBeLessThan(30);
  });
});

describe("shield fleet view: reduced motion", () => {
  it("draws no smoke trails and keeps playing", async () => {
    await play("friend", null, { reduced: true });
    await live();
    expect(q("sf-p1")?.dataset.reduced).toBe("true");
    for (let i = 0; i < 60 && q("sf-p1")?.querySelector("[data-shooter]") == null; i += 1) {
      app?.frames(3);
      await settle();
    }
    expect(q("sf-p1")?.querySelector("[data-shooter]")).not.toBeNull();
    expect(q("sf-p1")?.querySelectorAll(".sf-smoke").length).toBe(0);
    touch("p1", "pointerdown", 1, 80);
    await run(15);
    expect(num("sf-shield-p1", "data-x")).toBeGreaterThan(60);
  });
});
