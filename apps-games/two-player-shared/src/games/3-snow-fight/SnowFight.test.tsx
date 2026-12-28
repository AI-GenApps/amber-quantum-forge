import { createRng } from "@web-games/kit";
import type { Seat } from "@web-games/two-player-core";
import {
  aimToPull,
  DAMAGE_HIT,
  frameFor,
  HEALTH,
  MAX_PULL,
  MIN_PULL,
  type SnowState,
  type SnowView,
  simulateThrow,
  core as snowFightCore,
} from "@web-games/two-player-core/games/3-snow-fight";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import type { Feel } from "../../feel";
import { game } from "./index";
import { SnowSeat } from "./SnowSeat";
import {
  aimReadout,
  arenaToPixels,
  fitStage,
  groundPath,
  handOffset,
  healthShare,
  pixelsToPull,
  pullZoneTop,
  STAGE,
  snowState,
  statusText,
  throwLabel,
} from "./scene";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string | null => q(id)?.textContent ?? null;

const event = (
  seat: Seat,
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
  x: number,
  y: number,
  id = 1,
): void => {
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

/**
 * Drags a finger in the seat's own frame, from `(200, 160)` by `(dx, dy)` pixels. The top seat's
 * zone has no layout in the test browser, so its client coordinates are the mirror of its frame.
 */
const drag = (
  seat: Seat,
  dx: number,
  dy: number,
  finish: "up" | "cancel" | "hold" = "hold",
): void => {
  const sign = seat === "p1" ? 1 : -1;
  event(seat, "pointerdown", sign * 200, sign * 160);
  event(seat, "pointermove", sign * (200 + dx), sign * (160 + dy));
  if (finish === "up") event(seat, "pointerup", sign * (200 + dx), sign * (160 + dy));
  if (finish === "cancel") event(seat, "pointercancel", sign * (200 + dx), sign * (160 + dy));
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(3, "AS", {
    slug: "snow-fight",
    name: "Snow Fight",
    minTouchPoints: 1,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "snow-fight", mode, level, seed: 5 });
  await settle();
  await settle();
  for (let i = 0; i < 400 && q("match")?.dataset.phase !== "playing"; i += 1) {
    app.frames(1);
    if (i % 20 === 0) await settle();
  }
  app.frames(2);
  await settle();
  return app;
};

const noFeel = { emit: () => undefined } as unknown as Feel;

/** A real core state with one finished throw, drawn straight into a seat. */
const directHitState = (): SnowState => {
  const core = snowFightCore;
  const state = core.init({
    seed: 4,
    options: {},
    rng: createRng(4),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });
  const frame = frameFor(state, "p1");
  for (let deg = 12; deg <= 78; deg += 0.5) {
    for (let power = 0.3; power <= 1; power += 0.01) {
      const aim = { angle: (deg * Math.PI) / 180, power };
      if (simulateThrow(frame, aim, false).end !== "hit") continue;
      const pull = aimToPull(aim);
      let next = core.apply(state, "p1", { type: "aim", ...pull }, { rng: createRng(1) });
      next = core.apply(next, "p1", { type: "release" }, { rng: createRng(1) });
      for (let i = 0; i < 700 && next.stage === "flight"; i += 1)
        next = snowFightCore.step?.(next, { rng: createRng(1) }) ?? next;
      if (next.health.p2 === HEALTH - DAMAGE_HIT) return next;
    }
  }
  throw new Error("no direct hit found for the test seed");
};

const seatProps = (
  state: SnowState,
  seat: Seat,
  patch: Partial<SeatProps<SnowView, never>> = {},
): SeatProps<SnowView, never> => ({
  seat,
  view: snowFightCore.view(state, seat),
  phase: "playing",
  mode: "friend",
  isBot: false,
  scores: { p1: 0, p2: 0 },
  submit: () => true,
  size: { width: 390, height: 380 },
  feel: noFeel,
  reducedMotion: false,
  ...patch,
});

describe("Snow Fight view: scene maths", () => {
  it("scales the picture to fit a seat and centres it", () => {
    const fit = fitStage({ width: 390, height: 380 });
    expect(fit.scale).toBeCloseTo(3.9);
    expect(fit.left).toBeCloseTo(0);
    const tall = fitStage({ width: 200, height: 1000 });
    expect(tall.scale).toBe(2);
    expect(tall.top).toBeGreaterThan(0);
    expect(fitStage({ width: 0, height: 0 }).scale).toBeGreaterThan(0);
  });

  it("turns a finger drag in pixels into a pull in arena units, and back to arena pixels", () => {
    const fit = fitStage({ width: 390, height: 380 });
    const pull = pixelsToPull(fit, { x: 200, y: 160 }, { x: 122, y: 238 });
    expect(pull.dx).toBeCloseTo(-20);
    expect(pull.dy).toBeCloseTo(20);
    const at = arenaToPixels(fit, { x: 10, y: 0 });
    expect(at.x).toBeCloseTo(39);
    expect(at.y).toBeGreaterThan(0);
    expect(pullZoneTop(380)).toBe(95);
  });

  it("moves the drawn hand a short way along the pull and never past full power", () => {
    expect(handOffset(null)).toEqual({ x: 0, y: 0 });
    expect(handOffset({ dx: 0, dy: 0 })).toEqual({ x: 0, y: 0 });
    const half = handOffset({ dx: -MAX_PULL / 2, dy: 0 });
    const full = handOffset({ dx: -MAX_PULL * 3, dy: 0 });
    expect(half.x).toBeCloseTo(-4.5);
    expect(full.x).toBeCloseTo(-9);
    expect(MIN_PULL).toBeLessThan(MAX_PULL);
  });

  it("draws the snow along the surface the ball rolls on, mound included", () => {
    const state = directHitState();
    const view = snowFightCore.view(state, "p1");
    const path = groundPath(view);
    expect(path.startsWith("M")).toBe(true);
    expect(path.endsWith("Z")).toBe(true);
    const ys = path
      .split(" L")
      .slice(1, -1)
      .map((p) => Number(p.split(",")[1]));
    expect(Math.min(...ys)).toBeLessThan(Math.max(...ys));
    expect(healthShare(34)).toBeCloseTo(0.34);
    expect(healthShare(-5)).toBe(0);
  });

  it("words the status line for each moment of a throw", () => {
    const state = directHitState();
    const mine = snowFightCore.view(state, "p1");
    const theirs = snowFightCore.view(state, "p2");
    expect(statusText(mine, false, false, "Rival")).toBe("Get ready");
    expect(statusText(mine, true, false, "Rival")).toBe("Direct hit!");
    expect(statusText(theirs, true, false, "Bot")).toBe("Bot scored a hit");
    expect(throwLabel(mine)).toBe("Throw 2 of 28");
    expect(snowState(mine)).toBe("open");
    expect(aimReadout(mine)).toBeNull();
  });

  it("is the size the seat expects", () => {
    expect(STAGE).toEqual({ width: 100, height: 96 });
  });
});

describe("Snow Fight view: drawn from a real state", () => {
  it("shows the hit: health drained, a big flurry, the rival thrower wobbling, the ball's mark gone", () => {
    const state = directHitState();
    const host = document.createElement("div");
    render(<SnowSeat {...seatProps(state, "p1")} />, host);
    expect(host.querySelector("[data-testid='snow-p1']")?.getAttribute("data-stage")).toBe("beat");
    expect(host.querySelector("[data-testid='snow-hp-p1']")?.getAttribute("data-health")).toBe(
      "100",
    );
    expect(
      host.querySelector("[data-testid='snow-rival-hp-p1']")?.getAttribute("data-health"),
    ).toBe("66");
    expect(host.querySelector(".sf-flurry--big")).not.toBeNull();
    expect(host.querySelector("[data-testid='snow-label-p1']")?.textContent).toBe("Direct hit!");
    expect(
      host.querySelector("[data-testid='thrower-rival'] .sf-thrower__body--hit"),
    ).not.toBeNull();
    // The rival's own seat sees the same arena from its side, with its thrower on the left.
    const other = document.createElement("div");
    render(<SnowSeat {...seatProps(state, "p2")} />, other);
    expect(other.querySelector("[data-testid='snow-hp-p2']")?.getAttribute("data-health")).toBe(
      "66",
    );
    expect(
      other.querySelector("[data-testid='thrower-own'] .sf-thrower__body--hit"),
    ).not.toBeNull();
    expect(other.querySelector("[data-testid='snow-label-p2']")?.textContent).toBe(
      "Red scored a hit",
    );
  });

  it("lays a knocked-out thrower down, and keeps a still flurry when motion is reduced", () => {
    const state = {
      ...directHitState(),
      health: { p1: 100, p2: 0 },
      stage: "over" as const,
      winner: "p1" as const,
    };
    const host = document.createElement("div");
    render(<SnowSeat {...seatProps(state, "p1", { reducedMotion: true })} />, host);
    expect(host.querySelector("[data-testid='thrower-rival']")?.getAttribute("data-down")).toBe(
      "true",
    );
    expect(host.querySelector("[data-testid='thrower-own']")?.getAttribute("data-down")).toBe(
      "false",
    );
    expect(host.querySelector(".sf-flurry--still")).not.toBeNull();
    expect(host.querySelector(".sf-cloud--drift")).toBeNull();
    expect(host.querySelector("[data-testid='snow-label-p1']")?.textContent).toBe("Round won!");
    expect(host.querySelector(".sf--won")).not.toBeNull();
  });
});

describe("Snow Fight view: vs Friend", () => {
  it("draws the arena upright in each seat, the top seat in its turned face, seat 1 to throw", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='snow-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`snow-${seat}`)?.querySelector("[data-testid='thrower-own']")).not.toBeNull();
      expect(q(`snow-${seat}`)?.querySelector("[data-testid='thrower-rival']")).not.toBeNull();
      expect(q(`snow-${seat}`)?.querySelector("[data-testid='snow']")).not.toBeNull();
      expect(q(`snow-hp-${seat}`)?.dataset.health).toBe("100");
      expect(q(`snow-rival-hp-${seat}`)?.dataset.health).toBe("100");
      expect(text(`snow-throw-${seat}`)).toBe("Throw 1 of 28");
    }
    expect(q("snow-p1")?.dataset.yourTurn).toBe("true");
    expect(q("snow-p2")?.dataset.yourTurn).toBe("false");
    expect(text("snow-label-p1")).toBe("Pull back, release to throw");
    expect(text("snow-label-p2")).toBe("Red is aiming");
    expect(q("aim-timer")).not.toBeNull();
  });

  it("shows the pull, the readout and a short preview while the finger drags, and hides it from the rival", async () => {
    await play("friend");
    drag("p1", -90, 90);
    app?.frames(2);
    await settle();
    expect(q("snow-p1")?.dataset.pulling).toBe("true");
    expect(q("sling")).not.toBeNull();
    expect(text("readout")).toMatch(/^\d+° \d+%$/);
    expect(q("snow-p1")?.querySelectorAll(".sf-dot").length).toBeGreaterThan(3);
    expect(
      Number(q("snow-p1")?.querySelector("[data-testid='pull-ring']")?.getAttribute("data-power")),
    ).toBeGreaterThan(0.5);
    // Nothing of the pull reaches the waiting seat.
    expect(q("snow-p2")?.dataset.pulling).toBe("false");
    expect(q("snow-p2")?.querySelectorAll(".sf-dot")).toHaveLength(0);
  });

  it("throws on lift: the ball flies, lands, and the turn passes to the other seat", async () => {
    await play("friend");
    drag("p1", -90, 90, "up");
    app?.frames(3);
    await settle();
    expect(q("snow-p1")?.dataset.stage).toBe("flight");
    expect(q("ball")).not.toBeNull();
    // The sound is sent from a Preact effect, which runs after paint: wait for it, bounded.
    for (let i = 0; i < 40 && !app?.audioPlayed.includes("tap"); i += 1) {
      await settle();
    }
    expect(app?.audioPlayed).toContain("tap");
    expect(text("snow-label-p2")).toBe("Incoming");
    for (let i = 0; i < 40 && q("snow-p1")?.dataset.stage === "flight"; i += 1) {
      app?.frames(10);
      await settle();
    }
    expect(q("snow-p1")?.dataset.stage).toBe("beat");
    expect(
      (q("snow-p1")?.querySelectorAll(".sf-mark").length ?? 0) +
        (q("snow-hp-p2")?.dataset.health !== "100" ? 1 : 0),
    ).toBeGreaterThan(0);
    app?.frames(50);
    await settle();
    expect(q("snow-p1")?.dataset.turn).toBe("p2");
    expect(q("snow-p2")?.dataset.yourTurn).toBe("true");
    expect(text("snow-throw-p1")).toBe("Throw 2 of 28");
    expect(text("snow-label-p1")).toBe("Blue is aiming");
  });

  it("takes no pull from the seat that is waiting, nor from a finger that started in the health strip", async () => {
    await play("friend");
    drag("p2", -90, 90);
    app?.frames(2);
    await settle();
    expect(q("snow-p2")?.dataset.pulling).toBe("false");
    event("p1", "pointerdown", 200, 20);
    event("p1", "pointermove", 110, 110);
    app?.frames(2);
    await settle();
    expect(q("snow-p1")?.dataset.pulling).toBe("false");
    event("p1", "pointerup", 110, 110);
  });

  it("cancels a pull that is too short, or that the system took away", async () => {
    await play("friend");
    drag("p1", -10, 10, "up");
    app?.frames(2);
    await settle();
    expect(q("snow-p1")?.dataset.stage).toBe("aim");
    expect(q("snow-p1")?.dataset.pulling).toBe("false");
    drag("p1", -90, 90, "cancel");
    app?.frames(2);
    await settle();
    expect(q("snow-p1")?.dataset.stage).toBe("aim");
    expect(q("snow-p1")?.dataset.pulling).toBe("false");
  });

  it("follows only the first finger of a seat", async () => {
    await play("friend");
    event("p1", "pointerdown", 200, 160, 1);
    event("p1", "pointerdown", 100, 100, 2);
    event("p1", "pointermove", 110, 250, 2);
    app?.frames(1);
    await settle();
    expect(q("snow-p1")?.dataset.pulling).toBe("false");
    event("p1", "pointermove", 110, 250, 1);
    app?.frames(1);
    await settle();
    expect(q("snow-p1")?.dataset.pulling).toBe("true");
  });
});

