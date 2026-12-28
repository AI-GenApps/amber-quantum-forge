import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { arcPath, drawnMeter, loserOf, potatoLayout, potatoPoint } from "./layout";

const entry: GameEntry = {
  id: 83,
  slug: "hot-potato",
  name: "Hot Potato",
  archetype: "RT",
  minTouchPoints: 2,
  hasBot: true,
  batch: 4,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;

beforeEach(() => {
  // jsdom has no layout: give every touch zone the size the shell would give a seat.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
    left: 0,
    top: 0,
    right: 390,
    bottom: 380,
    x: 0,
    y: 0,
    width: 390,
    height: 380,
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
const bar = (seat: "p1" | "p2"): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='hp-${seat}'] [data-testid='throw-bar']`) ??
  null;
const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "hot-potato", mode, level, seed: 3 });
  await settle();
  await settle();
  app.frames(190);
  await settle();
  return app;
};

const tap = (seat: "p1" | "p2", id = 1): void => {
  for (const type of ["pointerdown", "pointerup"]) {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: 120,
        clientY: 90,
      }),
    );
  }
};

/** Steps one frame at a time until the holder's marker is (or is not) inside the green zone. */
const waitForZone = async (inZone: boolean, seat: "p1" | "p2" = "p1"): Promise<void> => {
  for (let i = 0; i < 300; i += 1) {
    if (bar(seat)?.dataset.state === "own" && bar(seat)?.dataset.inZone === String(inZone)) return;
    app?.frames(1);
    await pause();
  }
  throw new Error(`the marker never ${inZone ? "entered" : "left"} the zone for ${seat}`);
};

describe("hot potato view: layout", () => {
  const layout = potatoLayout({ width: 390, height: 380 });
  const view = (overrides: Record<string, unknown>) =>
    ({
      you: "p1",
      tick: 0,
      holder: "p1",
      flight: null,
      meter: null,
      heat: "warm",
      locks: { p1: 0, p2: 0 },
      passes: 0,
      throws: { p1: 0, p2: 0 },
      exploded: false,
      ...overrides,
    }) as Parameters<typeof potatoPoint>[1];

  it("keeps the bar at least 40 pt wide in its zone and under 300 pt", () => {
    expect(layout.bar.width).toBeLessThanOrEqual(300);
    expect(layout.bar.width * 0.14).toBeGreaterThanOrEqual(40);
  });

  it("holds the potato in the holder's hands and peeks it in for the rival", () => {
    expect(potatoPoint(layout, view({}), "p1", false).point).toEqual(layout.hands);
    const far = potatoPoint(layout, view({ holder: "p2" }), "p1", false);
    expect(far.point).toEqual(layout.far);
    expect(far.size).toBeLessThan(1);
  });

  it("flies toward the catching seat, and jumps to the end with reduced motion", () => {
    const toMe = view({ holder: null, flight: { to: "p1", left: 15 } });
    const mid = potatoPoint(layout, toMe, "p1", false).point;
    expect(mid.y).toBeGreaterThan(layout.far.y);
    expect(mid.y).toBeLessThan(layout.hands.y);
    expect(potatoPoint(layout, toMe, "p1", true).point).toEqual(layout.hands);
    const away = view({ holder: null, flight: { to: "p2", left: 30 } });
    expect(potatoPoint(layout, away, "p1", false).point.y).toBeCloseTo(layout.hands.y);
  });

  it("mirrors the rival's bar and names the loser of the blast", () => {
    const meter = {
      pos: 0.2,
      dir: 1 as const,
      phase: 0,
      period: 84,
      zoneStart: 0.1,
      zoneWidth: 0.26,
      inZone: true,
    };
    expect(drawnMeter(meter, true).pos).toBe(0.2);
    expect(drawnMeter(meter, false).pos).toBeCloseTo(0.8);
    expect(drawnMeter(meter, false).zoneStart).toBeCloseTo(0.64);
    expect(loserOf(view({ exploded: true, holder: null, flight: { to: "p2", left: 3 } }))).toBe(
      "p2",
    );
    expect(loserOf(view({ holder: "p1" }))).toBeNull();
    expect(arcPath(0, 0, 10, 0, 90).startsWith("M10.00 0.00 A10 10")).toBe(true);
  });
});

describe("hot potato view: vs Friend", () => {
  it("draws the potato and a bar in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("hp-p1")?.dataset.holder).toBe("p1");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='hp-p2']"),
    ).not.toBeNull();
    expect(bar("p1")?.dataset.state).toBe("own");
    expect(bar("p2")?.dataset.state).toBe("rival");
    expect(q("hp-label-p2")?.textContent).toBe("Hold tight");
  });

  it("sends the potato across on a tap inside the green zone", async () => {
    await play("friend");
    await waitForZone(true);
    tap("p1");
    await settle();
    expect(q("hp-p1")?.dataset.throws).toBe("1");
    expect(q("hp-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(q("hp-label-p2")?.textContent).toBe("Catch it!");
    expect(q("hp-label-p1")?.textContent).toBe("In the air");
    app?.frames(32);
    await settle();
    expect(q("hp-p2")?.dataset.holder).toBe("p2");
    expect(bar("p2")?.dataset.state).toBe("own");
    expect(app?.audioPlayed).toContain("tap");
  });

  it("locks the holder out after a tap outside the zone", async () => {
    await play("friend");
    await waitForZone(false);
    tap("p1");
    await settle();
    expect(q("hp-p1")?.dataset.holder).toBe("p1");
    expect(q("hp-label-p1")?.textContent).toBe("Fumble!");
    expect(app?.audioPlayed).toContain("miss");
    await waitForZone(true).catch(() => undefined);
    tap("p1", 2);
    await settle();
    expect(q("hp-p1")?.dataset.throws).toBe("0");
  });

  it("does nothing when the seat without the potato taps", async () => {
    await play("friend");
    const before = app?.audioPlayed.length;
    tap("p2");
    tap("p2", 2);
    await settle();
    expect(q("hp-p2")?.dataset.holder).toBe("p1");
    expect(q("hp-label-p2")?.textContent).toBe("Hold tight");
    expect(app?.audioPlayed.length).toBe(before);
  });

  it("blows up in the hands of the holder when the fuse ends", async () => {
    await play("friend");
    for (let i = 0; i < 900 && q("match")?.dataset.phase !== "round-end"; i += 1) {
      app?.frames(1);
      if (i % 10 === 0) await pause();
    }
    await settle();
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("hp-p1")?.dataset.state).toBe("lost");
    expect(q("hp-p2")?.dataset.state).toBe("won");
    expect(q("hp-label-p1")?.textContent).toBe("Boom! Too slow");
    expect(q("hp-label-p2")?.textContent).toBe("Safe!");
    expect(q("smoke")).not.toBeNull();
    expect(app?.audioPlayed).toContain("hit");
  });

  it("never shows the hidden fuse, only a heat level", async () => {
    await play("friend");
    expect(["warm", "hot", "flaming"]).toContain(q("potato")?.dataset.heat);
    app?.frames(500);
    await settle();
    expect(["hot", "flaming"]).toContain(q("hp-p1")?.className.match(/hp--(hot|flaming)/)?.[1]);
  });
});

describe("hot potato view: vs Bot", () => {
  it("leaves the top seat to the bot, which throws the potato back", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    await waitForZone(true);
    tap("p1");
    await settle();
    app?.frames(32);
    await settle();
    expect(q("hp-p2")?.dataset.holder).toBe("p2");
    expect(q("hp-label-p2")?.textContent).toBe("Bot is aiming");
    for (let i = 0; i < 120 && q("hp-p2")?.dataset.throws === "0"; i += 1) {
      app?.frames(3);
      await pause();
    }
    expect(Number(q("hp-p2")?.dataset.throws)).toBeGreaterThan(0);
  });
});

describe("hot potato view: reduced motion", () => {
  it("keeps the potato still while it heats up", async () => {
    await play("friend", null, { reduced: true });
    expect(q("hp-p1")?.className).toContain("hp--still");
    expect(q("potato")?.firstElementChild?.getAttribute("class")).toContain("hp-potato--still");
    expect(q("hp-p1")?.className).toContain("hp--warm");
  });
});
