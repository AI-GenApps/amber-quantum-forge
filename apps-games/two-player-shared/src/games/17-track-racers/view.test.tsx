import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { BEND_RADIUS, carPose, LANE_DRAW, trackLayout } from "./geometry";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

const touch = (seat: Seat, type: string, id = 1, x = 200, y = 200): void => {
  sizeZone(seat).dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};

/** The distance along the loop of `who`'s car as drawn in `seat`'s own region. */
const carS = (seat: Seat, who: Seat = seat): number =>
  Number(q(`car-${seat}-${who}`)?.dataset.s ?? Number.NaN);

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(17, "RT", {
    slug: "track-racers",
    name: "Track Racers",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "track-racers", mode, level, seed: 5 });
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

describe("Track Racers view: loop maths", () => {
  it("closes the loop and keeps the bends joined to the straights", () => {
    const start = carPose(0, 0);
    const end = carPose(1399.999, 0);
    expect(Math.hypot(start.x - end.x, start.y - end.y)).toBeLessThan(0.5);
    for (const edge of [400, 700, 1100]) {
      const before = carPose(edge - 0.001, 0);
      const after = carPose(edge + 0.001, 0);
      expect(Math.hypot(before.x - after.x, before.y - after.y)).toBeLessThan(0.1);
    }
  });

  it("puts the two lanes side by side without touching", () => {
    for (const s of [0, 200, 550, 900, 1250]) {
      const a = carPose(s, LANE_DRAW.p1);
      const b = carPose(s, LANE_DRAW.p2);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(40, 0);
    }
    expect(carPose(550, 0).x).toBeGreaterThan(0);
    expect(carPose(0, 0).y).toBeCloseTo(BEND_RADIUS, 5);
  });

  it("fits the loop above the readouts at phone and small sizes", () => {
    for (const size of [REGION, { width: 320, height: 300 }]) {
      const layout = trackLayout(size);
      expect(layout.scale).toBeGreaterThan(0.4);
      expect(layout.cy * 2).toBeLessThanOrEqual(size.height);
    }
  });
});

describe("Track Racers view: vs Friend", () => {
  it("draws the loop and both cars in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='racer-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(app?.host.querySelectorAll(`[data-testid^='car-${seat}-']`)).toHaveLength(2);
      expect(q(`racer-label-${seat}`)?.textContent).toBe("Hold to race");
      expect(q(`lap-${seat}`)?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    }
    expect(app?.host.querySelector("[data-testid='track-loop']")).not.toBeNull();
  });

  it("drives a seat's car only while its finger is down", async () => {
    await play("friend");
    expect(carS("p1")).toBe(0);
    touch("p1", "pointerdown");
    await run(60);
    const moving = carS("p1");
    expect(moving).toBeGreaterThan(30);
    expect(carS("p2")).toBe(0);
    expect(carS("p1", "p1")).toBe(carS("p2", "p1"));
    expect(Number(q("speed-p1")?.getAttribute("width"))).toBeGreaterThan(0);
    touch("p1", "pointerup");
    await run(120);
    const coasted = carS("p1");
    await run(60);
    expect(carS("p1")).toBe(coasted);
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
  });

  it("lets both seats race at once, each with its own finger", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1);
    touch("p2", "pointerdown", 2);
    await run(60);
    expect(carS("p1")).toBeGreaterThan(30);
    expect(carS("p2")).toBeGreaterThan(30);
    expect(q("zone-p1")?.dataset.pointers).toBe("1");
    expect(q("zone-p2")?.dataset.pointers).toBe("1");
  });

  it("keeps the throttle on with a second finger down and lifts only with the first", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1);
    touch("p1", "pointerdown", 2);
    await run(30);
    touch("p1", "pointerup", 2);
    await run(30);
    expect(carS("p1")).toBeGreaterThan(5);
    const during = carS("p1");
    await run(30);
    expect(carS("p1")).toBeGreaterThan(during);
  });

  it("lifts when the finger wanders off its half", async () => {
    await play("friend");
    touch("p1", "pointerdown");
    await run(30);
    touch("p1", "pointermove", 1, 500, 200);
    await run(240);
    const settled = carS("p1");
    await run(60);
    expect(carS("p1")).toBe(settled);
  });

  it("shows the flame warning on a fast car heading into a bend, and spins a hot one out", async () => {
    await play("friend");
    expect(app?.host.querySelector("[data-testid='car-flames']")).toBeNull();
    touch("p1", "pointerdown");
    await run(150);
    expect(app?.host.querySelector("[data-testid='car-flames']")).not.toBeNull();
    let hottest = 0;
    let spun = false;
    for (let i = 0; i < 100; i += 1) {
      await run(5);
      hottest = Math.max(hottest, Number(q("heat-p1")?.dataset.heat));
      spun ||= q("racer-label-p1")?.textContent === "Spun out!";
    }
    expect(hottest).toBeGreaterThan(50);
    expect(spun).toBe(true);
  });

  it("takes the throttle for a finger that was already down when the lights went out", async () => {
    const entry = makeEntry(17, "RT", {
      slug: "track-racers",
      name: "Track Racers",
      minTouchPoints: 2,
      load: async () => ({ game }),
    });
    app = await mountApp({ sandbox: [entry] });
    app.services.router.push("play", {
      slug: "track-racers",
      mode: "friend",
      level: null,
      seed: 5,
    });
    await settle();
    await settle();
    touch("p1", "pointerdown");
    app.frames(30);
    await settle();
    expect(q("match")?.dataset.phase).toBe("countdown");
    app.frames(200);
    await settle();
    app.frames(30);
    await settle();
    expect(carS("p1")).toBeGreaterThan(0);
  });
});

describe("Track Racers view: vs Bot", () => {
  it("leaves the top seat to the bot, which drives through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("racer-label-p2")?.textContent).toBe("Bot drives here");
    await run(120);
    expect(carS("p2")).toBeGreaterThan(20);
    expect(carS("p1", "p2")).toBe(carS("p2"));
    expect(carS("p1")).toBe(0);
  });

  it("lets the player race the bot", async () => {
    await play("bot", 1);
    touch("p1", "pointerdown");
    await run(90);
    expect(carS("p1")).toBeGreaterThan(30);
    expect(q("lap-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
  });
});

describe("Track Racers view: reduced motion", () => {
  it("still plays and still warns with flames, without the flicker", async () => {
    await play("friend", null, true);
    touch("p1", "pointerdown");
    await run(150);
    expect(carS("p1")).toBeGreaterThan(100);
    const flames = app?.host.querySelector("[data-testid='car-flames']");
    expect(flames).not.toBeNull();
    const before = flames?.getAttribute("transform");
    await run(5);
    expect(app?.host.querySelector("[data-testid='car-flames']")?.getAttribute("transform")).toBe(
      before,
    );
  });
});
