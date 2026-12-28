import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  actorsOf,
  captionFor,
  conePath,
  frameFor,
  legEnded,
  litBy,
  secondsLeft,
  stickToSteer,
  toPixel,
} from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const zone = (seat: Seat): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};
const touch = (
  seat: Seat,
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  x: number,
  y: number,
): void => {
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

const at = (id: string): { x: number; y: number } => ({
  x: Number(q(id)?.dataset.x),
  y: Number(q(id)?.dataset.y),
});

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(48, "RP", {
    slug: "cop-and-robber",
    name: "Cop and Robber",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "cop-and-robber", mode, level, seed: 5 });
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

const CONE = { x: 50, y: 50, aim: 0, half: Math.PI / 7, length: 38 };

describe("cop and robber view: room maths", () => {
  it("fits the 100 by 160 room to the region with ground past the walls", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(380 / 160, 5);
    expect(frame.left).toBeLessThan(0);
    expect(frame.top).toBeCloseTo(0, 5);
    expect(toPixel(frame, { x: 50, y: 80 })).toEqual({ x: 195, y: 190 });
    expect(frameFor({ width: 200, height: 380 }).top).toBeLessThan(0);
  });

  it("sends the stick with up as positive y and rounds it", () => {
    expect(stickToSteer({ x: 0.5, y: -1 })).toEqual({ x: 0.5, y: 1 });
    expect(stickToSteer({ x: 0.123456, y: 0.5 })).toEqual({ x: 0.12, y: -0.5 });
    expect(Object.is(stickToSteer({ x: 0, y: 0 }).y, 0)).toBe(true);
  });

  it("draws the beam as a wedge and knows what is inside it", () => {
    expect(conePath(CONE)).toMatch(/^M50\.000 50\.000L.*A38 38 0 0 1 .*Z$/);
    expect(litBy(CONE, { x: 70, y: 50 })).toBe(true);
    expect(litBy(CONE, { x: 70, y: 70 })).toBe(false);
    expect(litBy(CONE, { x: 95, y: 50 })).toBe(false);
    expect(litBy(CONE, { x: 20, y: 50 })).toBe(false);
    expect(secondsLeft(1500)).toBe(25);
    expect(secondsLeft(1)).toBe(1);
    expect(secondsLeft(-3)).toBe(0);
  });

  it("names the leg that ended and the caption that follows", () => {
    const base = {
      role: "robber",
      phase: "run",
      legTicksLeft: 700,
      legCoins: 3,
    } as unknown as Parameters<typeof legEnded>[0];
    const swap = { ...base, phase: "swap", legTicksLeft: 0 } as typeof base;
    expect(legEnded(base, swap)).toEqual({ caught: true, coins: 3, role: "robber" });
    expect(legEnded({ ...base, legTicksLeft: 1 }, swap)?.caught).toBe(false);
    expect(legEnded(base, base)).toBeNull();
    const caught = legEnded(base, swap);
    expect(captionFor(swap, "playing", false, caught).text).toBe(
      "Caught! Coins lost. Next you are the Cop",
    );
    expect(captionFor(swap, "playing", false, null).text).toBe("Time is up. Next you are the Cop");
    expect(captionFor(base, "playing", true, null).text).toBe("Bot robs here");
    expect(captionFor(base, "countdown", false, null).text).toBe("Get ready");
    const cop = { ...base, role: "cop" } as typeof base;
    expect(captionFor(cop, "playing", false, null).text).toBe("Cop: catch the robber");
    expect(actorsOf({ ...cop, me: { x: 1 }, rival: { x: 2 } } as never).cop).toEqual({ x: 1 });
  });
});

