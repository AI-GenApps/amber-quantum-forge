import type { VolleyView } from "@web-games/two-player-core/games/46-crab-volley";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { ballDrawY, captionFor, frameFor, toPixel, toWorld, WORLD, winnerOf } from "./frame";
import { game } from "./index";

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

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean; seed?: number } = {},
): Promise<Harness> => {
  const entry = makeEntry(46, "RP", {
    slug: "crab-volley",
    name: "Crab Volley",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", {
    slug: "crab-volley",
    mode,
    level,
    seed: options.seed ?? 3,
  });
  await settle();
  await settle();
  return app;
};

/** A pointer at a point of the seat's own frame (the top seat's region is turned half a turn). */
const touch = (
  seat: "p1" | "p2",
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  at: { x: number; y: number },
): void => {
  const x = seat === "p1" ? at.x : BOX.width - at.x;
  const y = seat === "p1" ? at.y : BOX.height - at.y;
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};

const frame = frameFor(BOX);
/** The pixel of a world point in the seat's own frame. */
const px = (x: number, y: number) => toPixel(frame, { x, y });

/** Runs frames until the countdown is over and the serve pause is about to end. */
const live = async (): Promise<void> => {
  app?.frames(200);
  await settle();
};
const run = async (frames: number): Promise<void> => {
  for (let i = 0; i < frames; i += 30) {
    app?.frames(30);
    await settle();
  }
};

const baseView = (patch: Partial<VolleyView> = {}): VolleyView => ({
  you: "p1",
  tick: 0,
  phase: "pause",
  pauseLeft: 70,
  server: "p1",
  points: { p1: 0, p2: 0 },
  crabs: { p1: { x: 50, y: 142, speed: 0 }, p2: { x: 50, y: 48, speed: 0 } },
  ball: {
    x: 50,
    y: 142,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    lastHitter: null,
    crossed: false,
    touches: 0,
  },
  last: null,
  over: false,
  ...patch,
});

describe("crab volley view: frame maths and captions", () => {
  it("maps world points to pixels and back inside the region", () => {
    const point = { x: 62.5, y: 160 };
    const back = toWorld(frame, toPixel(frame, point));
    expect(back.x).toBeCloseTo(point.x, 6);
    expect(back.y).toBeCloseTo(point.y, 6);
    const corner = toPixel(frame, { x: WORLD.right, y: WORLD.bottom });
    expect(corner.y).toBeCloseTo(BOX.height, 6);
    expect(corner.x).toBeLessThanOrEqual(BOX.width + 1e-6);
    expect(toPixel(frame, { x: WORLD.left, y: WORLD.top }).y).toBeGreaterThanOrEqual(0);
  });

  it("lifts the ball by its height", () => {
    expect(ballDrawY(150, 0)).toBe(150);
    expect(ballDrawY(150, 20)).toBeLessThan(150);
    expect(ballDrawY(150, -4)).toBe(150);
  });

  it("words the serve, the point and the end of the match", () => {
    expect(captionFor(baseView(), "p1", "countdown", false).text).toBe("Get ready");
    expect(captionFor(baseView(), "p1", "playing", false).text).toBe("Your serve");
    expect(captionFor(baseView({ server: "p2" }), "p1", "playing", true).text).toBe("Bot serves");
    const scored = baseView({ last: { winner: "p1", reason: "out", x: 5, y: 120 } });
    const mine = captionFor(scored, "p1", "playing", false);
    expect(mine.tone).toBe("good");
    expect(mine.why).toBe("It went out of the lines");
    expect(captionFor(scored, "p2", "playing", false).tone).toBe("bad");
    expect(captionFor(baseView({ phase: "rally" }), "p1", "playing", true).text).toBe(
      "Bot plays here",
    );
    const over = baseView({ over: true, points: { p1: 5, p2: 2 } });
    expect(winnerOf(over)).toBe("p1");
    expect(captionFor(over, "p1", "playing", false).text).toBe("You win!");
    expect(captionFor(over, "p2", "playing", false).text).toBe("Rival wins");
    expect(winnerOf(baseView({ over: true }))).toBe("draw");
  });
});

