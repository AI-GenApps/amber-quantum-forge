import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { dotStates, flightProgress, logLayout, seatAngle, stuckPlace } from "./geometry";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] => [
  ...(app?.host.querySelectorAll<HTMLElement>(selector) ?? []),
];

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

const tap = (seat: Seat, id = 1): void => {
  for (const type of ["pointerdown", "pointerup"]) {
    sizeZone(seat).dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: 190,
        clientY: 250,
      }),
    );
  }
};

const dots = (seat: Seat, state: string): number =>
  all(`[data-testid^='ammo-${seat}-'][data-dot='${state}']`).length;
const score = (seat: Seat): number =>
  Number(q(`knife-score-${seat}`)?.querySelector(".duo-hud__value")?.textContent ?? Number.NaN);

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(30, "RT", {
    slug: "knife-toss",
    name: "Knife Toss",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "knife-toss", mode, level, seed: 11 });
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

describe("Knife Toss view: log maths", () => {
  it("turns the world by half a turn for the top seat only", () => {
    expect(seatAngle("p1", 270)).toBe(270);
    expect(seatAngle("p2", 90)).toBe(270);
    expect(stuckPlace("p1", 100, 170)).toBe(270);
    expect(stuckPlace("p2", 100, 350)).toBe(270);
  });

  it("flies a blade from 0 to 1 over its flight", () => {
    expect(flightProgress({ seat: "p1", lands: 107 }, 100)).toBeCloseTo(0, 5);
    expect(flightProgress({ seat: "p1", lands: 107 }, 107)).toBe(1);
    expect(flightProgress({ seat: "p1", lands: 107 }, 120)).toBe(1);
  });

  it("lays the log, the waiting blade and the beads out inside the seat at phone sizes", () => {
    for (const size of [REGION, { width: 320, height: 300 }]) {
      const layout = logLayout(size);
      expect(layout.cy - layout.radius).toBeGreaterThanOrEqual(40);
      expect(layout.handY).toBeGreaterThan(layout.cy + layout.radius);
      expect(layout.handY + layout.bladeLength).toBeLessThan(layout.dotsY);
      expect(layout.dotsY).toBeLessThan(size.height);
    }
  });

  it("always shows seven beads: green stuck, dim lost, a ring in the air, the rest in hand", () => {
    const view = {
      stuck: { p1: 2, p2: 0 },
      lost: { p1: 1, p2: 0 },
      flying: [{ seat: "p1", lands: 9 }],
      hand: { p1: 3, p2: 7 },
    } as unknown as Parameters<typeof dotStates>[0];
    expect(dotStates(view, "p1")).toEqual([
      "stuck",
      "stuck",
      "lost",
      "flying",
      "hand",
      "hand",
      "hand",
    ]);
    expect(dotStates(view, "p2")).toEqual(Array(7).fill("hand"));
  });
});

describe("Knife Toss view: vs Friend", () => {
  it("draws the same log in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='knife-p2']"),
    ).not.toBeNull();
    expect(q("log-p1")?.dataset.angle).toBe(q("log-p2")?.dataset.angle);
    expect(all("[data-testid^='blade-p1-']")).toHaveLength(3);
    expect(all("[data-testid^='blade-p2-']")).toHaveLength(3);
    expect(dots("p1", "hand")).toBe(7);
    expect(q("knife-label-p1")?.textContent).toBe("Tap to throw");
  });

  it("throws a blade on a tap: one bead leaves the hand, then it sticks or clanks and shows in both seats", async () => {
    await play("friend");
    tap("p1");
    await settle();
    expect(dots("p1", "hand")).toBe(6);
    expect(dots("p1", "flying")).toBe(1);
    expect(q("flying-p1-p1")).not.toBeNull();
    expect(q("flying-p2-p1")).not.toBeNull();
    await run(12);
    expect(dots("p1", "flying")).toBe(0);
    expect(dots("p1", "stuck") + dots("p1", "lost")).toBe(1);
    const stuck = dots("p1", "stuck");
    expect(score("p1")).toBe(stuck);
    expect(all("[data-testid^='blade-p2-'][data-owner='p1']")).toHaveLength(stuck);
    expect(app?.audioPlayed).toContain(stuck === 1 ? "score" : "miss");
    expect(dots("p2", "hand")).toBe(7);
  });

  it("ignores a second tap inside the cooldown with only a dull flash", async () => {
    await play("friend");
    tap("p1", 1);
    tap("p1", 2);
    await settle();
    expect(dots("p1", "hand")).toBe(6);
    const hand = all("[data-testid^='ammo-p1-'][data-dot='hand']");
    expect(hand[0]?.getAttribute("r")).toBe("5");
  });

  it("lets both seats throw at once and keeps each tally in its own seat", async () => {
    await play("friend");
    tap("p1", 1);
    tap("p2", 2);
    await run(14);
    expect(dots("p1", "stuck") + dots("p1", "lost")).toBe(1);
    expect(dots("p2", "stuck") + dots("p2", "lost")).toBe(1);
    expect(score("p1")).toBe(dots("p1", "stuck"));
    expect(score("p2")).toBe(dots("p2", "stuck"));
    const thrown = all("[data-testid^='blade-p1-']").filter((b) => b.dataset.owner !== "log");
    expect(thrown).toHaveLength(dots("p1", "stuck") + dots("p2", "stuck"));
  });

  it("splits the log with a splinter burst once both hands are empty", async () => {
    await play("friend");
    for (let round = 0; round < 8; round += 1) {
      tap("p1", 1);
      tap("p2", 2);
      await run(13);
    }
    let seen = false;
    for (let i = 0; i < 40 && !seen; i += 1) {
      await run(1);
      seen = q("knife-p1")?.dataset.stage === "1";
    }
    expect(q("knife-p1")?.dataset.stage).toBe("1");
    expect(q("knife-p2")?.dataset.stage).toBe("1");
    await run(2);
    expect(q("log-splinters")).not.toBeNull();
    // A fresh log: seven new blades (a tap since the split may have used one) and the seeded obstacles.
    expect(dots("p1", "hand")).toBeGreaterThanOrEqual(5);
    expect(all("[data-testid^='blade-p1-']").length).toBeLessThanOrEqual(5);
  });
});

describe("Knife Toss view: vs Bot", () => {
  it("leaves the top seat to the bot, which throws through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("knife-label-p2")?.textContent).toBe("Bot throws here");
    await run(400);
    expect(dots("p2", "hand")).toBeLessThan(7);
    expect(q("knife-rival-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(score("p2")),
    );
  });

  it("lets the player throw against the bot", async () => {
    await play("bot", 1);
    tap("p1");
    await settle();
    expect(dots("p1", "hand")).toBe(6);
  });
});

describe("Knife Toss view: reduced motion", () => {
  it("still plays, without the splinter burst", async () => {
    await play("friend", null, true);
    for (let round = 0; round < 8; round += 1) {
      tap("p1", 1);
      tap("p2", 2);
      await run(13);
    }
    await run(10);
    expect(q("knife-p1")?.dataset.stage).toBe("1");
    expect(q("log-splinters")).toBeNull();
  });
});