describe("cop and robber view: vs Friend", () => {
  it("draws the room upright in both seats, each actor where the core turned it", async () => {
    await play("friend");
    expect(q("cr-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cr-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("cr-p1")?.dataset.role).toBe("robber");
    expect(q("cr-p2")?.dataset.role).toBe("cop");
    // Each seat sees the room upright with its own actor in the top left corner.
    expect(at("cr-robber-p1")).toEqual({ x: 14, y: 14 });
    expect(at("cr-cop-p1")).toEqual({ x: 86, y: 146 });
    expect(at("cr-cop-p2")).toEqual({ x: 14, y: 14 });
    expect(at("cr-robber-p2")).toEqual({ x: 86, y: 146 });
    expect(q("cr-plant-0-p1")).not.toBeNull();
    expect(q("cr-plant-1-p2")).not.toBeNull();
    expect(q("cr-clock-p1")?.textContent).toBe("25");
    expect(q("cr-clock-p2")?.textContent).toBe("25");
    expect(q("cr-caption-p1")?.textContent).toBe("Robber: grab coins, dodge the light");
    expect(q("cr-caption-p2")?.textContent).toBe("Cop: catch the robber");
    expect(
      app?.host.querySelectorAll("[data-testid^='cr-coin-'][data-testid$='-p1']"),
    ).toHaveLength(4);
    expect(q("cr-beam-p2")).not.toBeNull();
  });

  it("counts the timer disc down", async () => {
    await play("friend");
    await run(120);
    expect(Number(q("cr-clock-p1")?.textContent)).toBeLessThanOrEqual(23);
    expect(q("cr-clock-p1")?.textContent).toBe(q("cr-clock-p2")?.textContent);
  });

  it("steers the robber with seat 1's stick and shows the stick", async () => {
    await play("friend");
    const start = at("cr-robber-p1");
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointermove", 1, 195, 236);
    await run(30);
    const moved = at("cr-robber-p1");
    expect(moved.y).toBeGreaterThan(start.y + 5);
    expect(Math.abs(moved.x - start.x)).toBeLessThan(1);
    expect(Number(q("cr-knob-p1")?.getAttribute("cy"))).toBeCloseTo(200 + 36, 0);
    // The other seat sees the same robber half a turn round.
    expect(at("cr-robber-p2").y).toBeCloseTo(160 - moved.y, 0);
    touch("p1", "pointerup", 1, 195, 236);
    await run(10);
    const stopped = at("cr-robber-p1");
    await run(20);
    expect(at("cr-robber-p1")).toEqual(stopped);
    expect(q("cr-knob-p1")).toBeNull();
  });

  it("reads seat 2's stick in its own turned frame while seat 1 steers too", async () => {
    await play("friend");
    const robber = at("cr-robber-p1");
    const cop = at("cr-cop-p2");
    // The top zone is turned: a drag up the screen is "down" in the seat's own frame.
    touch("p2", "pointerdown", 7, 195, 200);
    touch("p1", "pointerdown", 8, 195, 200);
    touch("p2", "pointermove", 7, 195, 164);
    touch("p1", "pointermove", 8, 231, 200);
    await run(30);
    expect(at("cr-cop-p2").y).toBeGreaterThan(cop.y + 5);
    expect(at("cr-robber-p1").x).toBeGreaterThan(robber.x + 5);
  });

  it("follows one finger per seat and ignores a second", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointerdown", 2, 100, 200);
    touch("p1", "pointermove", 2, 100, 236);
    await run(30);
    expect(at("cr-robber-p1")).toEqual({ x: 14, y: 14 });
    touch("p1", "pointermove", 1, 195, 236);
    await run(20);
    expect(at("cr-robber-p1").y).toBeGreaterThan(18);
  });

  it("banks a coin the robber touches", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 200);
    let coins = 0;
    for (let i = 0; i < 150 && coins === 0; i += 1) {
      const me = at("cr-robber-p1");
      const near = [0, 1, 2, 3]
        .map((n) => q(`cr-coin-${n}-p1`))
        .filter((el): el is HTMLElement => el !== null)
        .map((el) => ({ x: Number(el.dataset.x), y: Number(el.dataset.y) }))
        .sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
      if (near) {
        const length = Math.hypot(near.x - me.x, near.y - me.y) || 1;
        touch(
          "p1",
          "pointermove",
          1,
          195 + ((near.x - me.x) / length) * 50,
          200 + ((near.y - me.y) / length) * 50,
        );
      }
      await run(4);
      coins = Number(q("cr-p1")?.dataset.coinsMine);
    }
    expect(coins).toBeGreaterThan(0);
    expect(q("cr-purse-p1")?.textContent).toBe(String(coins));
    expect(q("cr-rival-p2")?.textContent).toBe(String(coins));
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
  });

  it("ends the leg when the cop catches the robber, then swaps the roles", async () => {
    await play("friend");
    touch("p2", "pointerdown", 7, 195, 200);
    let swapped = false;
    for (let i = 0; i < 200 && !swapped; i += 1) {
      const me = at("cr-cop-p2");
      const prey = at("cr-robber-p2");
      const length = Math.hypot(prey.x - me.x, prey.y - me.y) || 1;
      // A frame drag of (dx, dy) is a screen drag of (-dx, -dy) in the turned zone.
      touch(
        "p2",
        "pointermove",
        7,
        195 - ((prey.x - me.x) / length) * 50,
        200 - ((prey.y - me.y) / length) * 50,
      );
      await run(6);
      swapped = q("cr-p1")?.dataset.legPhase === "swap";
    }
    expect(swapped).toBe(true);
    expect(q("cr-caption-p1")?.textContent).toMatch(/^Caught! Coins lost\. Next you are the Cop/);
    expect(q("cr-caption-p2")?.textContent).toMatch(
      /^Caught! Coins are yours\. Next you are the Robber/,
    );
    expect(app?.audioPlayed).toContain("hit");
    touch("p2", "pointerup", 7, 195, 200);
    await run(140);
    expect(q("cr-p1")?.dataset.legPhase).toBe("run");
    expect(q("cr-p1")?.dataset.leg).toBe("2");
    expect(q("cr-p1")?.dataset.role).toBe("cop");
    expect(q("cr-p2")?.dataset.role).toBe("robber");
    // The roles swapped, so the corners did too: seat 1 now chases from the far corner.
    expect(at("cr-cop-p1")).toEqual({ x: 86, y: 146 });
    expect(at("cr-robber-p2")).toEqual({ x: 86, y: 146 });
  });
});

