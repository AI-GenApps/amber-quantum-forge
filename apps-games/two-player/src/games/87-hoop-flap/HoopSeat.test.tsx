import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { courtToRegion, flapped, labelFor, SCENE, sceneFit } from "./court";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const tap = (seat: Seat, id = 1, up = true): void => {
  for (const type of up ? ["pointerdown", "pointerup"] : ["pointerdown"]) {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: 9,
        clientY: 9,
      }),
    );
  }
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(87, "RT", {
    slug: "hoop-flap",
    name: "Hoop Flap",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "hoop-flap", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

/** Long enough for the view to redraw; the full settle is for effects. */
const quick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const num = (id: string, key: "x" | "y" | "flaps"): number => Number(q(id)?.dataset[key]);
const baskets = (seat: Seat): number => Number(q(`hoop-${seat}`)?.dataset.baskets);

/** A simple player: flap whenever the ball sinks below a little above the ring, then let it drop in. */
const autopilot = async (seat: Seat, until: () => boolean, rounds = 1500): Promise<void> => {
  for (let i = 0; i < rounds && !until(); i += 1) {
    const ball = { x: num(`hoop-ball-${seat}`, "x"), y: num(`hoop-ball-${seat}`, "y") };
    const ring = { x: num(`hoop-ring-${seat}`, "x"), y: num(`hoop-ring-${seat}`, "y") };
    const lined = Math.abs(ball.x - ring.x) < 25;
    if (ball.y > ring.y - 30 && (!lined || ball.y > ring.y + 5)) tap(seat);
    app?.frames(3);
    await quick();
  }
};

describe("hoop flap view: court maths", () => {
  it("fits the court in a seat region and places particles on it", () => {
    const fit = sceneFit({ width: 390, height: 380 });
    expect(fit.scale).toBeCloseTo(380 / SCENE.height, 5);
    expect(courtToRegion({ width: 390, height: 380 }, { x: 0, y: 0 })).toEqual({
      x: fit.left,
      y: fit.top,
    });
  });

  it("sees a flap as an upward speed jump but not a floor bounce", () => {
    expect(flapped(null, { y: 100, vy: -300 })).toBe(false);
    expect(flapped({ y: 100, vy: 200 }, { y: 100, vy: -290 })).toBe(true);
    expect(flapped({ y: 100, vy: 200 }, { y: 100, vy: 205 })).toBe(false);
    expect(flapped({ y: 385, vy: 500 }, { y: 386, vy: -300 })).toBe(false);
  });

  it("words the line under the court", () => {
    const view = { you: "p1", winner: null } as const;
    expect(labelFor(view, "playing", false).text).toBe("Tap to flap");
    expect(labelFor(view, "countdown", false).text).toBe("Get ready");
    expect(labelFor(view, "playing", true).text).toBe("Bot flaps here");
    expect(labelFor({ ...view, winner: "p1" }, "round-end", false).tone).toBe("won");
    expect(labelFor({ ...view, winner: "p2" }, "round-end", false).tone).toBe("lost");
    expect(labelFor({ ...view, winner: "draw" }, "match-end", false).text).toBe("Dead heat");
  });
});

describe("hoop flap view: vs Friend", () => {
  it("shows a court in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("hoop-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='hoop-p2']"),
    ).not.toBeNull();
    expect(q("hoop-ball-p2")).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("hoop-label-p1")?.textContent).toBe("Tap to flap");
  });

  it("lifts only the ball of the seat that tapped", async () => {
    await play("friend");
    const start = num("hoop-ball-p1", "y");
    expect(num("hoop-ball-p2", "y")).toBeCloseTo(start, 3);
    tap("p1");
    app?.frames(6);
    await settle();
    expect(num("hoop-ball-p1", "y")).toBeLessThan(num("hoop-ball-p2", "y") - 5);
    expect(num("hoop-ball-p1", "flaps")).toBeGreaterThan(0);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("flaps for the top seat in its own frame", async () => {
    await play("friend");
    tap("p2");
    app?.frames(6);
    await settle();
    expect(num("hoop-ball-p2", "y")).toBeLessThan(num("hoop-ball-p1", "y") - 5);
  });

  it("ignores a second finger while the first is down", async () => {
    await play("friend");
    tap("p1", 1, false);
    tap("p1", 2);
    await settle();
    app?.frames(2);
    await settle();
    expect(num("hoop-ball-p1", "flaps")).toBeLessThanOrEqual(1);
    expect(app?.audioPlayed.filter((id) => id === "tap")).toHaveLength(1);
  });

  it("counts a basket, shows the burst and plays the score sound", async () => {
    await play("friend");
    await autopilot("p1", () => baskets("p1") > 0);
    expect(baskets("p1")).toBeGreaterThan(0);
    expect(q("hoop-count-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(baskets("p1")),
    );
    expect(q("hoop-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(baskets("p1")),
    );
    expect(app?.audioPlayed).toContain("score");
    expect(q("hoop-ring-p1")?.dataset.active).toBe("false");
    expect(q("hoop-burst-p1")).not.toBeNull();
    app?.frames(40);
    await settle();
    expect(q("hoop-ring-p1")?.dataset.active).toBe("true");
    expect(q("hoop-burst-p1")).toBeNull();
  });

  it("ends the match at ten baskets and ignores later taps", async () => {
    await play("friend");
    await autopilot("p1", () => q("match")?.dataset.phase !== "playing", 6000);
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("hoop-p1")?.dataset.state).toBe("won");
    expect(q("hoop-p2")?.dataset.state).toBe("lost");
    expect(baskets("p1")).toBe(10);
    expect(q("hoop-label-p1")?.textContent).toBe("First to 10!");
    expect(q("hoop-label-p2")?.textContent).toBe("Red got there first");
    const flaps = num("hoop-ball-p1", "flaps");
    tap("p1");
    app?.frames(6);
    await settle();
    expect(num("hoop-ball-p1", "flaps")).toBe(flaps);
  });
});

describe("hoop flap view: vs Bot", () => {
  it("leaves the top seat to the bot, which flaps and scores through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("hoop-label-p2")?.textContent).toBe("Bot flaps here");
    for (let i = 0; i < 300 && baskets("p2") === 0; i += 1) {
      app?.frames(6);
      await settle();
    }
    expect(num("hoop-ball-p2", "flaps")).toBeGreaterThan(0);
    expect(baskets("p2")).toBeGreaterThan(0);
    expect(q("hoop-rival-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(baskets("p2")),
    );
  });

  it("starts the human seat with a flap pad too", async () => {
    await play("bot", 1);
    expect(q("zone-p1")?.dataset.disabled).toBeUndefined();
    tap("p1");
    app?.frames(6);
    await settle();
    expect(num("hoop-ball-p1", "flaps")).toBeGreaterThan(0);
  });
});

describe("hoop flap view: reduced motion", () => {
  it("still counts flaps but holds the wings still", async () => {
    await play("friend", null, { reduced: true });
    tap("p1");
    app?.frames(4);
    await settle();
    expect(q("hoop-p1")?.dataset.reduced).toBe("true");
    expect(q("hoop-ball-p1")?.dataset.flaps).toBeDefined();
    expect(app?.audioPlayed).toContain("tap");
  });
});
