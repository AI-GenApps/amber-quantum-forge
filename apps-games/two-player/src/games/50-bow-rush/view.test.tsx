import { createRng } from "@web-games/kit";
import {
  type BowAction,
  type BowView,
  core as bowRushCore,
  viewBow,
} from "@web-games/two-player-core/games/50-bow-rush";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { BowSeat } from "./BowSeat";
import { laneXFromSeat, rowY, seatPointOf, VIEW_H, VIEW_W } from "./geometry";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const pointer = (seat: Seat, type: string, id: number, x: number): void => {
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: 90,
    }),
  );
};
const press = (seat: Seat, id: number, x: number): void => pointer(seat, "pointerdown", id, x);
const slide = (seat: Seat, id: number, x: number): void => pointer(seat, "pointermove", id, x);
const lift = (seat: Seat, id: number, x: number): void => pointer(seat, "pointerup", id, x);

/** The seat the harness reports when the layout cannot be measured (390 by 380). */
const SEAT = { width: 390, height: 380 };
const laneAt = (finger: number): number => laneXFromSeat(finger, SEAT);
const bowX = (seat: Seat): number => Number(q(`bow-${seat}`)?.dataset.x);
const bowState = (seat: Seat): string | undefined => q(`bow-${seat}`)?.dataset.state;
const count = (seat: Seat): number => Number(q(`hud-${seat}`)?.dataset.own);

/** Boots the game and stops once the countdown is over. */
const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(50, "RT", {
    slug: "bow-rush",
    name: "Bow Rush",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "bow-rush", mode, level, seed: 11 });
  await settle();
  await settle();
  for (let i = 0; i < 400 && q("match")?.dataset.phase !== "playing"; i += 1) {
    app.frames(1);
    if (i % 20 === 0) await settle();
  }
  await settle();
  return app;
};

describe("Bow Rush view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(bowRushCore);
    expect(game.Seat).toBe(BowSeat);
  });

  it("maps a finger to a lane x and a lane point back to the seat", () => {
    const box = { width: VIEW_W, height: VIEW_H };
    expect(laneXFromSeat(100, box)).toBeCloseTo(100);
    expect(laneXFromSeat(-50, box)).toBe(0);
    expect(laneXFromSeat(999, box)).toBe(VIEW_W);
    // a wider seat centres the lane; the origin shifts the finger
    expect(laneXFromSeat(VIEW_W / 2 + 100, { width: VIEW_W + 200, height: VIEW_H })).toBeCloseTo(
      VIEW_W / 2,
    );
    expect(laneXFromSeat(130, box, { x: 30, y: 0 })).toBeCloseTo(100);
    expect(seatPointOf(box, 10, 20, { x: 5, y: 7 })).toEqual({ x: 15, y: 27 });
    expect(rowY(0)).toBeGreaterThan(rowY(2));
  });
});

describe("Bow Rush view: vs Friend", () => {
  it("draws a lane in each seat with three discs, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bow-rush-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='bow-rush-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(app?.host.querySelectorAll(`[data-testid^='disc-${seat}-']`)).toHaveLength(3);
      expect(bowState(seat)).toBe("idle");
      expect(q(`status-${seat}`)?.textContent).toBe("Slide, hold, lift");
    }
    expect(q("zone-p2")?.dataset.disabled).toBeUndefined();
  });

  it("moves the bow with the finger, fills the draw ring, and fires on lift", async () => {
    const harness = await play("friend");
    press("p1", 1, 120);
    slide("p1", 1, 200);
    harness.frames(8);
    await settle();
    expect(bowX("p1")).toBeCloseTo(laneAt(200), 0);
    expect(bowState("p1")).toBe("drawing");
    expect(Number(q("bow-p1")?.dataset.progress)).toBeGreaterThan(0);
    harness.frames(14);
    await settle();
    expect(bowState("p1")).toBe("loaded");
    expect(q("status-p1")?.textContent).toBe("Loaded: lift to fire");
    lift("p1", 1, 200);
    harness.frames(2);
    await settle();
    expect(q("arrow-p1")).not.toBeNull();
    expect(q("arrow-p2")).toBeNull();
    expect(bowState("p2")).toBe("idle");
    expect(harness.audioPlayed).toContain("tap");
    // the arrow flies off the top and the bow reloads
    harness.frames(20);
    await settle();
    expect(q("arrow-p1")).toBeNull();
  });

  it("fizzles a lift that came too early and shows the lockout", async () => {
    const harness = await play("friend");
    press("p2", 4, 90);
    harness.frames(4);
    lift("p2", 4, 90);
    harness.frames(1);
    await settle();
    expect(q("arrow-p2")).toBeNull();
    expect(bowState("p2")).toBe("locked");
    expect(q("status-p2")?.textContent).toContain("Too quick");
    expect(harness.audioPlayed).toContain("miss");
  });

  it("follows only the first finger of a seat and lets both seats shoot at once", async () => {
    const harness = await play("friend");
    press("p1", 1, 100);
    press("p1", 2, 300);
    slide("p1", 2, 320);
    press("p2", 7, 250);
    harness.frames(3);
    await settle();
    expect(bowX("p1")).toBeCloseTo(laneAt(100), 0);
    expect(bowState("p1")).toBe("drawing");
    expect(bowState("p2")).toBe("drawing");
    // a second finger lifting does not fire the first finger's bow
    lift("p1", 2, 320);
    harness.frames(1);
    await settle();
    expect(bowState("p1")).toBe("drawing");
  });
});