describe("cop and robber view: vs Bot", () => {
  it.each([1, 2, 3] as const)("leaves the top seat to a level %i bot", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("cr-caption-p2")?.textContent).toBe("Bot patrols here");
    const start = at("cr-cop-p2");
    await run(120);
    expect(at("cr-cop-p2")).not.toEqual(start);
    touch("p2", "pointerdown", 9, 195, 100);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(q("cr-knob-p2")).toBeNull();
  });

  it("still lets the human seat steer", async () => {
    await play("bot", 1);
    const start = at("cr-robber-p1");
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointermove", 1, 195, 236);
    await run(20);
    expect(at("cr-robber-p1").y).toBeGreaterThan(start.y + 3);
  });
});

describe("cop and robber view: reduced motion", () => {
  it("plays the same room without flicker or rocking coins", async () => {
    await play("friend", null, true);
    expect(q("cr-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector(".cr-beam--flicker")).toBeNull();
    const first = q("cr-coin-0-p1")?.getAttribute("transform");
    await run(40);
    expect(q("cr-coin-0-p1")?.getAttribute("transform")).toBe(first);
    touch("p1", "pointerdown", 1, 195, 200);
    touch("p1", "pointermove", 1, 195, 236);
    await run(20);
    expect(at("cr-robber-p1").y).toBeGreaterThan(18);
  });

  it("rocks the coins and flickers the beam when motion is allowed", async () => {
    await play("friend");
    expect(app?.host.querySelector(".cr-beam--flicker")).not.toBeNull();
    const first = q("cr-coin-0-p1")?.getAttribute("transform");
    await run(40);
    expect(q("cr-coin-0-p1")?.getAttribute("transform")).not.toBe(first);
  });
});
