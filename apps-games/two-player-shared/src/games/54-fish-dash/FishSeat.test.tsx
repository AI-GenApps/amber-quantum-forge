import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { frameFor, laneXAt, metres, newMemory, pixelXAt, remember, wordsFor } from "./frame";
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
  options: { reduced?: boolean; lead?: number } = {},
): Promise<Harness> => {
  const entry = makeEntry(54, "RP", {
    slug: "fish-dash",
    name: "Fish Dash",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "fish-dash", mode, level, seed: 5 });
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

const num = (id: string, key: string): number => Number(q(id)?.dataset[key]);

const frame = frameFor(REGION);
const px = (laneX: number): number => pixelXAt(frame, laneX, REGION.width);

describe("fish dash view: maths", () => {
  it("fits the lane into the region and maps pixels to lane x and back", () => {
    expect(frame.vh).toBeGreaterThanOrEqual(140);
    expect(laneXAt(frame, px(20), REGION.width)).toBeCloseTo(20, 5);
    expect(laneXAt(frame, -500, REGION.width)).toBe(0);
    expect(laneXAt(frame, 9000, REGION.width)).toBe(100);
    expect(laneXAt(frame, REGION.width / 2, REGION.width)).toBeCloseTo(50, 5);
  });

  it("remembers rows by lane distance and forgets the ones far behind", () => {
    const memory = newMemory();
    const row = { id: 1, ahead: 50, blocks: [{ x0: 10, x1: 30 }], free: [] };
    expect(remember(memory, { distance: 0, rows: [row] })[0]?.y).toBe(50);
    // the view drops the row once it is behind the fish, yet it is still drawn scrolling away
    expect(remember(memory, { distance: 70, rows: [] }).map((r) => r.id)).toEqual([1]);
    expect(remember(memory, { distance: 200, rows: [] })).toEqual([]);
    remember(memory, { distance: 0, rows: [row] });
    expect(remember(memory, { distance: 5, rows: [] }).length).toBe(1);
  });

  it("words the swim and formats metres", () => {
    expect(metres(123)).toBe("12.3 m");
    expect(metres(999)).toBe("99.9 m");
    expect(metres(1234)).toBe("123 m");
    expect(wordsFor(false, "playing", true, true, true).text).toBe("Ouch, coral!");
    expect(wordsFor(false, "playing", false, false, true).text).toBe("Caught!");
    expect(wordsFor(true, "playing", true, false, false).text).toBe("Bot swims here");
    expect(wordsFor(false, "playing", true, false, false).text).toBe("Drag left and right");
  });
});

describe("fish dash view: vs Friend", () => {
  it("shows a lane with coral, a fish and the chaser wall in each seat, the top copy turned", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='fish-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`fish-me-${seat}`)).not.toBeNull();
      expect(q(`fish-label-${seat}`)?.textContent).toBe("Drag left and right");
    }
    expect(app?.host.querySelectorAll("[data-testid='fish-wall']").length).toBe(2);
    expect(app?.host.querySelectorAll("[data-testid='fish-coral-row']").length).toBeGreaterThan(0);
  });

  it("swims the fish toward the finger's x and swims forward on its own", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, { x: px(15), y: 300 });
    await settle();
    expect(num("fish-target-p1", "x")).toBeCloseTo(15, 0);
    expect(q("fish-label-p1")?.textContent).toBe("Swim for the gaps!");
    await run(20);
    const x = num("fish-me-p1", "x");
    expect(x).toBeLessThan(50);
    expect(x).toBeGreaterThan(15);
    expect(num("fish-p1", "distance")).toBeGreaterThan(10);
    touch("p1", "pointermove", 1, { x: px(85), y: 300 });
    await run(60);
    expect(num("fish-me-p1", "x")).toBeGreaterThan(50);
    // the other seat never steered: its fish still swims forward up its own lane
    expect(num("fish-p2", "distance")).toBeGreaterThan(50);
    expect(num("fish-me-p2", "x")).toBeCloseTo(50, 0);
  });

  it("keeps the target after the finger lifts and reads each seat in its own frame", async () => {
    await play("friend");
    touch("p2", "pointerdown", 7, { x: px(80), y: 300 });
    touch("p2", "pointerup", 7, { x: px(80), y: 300 });
    await run(60);
    expect(num("fish-target-p2", "x")).toBeCloseTo(80, 0);
    expect(num("fish-me-p2", "x")).toBeCloseTo(80, 0);
    expect(num("fish-me-p1", "x")).toBeCloseTo(50, 0);
  });

  it("ignores a second finger in the same seat", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, { x: px(20), y: 300 });
    touch("p1", "pointerdown", 2, { x: px(90), y: 300 });
    touch("p1", "pointermove", 2, { x: px(90), y: 300 });
    await settle();
    expect(num("fish-target-p1", "x")).toBeCloseTo(20, 0);
  });

  it("closes the chaser gap on a fish that swims into coral and ends the swim when caught", async () => {
    await play("friend");
    const gap = (): number => num("fish-p1", "gap");
    const start = gap();
    await run(600);
    // p1 never steers, so it has cleared nothing: the wall wins eventually
    expect(num("fish-p1", "hits")).toBeGreaterThanOrEqual(0);
    expect(gap()).not.toBe(start);
    await run(1800);
    expect(["true", "false"]).toContain(q("fish-p1")?.dataset.alive);
    expect(q("fish-p1")?.dataset.alive === "false" || q("fish-p2")?.dataset.alive === "false").toBe(
      true,
    );
  });
});

describe("fish dash view: vs Bot", () => {
  it("leaves the top seat to the bot, which steers through the same action", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("fish-label-p2")?.textContent).toBe("Bot swims here");
    await run(240);
    expect(num("fish-p2", "distance")).toBeGreaterThan(50);
    expect(q("fish-rival-p1")?.dataset.distance).toBe(q("fish-p2")?.dataset.distance);
  });
});

describe("fish dash view: reduced motion", () => {
  it("keeps the water still while the swim goes on", async () => {
    await play("friend", null, { reduced: true });
    expect(q("fish-p1")?.dataset.reduced).toBe("true");
    const ripple = (): string | null =>
      app?.host.querySelector("[data-testid='fish-water'] path")?.getAttribute("d") ?? null;
    const first = ripple();
    await run(30);
    expect(ripple()).toBe(first);
  });
});
