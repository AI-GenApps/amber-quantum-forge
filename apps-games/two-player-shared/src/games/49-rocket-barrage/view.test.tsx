import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  aimOnScreen,
  BURST_TICKS,
  fieldLayout,
  reloadShare,
  restAngle,
  rocketAngle,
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

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };

const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

/** A press anywhere in a seat's half, with its own pointer id. */
const press = (seat: Seat, id = seat === "p1" ? 1 : 2, at = { x: 200, y: 120 }): void => {
  for (const type of ["pointerdown", "pointerup"]) {
    sizeZone(seat).dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: at.x,
        clientY: at.y,
      }),
    );
  }
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(49, "AS", {
    slug: "rocket-barrage",
    name: "Rocket Barrage",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "rocket-barrage", mode, level, seed: 7 });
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

const rockets = (seat: Seat): number => Number(q(`rocket-flying-${seat}`)?.dataset.count ?? "-1");
const hits = (seat: Seat): number => Number(text(`rocket-hits-${seat}`));
const wheelX = (id: string): number => Number(q(id)?.dataset.x);

/** Both seats fire whenever they can until a hit lands (or the time is up); true when one did. */
const barrageUntilHit = async (limit = 60): Promise<boolean> => {
  for (let round = 0; round < limit; round += 1) {
    press("p1");
    press("p2");
    for (let chunk = 0; chunk < 10; chunk += 1) {
      await run(5);
      if (hits("p1") + hits("p2") > 0) return true;
    }
  }
  return false;
};

describe("Rocket Barrage view: maths", () => {
  it("fits the field inside phone sized seats with room for the side column", () => {
    for (const size of [REGION, { width: 320, height: 300 }, { width: 430, height: 440 }]) {
      const layout = fieldLayout(size);
      expect(layout.left).toBeGreaterThanOrEqual(8 - 0.001);
      expect(layout.left + layout.width).toBeLessThanOrEqual(size.width);
      expect(layout.top).toBeGreaterThanOrEqual(0);
      expect(layout.top + layout.height).toBeLessThanOrEqual(size.height);
      expect(layout.left).toBeGreaterThanOrEqual(56);
      const corner = toPixels(layout, 100, 160);
      expect(corner.x).toBeCloseTo(layout.left + layout.width, 5);
    }
  });

  it("points a rocket along its velocity and tilts the wheel's rocket by the heading", () => {
    expect(rocketAngle({ vx: 0, vy: -1 })).toBeCloseTo(0, 5);
    expect(rocketAngle({ vx: 1, vy: 0 })).toBeCloseTo(90, 5);
    expect(rocketAngle({ vx: 0, vy: 1 })).toBeCloseTo(180, 5);
    expect(restAngle(30, true)).toBe(30);
    expect(restAngle(30, false)).toBe(210);
    const own = aimOnScreen(30, true);
    expect(own.x).toBeCloseTo(0.5, 5);
    expect(own.y).toBeLessThan(0);
    const rival = aimOnScreen(30, false);
    expect(rival.x).toBeCloseTo(-0.5, 5);
    expect(rival.y).toBeGreaterThan(0);
  });

  it("fills the reload ring from 0 to 1", () => {
    expect(reloadShare(48, 48)).toBe(0);
    expect(reloadShare(24, 48)).toBe(0.5);
    expect(reloadShare(0, 48)).toBe(1);
  });
});

describe("Rocket Barrage view: vs Friend", () => {
  it("draws the field in each seat with its own launcher at the bottom, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='rocket-seat-p2']"),
    ).not.toBeNull();
    expect(text("rocket-label-p1")).toBe("Tap to fire");
    expect(text("rocket-label-p2")).toBe("Tap to fire");
    // Each seat's own wheel is the other seat's rival wheel, turned half a turn.
    expect(wheelX("rocket-wheel-me-p1") + wheelX("rocket-wheel-rival-p2")).toBeCloseTo(100, 0);
    expect(wheelX("rocket-wheel-me-p2") + wheelX("rocket-wheel-rival-p1")).toBeCloseTo(100, 0);
    expect(q("rocket-coin")).not.toBeNull();
    expect(q("rocket-aim-p1")).not.toBeNull();
  });

  it("fires on a press, shows the rocket in both seats and fills the reload ring", async () => {
    await play("friend");
    press("p1");
    await run(2);
    expect(rockets("p1")).toBe(1);
    expect(rockets("p2")).toBe(1);
    expect(
      app?.host.querySelector("[data-testid='rocket-flying-p1'] [data-mine='true']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-testid='rocket-flying-p2'] [data-mine='false']"),
    ).not.toBeNull();
    expect(text("rocket-label-p1")).toBe("Reloading");
    expect(Number(q("rocket-reload-p1")?.dataset.share)).toBeLessThan(1);
    expect(app?.audioPlayed).toContain("tap");
    await run(60);
    expect(text("rocket-label-p1")).toBe("Tap to fire");
  });

  it("refuses a second press during the reload, from a second finger too", async () => {
    await play("friend");
    press("p1", 1);
    press("p1", 3);
    await run(2);
    expect(rockets("p1")).toBe(1);
    expect(q("rocket-hits-p1")?.className).toContain("rb-hits--dull");
  });

  it("lets both seats fire at the same time with a finger each", async () => {
    await play("friend");
    press("p1", 1);
    press("p2", 2);
    await run(2);
    expect(rockets("p1")).toBe(2);
    expect(rockets("p2")).toBe(2);
    expect(
      app?.host.querySelectorAll("[data-testid='rocket-flying-p1'] [data-mine='false']"),
    ).toHaveLength(1);
  });

  it("tilts the rocket on the wheel as the aim sweeps", async () => {
    await play("friend");
    const first = q("rocket-rest-me-p1")?.dataset.heading;
    await run(20);
    expect(q("rocket-rest-me-p1")?.dataset.heading).not.toBe(first);
  });

  it("counts a hit for the shooter, flashes the wheel and bursts confetti in both seats", async () => {
    await play("friend");
    const landed = await barrageUntilHit();
    expect(landed).toBe(true);
    const total = hits("p1") + hits("p2");
    expect(total).toBeGreaterThan(0);
    expect(q("rocket-burst")).not.toBeNull();
    expect(Number(text("rocket-rival-p2"))).toBe(hits("p1"));
    expect(Number(text("rocket-rival-p1"))).toBe(hits("p2"));
  });
});

describe("Rocket Barrage view: vs Bot", () => {
  it("leaves the top seat to the bot, which fires through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(text("rocket-label-p2")).toBe("Bot fires here");
    let botFired = false;
    for (let step = 0; step < 120 && !botFired; step += 1) {
      await run(10);
      botFired =
        app?.host.querySelector("[data-testid='rocket-flying-p1'] [data-mine='false']") != null;
    }
    expect(botFired).toBe(true);
  });

  it("lets the player fire against the bot", async () => {
    await play("bot", 1);
    press("p1");
    await run(2);
    expect(rockets("p1")).toBeGreaterThanOrEqual(1);
    expect(
      app?.host.querySelector("[data-testid='rocket-flying-p1'] [data-mine='true']"),
    ).not.toBeNull();
  });
});

describe("Rocket Barrage view: reduced motion", () => {
  it("still plays, with no confetti burst on a hit", async () => {
    await play("friend", null, true);
    expect(q("rocket-seat-p1")?.dataset.reduced).toBe("true");
    const landed = await barrageUntilHit();
    expect(landed).toBe(true);
    expect(q("rocket-burst")).toBeNull();
    expect(BURST_TICKS).toBeGreaterThan(0);
  });
});
