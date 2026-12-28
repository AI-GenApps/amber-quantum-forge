import { deckAt } from "@web-games/two-player-core/games/104-bumper-arena";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  buoysOf,
  frameFor,
  headingOf,
  RIPPLES,
  ripples,
  seamsOf,
  squeezeIn,
  squeezeNote,
  toPixel,
} from "./field";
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
const pos = (id: string): { x: number; y: number } => ({
  x: Number(q(id)?.dataset.x),
  y: Number(q(id)?.dataset.y),
});

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  systemReduced = false,
  warmUp = 200,
): Promise<Harness> => {
  const entry = makeEntry(104, "RP", {
    slug: "bumper-arena",
    name: "Bumper Arena",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(systemReduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "bumper-arena", mode, level, seed: 4 });
  await settle();
  await settle();
  app.frames(warmUp);
  await settle();
  return app;
};
const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

describe("bumper arena view: world maths", () => {
  it("fits the 100 by 160 world to the region and keeps water around it", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(380 / 160, 5);
    expect(frame.left).toBeLessThan(0);
    expect(toPixel(frame, { x: 0, y: 160 }).y).toBeCloseTo(380, 5);
  });

  it("counts down to the squeeze and then says the deck is shrinking", () => {
    expect(squeezeIn(0)).toBe(12);
    expect(squeezeIn(11.2)).toBe(1);
    expect(squeezeIn(12)).toBe(0);
    expect(squeezeNote(0)).toBe("Deck shrinks in 12s");
    expect(squeezeNote(20)).toBe("The deck is shrinking");
  });

  it("keeps the last heading while a cart is nearly still", () => {
    expect(headingOf(0, 0, 1.2)).toBe(1.2);
    expect(headingOf(1, 1, 1.2)).toBe(1.2);
    expect(headingOf(0, 30, 0)).toBeCloseTo(Math.PI / 2, 5);
  });

  it("places eight buoys and the plank seams on whatever size the deck has", () => {
    for (const tick of [0, 60 * 30]) {
      const deck = deckAt(tick);
      expect(buoysOf(deck)).toHaveLength(8);
      const seams = seamsOf(deck);
      expect(seams.length).toBeGreaterThan(8);
      expect(Math.min(...seams)).toBeGreaterThan(deck.y - deck.hy);
      expect(Math.max(...seams)).toBeLessThan(deck.y + deck.hy);
    }
  });

  it("scatters the same ripples every time", () => {
    expect(ripples(16)).toEqual(RIPPLES);
  });
});

describe("bumper arena view: vs Friend", () => {
  it("draws the deck in both seats, the top seat turned half a turn", async () => {
    await play("friend");
    expect(q("bumper-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bumper-p2']"),
    ).not.toBeNull();
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(q("bumper-deck-p1")?.dataset.hx).toBe("35.0");
    expect(pos("bumper-cart-own-p1").y).toBeGreaterThan(110);
    expect(pos("bumper-cart-own-p2").y).toBeGreaterThan(110);
    expect(pos("bumper-cart-rival-p1").y).toBeLessThan(50);
    expect(q("bumper-note-p1")?.textContent).toMatch(/Deck shrinks in/);
  });

  it("steers each cart with its own stick, two thumbs at once", async () => {
    await play("friend");
    const homeP1 = pos("bumper-cart-own-p1");
    const homeP2 = pos("bumper-cart-own-p2");
    // Seat 1 pushes up (toward the middle). Seat 2 pushes up in its own frame, which is down the screen.
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 250);
    touch("p2", "pointerdown", 2, 195, 300);
    touch("p2", "pointermove", 2, 195, 350);
    await run(30);
    expect(pos("bumper-cart-own-p1").y).toBeLessThan(homeP1.y - 8);
    expect(pos("bumper-cart-own-p2").y).toBeLessThan(homeP2.y - 8);
    expect(Math.abs(pos("bumper-cart-own-p1").x - homeP1.x)).toBeLessThan(3);
    expect(q("bumper-stick-p1")).not.toBeNull();
    // Seat 1 sees seat 2's cart come down the deck, turned into seat 1's frame.
    expect(pos("bumper-cart-rival-p1").y).toBeGreaterThan(40 + 8);
    touch("p1", "pointerup", 1, 195, 250);
    await settle();
    expect(q("bumper-stick-p1")).toBeNull();
  });

  it("lets the cart glide to a stop after the thumb lifts", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 250);
    await run(20);
    touch("p1", "pointerup", 1, 195, 250);
    await run(10);
    const early = pos("bumper-cart-own-p1").y;
    await run(180);
    const late = pos("bumper-cart-own-p1").y;
    await run(60);
    expect(late).toBeLessThan(early);
    expect(Math.abs(pos("bumper-cart-own-p1").y - late)).toBeLessThan(0.5);
  });

  it("ignores a second finger in the same half", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointerdown", 2, 100, 300);
    touch("p1", "pointermove", 2, 40, 300);
    await run(30);
    expect(Math.abs(pos("bumper-cart-own-p1").x - 50)).toBeLessThan(2);
  });

  it("shows the fall: the cart goes over the edge and a splash appears", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 300, 300);
    touch("p1", "pointermove", 1, 240, 300);
    await run(70);
    expect(q("bumper-cart-own-p1")?.dataset.fallen).toBe("true");
    expect(q("bumper-cart-own-p1-splash")).not.toBeNull();
    expect(q("bumper-cart-rival-p2")?.dataset.fallen).toBe("true");
    await run(60);
    expect(q("match")?.getAttribute("data-phase")).not.toBe("playing");
  });

  it("squeezes the deck: the note changes and the drawn deck shrinks", async () => {
    await play("friend");
    await run(60 * 12 + 120);
    expect(q("bumper-note-p1")?.textContent).toBe("The deck is shrinking");
    expect(Number(q("bumper-deck-p1")?.dataset.hx)).toBeLessThan(35);
  });

  it("keeps a thumb that went down in the countdown steering once play starts", async () => {
    await play("friend", null, false, 10);
    expect(q("match")?.getAttribute("data-phase")).toBe("countdown");
    const home = pos("bumper-cart-own-p1");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 250);
    // Effects flush after a frame, so let the phase change land before the steps that follow.
    await run(175);
    await run(5);
    await run(40);
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(pos("bumper-cart-own-p1").y).toBeLessThan(home.y - 8);
  });
});

describe("bumper arena view: vs Bot", () => {
  it.each([1, 2, 3] as const)("plays against the level %i bot without touches", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("bumper-label-p2")?.textContent).toBe("Bot drives here");
    const before = pos("bumper-cart-rival-p1");
    await run(60);
    const after = pos("bumper-cart-rival-p1");
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(1);
  });

  it("takes no touches in the bot's seat", async () => {
    await play("bot", 2);
    touch("p2", "pointerdown", 9, 195, 300);
    await run(2);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(q("bumper-stick-p2")).toBeNull();
  });
});

describe("bumper arena view: reduced motion", () => {
  it("marks the view and keeps the dizzy marks and streaks still", async () => {
    await play("friend", null, true);
    expect(q("bumper-p1")?.dataset.reduced).toBe("true");
    touch("p1", "pointerdown", 1, 195, 300);
    touch("p1", "pointermove", 1, 195, 250);
    await run(40);
    expect(app?.host.querySelectorAll(".bumper-streaks").length).toBe(0);
    expect(app?.host.querySelectorAll(".bumper-dizzy--spin").length).toBe(0);
  });
});
