import type { BikeView } from "@web-games/two-player-core/games/69-wheelie";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { BUTTON, capShare, clock, labelFor, pedalAt } from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

/** Fires a pointer at a point of the seat's own frame (the jsdom box is empty, so seat 2 mirrors to negatives). */
const touch = (
  seat: "p1" | "p2",
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  at: { x: number; y: number },
): void => {
  const sign = seat === "p1" ? 1 : -1;
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: at.x * sign,
      clientY: at.y * sign,
    }),
  );
};
const THROTTLE = { x: BUTTON.throttle.x, y: BUTTON.throttle.y };
const BRAKE = { x: BUTTON.brake.x, y: BUTTON.brake.y };

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(69, "RT", {
    slug: "wheelie",
    name: "One-Wheel Wonder",
    minTouchPoints: 4,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "wheelie", mode, level, seed: 3 });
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

const angle = (seat: "p1" | "p2"): number => Number(q(`wheelie-bike-${seat}`)?.dataset.angle);

const bike = (over: Partial<BikeView>): BikeView => ({
  a: 0,
  w: 0,
  throttle: false,
  brake: false,
  phase: "flat",
  upAt: null,
  time: 0,
  done: false,
  held: 0,
  ...over,
});

describe("wheelie view: maths", () => {
  it("maps the lower left and right of the seat to the two pedals", () => {
    const size = { width: 390, height: 380 };
    expect(pedalAt({ x: 40, y: 300 }, size)).toBe("brake");
    expect(pedalAt({ x: 350, y: 300 }, size)).toBe("throttle");
    expect(pedalAt({ x: 195, y: 300 }, size)).toBeNull();
    expect(pedalAt({ x: 40, y: 100 }, size)).toBeNull();
  });

  it("words the bike states and formats times", () => {
    expect(labelFor(bike({}), false, 120).text).toBe("Hold the throttle! 2s");
    expect(labelFor(bike({}), true, 120).text).toBe("Bot is lifting off");
    expect(labelFor(bike({ phase: "up" }), false, 0).text).toBe("Hold it up!");
    expect(labelFor(bike({ phase: "landed", time: 90 }), false, 0).text).toBe("Wheel down at 1.5s");
    expect(labelFor(bike({ phase: "over", time: 30 }), false, 0).text).toBe("Looped out at 0.5s");
    expect(labelFor(bike({ phase: "capped", time: 1200 }), false, 0).tone).toBe("won");
    expect(labelFor(bike({ phase: "missed" }), false, 0).text).toBe("Never lifted off");
    expect(clock(75)).toBe("1.3s");
    expect(capShare(2400)).toBe(1);
  });
});

describe("wheelie view: vs Friend", () => {
  it("shows a bike, gauge and two pads in each seat, the top copy turned", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='wheelie-p2']"),
    ).not.toBeNull();
    expect(q("wheelie-bike-p1")).not.toBeNull();
    expect(q("wheelie-throttle-p1")).not.toBeNull();
    expect(q("wheelie-brake-p2")).not.toBeNull();
    expect(q("wheelie-label-p1")?.textContent).toMatch(/^Hold the throttle!/);
  });

  it("lifts the front wheel while the throttle is held and shows it in both seats", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, THROTTLE);
    await run(40);
    expect(q("wheelie-p1")?.dataset.throttle).toBe("true");
    expect(q("wheelie-throttle-p1")?.dataset.pressed).toBe("true");
    expect(angle("p1")).toBeGreaterThan(15);
    expect(q("wheelie-bike-p1")?.dataset.phase).toBe("up");
    expect(Number(q("wheelie-time-p1")?.dataset.steps)).toBeGreaterThan(0);
    expect(q("wheelie-mini-p2")?.dataset.phase).toBe("up");
    expect(q("wheelie-rival-p2")?.dataset.time).toBe(q("wheelie-time-p1")?.dataset.steps);
    expect(angle("p2")).toBe(0);
    expect(q("wheelie-label-p1")?.textContent).toBe("Hold it up!");
  });

  it("loops out when the throttle is never eased and ends that run", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, THROTTLE);
    await run(160);
    expect(q("wheelie-bike-p1")?.dataset.phase).toBe("over");
    expect(q("wheelie-label-p1")?.textContent).toMatch(/^Looped out at/);
    expect(app?.audioPlayed).toContain("hit");
  });

  it("brakes the nose down and treats two pads held together as two fingers of one seat", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, THROTTLE);
    await run(30);
    const high = angle("p1");
    touch("p1", "pointerdown", 2, BRAKE);
    touch("p1", "pointerdown", 3, { x: 200, y: 300 });
    await settle();
    expect(q("wheelie-p1")?.dataset.brake).toBe("true");
    expect(q("wheelie-p1")?.dataset.throttle).toBe("true");
    expect(q("zone-p1")?.dataset.pointers).toBe("2");
    touch("p1", "pointerup", 1, THROTTLE);
    await run(30);
    expect(q("wheelie-p1")?.dataset.throttle).toBe("false");
    expect(angle("p1")).toBeLessThan(high + 40);
    touch("p1", "pointerup", 2, BRAKE);
    await settle();
    expect(q("wheelie-p1")?.dataset.brake).toBe("false");
  });

  it("reads each seat's pads in its own frame", async () => {
    await play("friend");
    touch("p2", "pointerdown", 4, THROTTLE);
    await run(40);
    expect(q("wheelie-p2")?.dataset.throttle).toBe("true");
    expect(q("wheelie-p1")?.dataset.throttle).toBe("false");
    expect(angle("p2")).toBeGreaterThan(15);
    expect(angle("p1")).toBe(0);
    touch("p2", "pointerup", 4, THROTTLE);
    await settle();
    expect(q("wheelie-p2")?.dataset.throttle).toBe("false");
  });

  it("swaps pedals when a finger slides from one pad to the other", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, BRAKE);
    await settle();
    expect(q("wheelie-p1")?.dataset.brake).toBe("true");
    touch("p1", "pointermove", 1, THROTTLE);
    await settle();
    expect(q("wheelie-p1")?.dataset.brake).toBe("false");
    expect(q("wheelie-p1")?.dataset.throttle).toBe("true");
  });
});

describe("wheelie view: vs Bot", () => {
  it("leaves the top seat to the bot, which lifts through the same hold action", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("wheelie-label-p2")?.textContent).toMatch(/^Bot is/);
    await run(60);
    expect(angle("p2")).toBeGreaterThan(5);
    expect(Number(q("wheelie-time-p2")?.dataset.steps)).toBeGreaterThanOrEqual(0);
    expect(q("wheelie-rival-p1")?.dataset.time).toBe(q("wheelie-time-p2")?.dataset.steps);
  });
});

describe("wheelie view: reduced motion", () => {
  it("keeps the road still", async () => {
    await play("friend", null, { reduced: true });
    expect(q("wheelie-p1")?.dataset.reduced).toBe("true");
    const dash = () =>
      app?.host
        .querySelector("[data-testid='wheelie-scene'] rect[height='4'][width='28']")
        ?.getAttribute("x");
    const first = dash();
    await run(20);
    expect(dash()).toBe(first);
  });
});