describe("Snow Fight view: vs Bot", () => {
  it("leaves the top seat to the bot, which aims and throws through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    drag("p1", -90, 90, "up");
    for (let i = 0; i < 80 && q("snow-p1")?.dataset.turn !== "p2"; i += 1) {
      app?.frames(10);
      await settle();
    }
    expect(q("snow-p1")?.dataset.turn).toBe("p2");
    expect(text("snow-label-p1")).toBe("Bot is aiming");
    expect(text("snow-label-p2")).toBe("Bot is aiming");
    for (let i = 0; i < 80 && q("snow-p1")?.dataset.turn === "p2"; i += 1) {
      app?.frames(10);
      await settle();
    }
    expect(q("snow-p1")?.dataset.turn).toBe("p1");
    expect(text("snow-throw-p1")).toBe("Throw 3 of 28");
  });
});

describe("Snow Fight view: reduced motion", () => {
  it("still plays, with the clouds still", async () => {
    await play("friend", null, true);
    expect(q("snow-p1")?.dataset.reduced).toBe("true");
    expect(q("snow-p1")?.querySelector(".sf-cloud--drift")).toBeNull();
    drag("p1", -90, 90, "up");
    app?.frames(3);
    await settle();
    expect(q("snow-p1")?.dataset.stage).toBe("flight");
  });
});