describe("Bow Rush view: vs Bot", () => {
  it("leaves the top seat to the bot, which shoots and scores through the core", async () => {
    const harness = await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("status-p2")?.textContent).toBe("Bot shoots here");
    expect(q("bow-rush-p1")?.textContent).toContain("Bot");
    let arrows = 0;
    for (let i = 0; i < 12; i += 1) {
      for (let j = 0; j < 100; j += 1) {
        harness.frames(1);
        if (q("arrow-p2")) arrows += 1;
      }
      await settle();
    }
    expect(arrows).toBeGreaterThan(0);
    expect(count("p2")).toBeGreaterThan(0);
    // the bot's popped discs are drawn but never buzz the player's phone
    expect(harness.buzzed.filter((b) => b.startsWith("impact:heavy"))).toHaveLength(0);
  });

  it("lets the player shoot against the bot", async () => {
    const harness = await play("bot", 1);
    press("p1", 1, 195);
    harness.frames(20);
    await settle();
    expect(bowState("p1")).toBe("loaded");
    lift("p1", 1, 195);
    harness.frames(2);
    await settle();
    expect(q("arrow-p1")).not.toBeNull();
  });
});

describe("Bow Rush view: reduced motion", () => {
  it("still plays, with a still ring", async () => {
    const harness = await play("friend", null, true);
    expect(q("bow-rush-p1")?.dataset.reduced).toBe("true");
    press("p1", 1, 195);
    harness.frames(20);
    await settle();
    expect(bowState("p1")).toBe("loaded");
    expect(q("bow-p1")?.querySelector(".br-ring--still")).not.toBeNull();
  });
});

describe("Bow Rush view: the seat view on its own", () => {
  const played: string[] = [];
  const props = (reducedMotion: boolean): SeatProps<BowView, BowAction> => {
    const state = bowRushCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return {
      seat: "p1",
      view: viewBow(state, "p1"),
      phase: "playing",
      mode: "friend",
      isBot: false,
      scores: { p1: 0, p2: 0 },
      submit: () => true,
      size: { width: 390, height: 410 },
      feel: createFeel({
        audio: { play: (id) => played.push(id) > 0 },
        haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
        settings: () => ({ sound: true, haptics: false, reducedMotion }),
        rng: createRng(2),
      }),
      reducedMotion,
    };
  };

  it("shows a pop and the new count when a disc is hit, a plain ring when motion is reduced", async () => {
    for (const reduced of [false, true]) {
      const base = props(reduced);
      const host = document.createElement("div");
      document.body.append(host);
      render(<BowSeat {...base} />, host);
      const popped = {
        ...base.view,
        tick: base.view.tick + 1,
        targets: { p1: 2, p2: 0 },
        discs: base.view.discs.map((d) => (d.row === 2 ? { ...d, alive: false } : d)),
      };
      render(<BowSeat {...base} view={popped} />, host);
      // effects run after the next frame
      await settle();
      render(<BowSeat {...base} view={{ ...popped, tick: popped.tick + 1 }} />, host);
      expect(host.querySelectorAll("[data-testid^='disc-p1-']")).toHaveLength(2);
      expect(host.querySelector("[data-testid='pop-p1']")?.textContent).toContain("+2");
      expect(host.querySelector("[data-testid='hud-p1']")?.getAttribute("data-own")).toBe("2");
      expect(host.querySelector(reduced ? ".br-pop__ring" : ".br-pop__ray")).not.toBeNull();
      expect(played).toContain("score");
    }
  });
});