describe("crab volley view: vs Friend", () => {
  it("draws the court and a crab in both seats, the top copy turned", async () => {
    await play("friend");
    await live();
    expect(q("cv-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cv-p2']"),
    ).not.toBeNull();
    expect(q("cv-court-p1")).not.toBeNull();
    expect(q("cv-court-p2")).not.toBeNull();
    expect(q("cv-crab-p1")).not.toBeNull();
    expect(q("cv-crab-p2")).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(num("cv-crab-p1", "data-x")).toBeCloseTo(50, 0);
    expect(num("cv-crab-p1", "data-y")).toBeCloseTo(142.5, 0);
  });

  it("runs each crab toward its own finger, in each seat's own frame, at the same time", async () => {
    await play("friend");
    await live();
    touch("p1", "pointerdown", 1, px(85, 170));
    touch("p2", "pointerdown", 7, px(15, 170));
    await run(30);
    expect(num("cv-crab-p1", "data-x")).toBeGreaterThan(60);
    expect(num("cv-crab-p1", "data-y")).toBeGreaterThan(150);
    expect(num("cv-crab-p2", "data-x")).toBeLessThan(40);
    expect(num("cv-crab-p2", "data-y")).toBeGreaterThan(150);
    expect(q("cv-target-p1")).not.toBeNull();
    touch("p1", "pointerup", 1, px(85, 170));
    touch("p2", "pointerup", 7, px(15, 170));
    await settle();
    expect(q("cv-target-p1")).toBeNull();
  });

  it("follows a drag and stops where the finger lifts", async () => {
    await play("friend");
    await live();
    touch("p1", "pointerdown", 1, px(50, 160));
    touch("p1", "pointermove", 1, px(20, 120));
    await run(60);
    const x = num("cv-crab-p1", "data-x");
    const y = num("cv-crab-p1", "data-y");
    expect(x).toBeLessThan(30);
    expect(y).toBeLessThan(135);
    touch("p1", "pointerup", 1, px(20, 120));
    await run(30);
    expect(num("cv-crab-p1", "data-x")).toBeCloseTo(x, 0);
    expect(num("cv-crab-p1", "data-y")).toBeCloseTo(y, 0);
  });

  it("keeps the crab in its own half and ignores a second finger in the same seat", async () => {
    await play("friend");
    await live();
    touch("p1", "pointerdown", 1, px(50, 100));
    touch("p1", "pointerdown", 2, px(95, 185));
    await run(120);
    expect(num("cv-crab-p1", "data-y")).toBeGreaterThanOrEqual(104);
    expect(num("cv-crab-p1", "data-x")).toBeLessThan(60);
  });

  it("scores a point in both seats, mirrored, and shows the sand puff where the ball came down", async () => {
    await play("friend");
    await live();
    for (
      let i = 0;
      i < 80 && num("cv-p1", "data-points-mine") + num("cv-p2", "data-points-mine") === 0;
      i += 1
    ) {
      await run(30);
    }
    const mine1 = num("cv-p1", "data-points-mine");
    const mine2 = num("cv-p2", "data-points-mine");
    expect(mine1 + mine2).toBeGreaterThanOrEqual(1);
    expect(num("cv-p1", "data-points-rival")).toBe(mine2);
    expect(num("cv-p2", "data-points-rival")).toBe(mine1);
    expect(q("cv-points-p1")?.textContent).toBe(String(mine1));
    expect(q("cv-rival-p1")?.textContent).toBe(String(mine2));
    expect(q("cv-pips-p1")?.querySelectorAll(".cv__pip--on").length).toBe(mine1);
    expect(app?.host.querySelectorAll("[data-testid='cv-puff']").length).toBeGreaterThanOrEqual(1);
    expect(app?.audioPlayed.some((id) => id === "score" || id === "miss")).toBe(true);
  });

  it("hits the ball with a running crab and sends it over the net", async () => {
    await play("friend", null, { seed: 4 });
    await live();
    // Both crabs wait under their own serve spots; whoever serves, stand the server's crab on the toss.
    const server = ((): "p1" | "p2" =>
      q("cv-caption-p1")?.textContent?.includes("Your serve") ? "p1" : "p2")();
    await run(60);
    touch(server, "pointerdown", 1, px(50, 142));
    let touches = 0;
    for (let i = 0; i < 40 && touches === 0; i += 1) {
      app?.frames(3);
      await settle();
      touches = num(`cv-${server}`, "data-touches");
    }
    expect(touches).toBeGreaterThanOrEqual(1);
    expect(app?.audioPlayed).toContain("tap");
  });
});

describe("crab volley view: vs Bot", () => {
  it("leaves the top seat to the bot, which runs its crab through the core", async () => {
    await play("bot", 3);
    await live();
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("zone-p1")?.dataset.disabled).toBeUndefined();
    expect(q("cv-caption-p2")?.textContent).toMatch(/Bot|Get ready|serve|Point|Rival/);
    let touches = 0;
    for (let i = 0; i < 40 && touches === 0; i += 1) {
      app?.frames(30);
      await settle();
      touches = num("cv-p2", "data-touches");
    }
    expect(touches).toBeGreaterThanOrEqual(1);
  });

  it("lets the human steer while the bot plays", async () => {
    await play("bot", 1);
    await live();
    touch("p1", "pointerdown", 1, px(90, 180));
    await run(40);
    expect(num("cv-crab-p1", "data-x")).toBeGreaterThan(70);
  });
});

describe("crab volley view: reduced motion", () => {
  it("drops the scuttle and the spin but keeps playing", async () => {
    await play("friend", null, { reduced: true });
    await live();
    expect(q("cv-p1")?.dataset.reduced).toBe("true");
    touch("p1", "pointerdown", 1, px(90, 180));
    await run(20);
    expect(num("cv-crab-p1", "data-x")).toBeGreaterThan(60);
    expect(q("cv-crab-p1")?.getAttribute("class")).not.toContain("cv-crab--run");
  });
});
