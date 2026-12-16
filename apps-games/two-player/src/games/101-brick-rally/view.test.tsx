import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  frameFor,
  isGlass,
  nearestToEnd,
  pipsOf,
  slideX,
  toCourtX,
  toPixel,
  trailOf,
} from "./field";
import { game } from "./index";
import { BrickShape } from "./RallyArt";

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
  y = 300,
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
const paddleX = (id: string): number => Number(q(id)?.dataset.x);
const points = (seat: Seat): { own: number; rival: number } => ({
  own: Number(q(`rally-${seat}`)?.dataset.pointsOwn),
  rival: Number(q(`rally-${seat}`)?.dataset.pointsRival),
});
const count = (selector: string): number => app?.host.querySelectorAll(selector).length ?? 0;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  systemReduced = false,
  warmUp = 200,
): Promise<Harness> => {
  const entry = makeEntry(101, "RP", {
    slug: "brick-rally",
    name: "Brick Rally",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(systemReduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "brick-rally", mode, level, seed: 3 });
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

describe("brick rally view: court maths", () => {
  it("fits the 100 by 160 court to the region and keeps space around it", () => {
    const frame = frameFor(REGION);
    expect(frame.scale).toBeCloseTo(380 / 160, 5);
    expect(frame.left).toBeLessThan(0);
    expect(toPixel(frame, { x: 0, y: 160 }).y).toBeCloseTo(380, 5);
  });

  it("turns a finger's pixel into a court x and keeps the paddle on its slide", () => {
    const frame = frameFor(REGION);
    expect(toCourtX(frame, REGION.width / 2)).toBeCloseTo(50, 5);
    expect(toCourtX(frame, 0)).toBeLessThan(0);
    expect(slideX(-5)).toBe(9);
    expect(slideX(120)).toBe(91);
    expect(slideX(40)).toBe(40);
  });

  it("knows the two glass bricks and gives a moving ball a trail", () => {
    expect(isGlass({ x: 22, y: 70 })).toBe(true);
    expect(isGlass({ x: 78, y: 90 })).toBe(true);
    expect(isGlass({ x: 50, y: 80 })).toBe(false);
    const ball = { x: 50, y: 80, vx: 0, vy: 70, live: true };
    expect(trailOf(ball)).toHaveLength(3);
    expect(trailOf(ball)[0]?.y).toBeLessThan(80);
    expect(trailOf({ ...ball, live: false })).toHaveLength(0);
    expect(pipsOf(2, 5)).toEqual([true, true, false, false, false]);
    expect(nearestToEnd([ball, { ...ball, y: 150 }])?.y).toBe(150);
    expect(nearestToEnd([])).toBeNull();
  });

  it("shows a crack on a glass brick only after its first hit", () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(
      <svg>
        <title>bricks</title>
        <BrickShape brick={{ x: 22, y: 70, hits: 2 }} index={0} testId="fresh" />
        <BrickShape brick={{ x: 22, y: 70, hits: 1 }} index={1} testId="hit" />
        <BrickShape brick={{ x: 50, y: 70, hits: 1 }} index={2} testId="plain" />
      </svg>,
      host,
    );
    const crack = (id: string): number =>
      host.querySelectorAll(`[data-testid='${id}'] .rally-brick__crack`).length;
    expect(crack("fresh")).toBe(0);
    expect(crack("hit")).toBe(1);
    expect(crack("plain")).toBe(0);
  });
});

describe("brick rally view: vs Friend", () => {
  it("draws the court in both seats, the top seat turned half a turn", async () => {
    await play("friend");
    expect(q("rally-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='rally-p2']"),
    ).not.toBeNull();
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(count("[data-testid^='rally-brick-'][data-testid$='-p1']")).toBe(7);
    expect(count("[data-testid^='rally-ball-'][data-testid$='-p1']")).toBe(2);
    expect(count(".rally-brick--glass")).toBe(4);
    expect(q("rally-paddle-own-p1")?.getAttribute("transform")).toMatch(/ 150\)$/);
    expect(q("rally-paddle-rival-p1")?.getAttribute("transform")).toMatch(/ 10\)$/);
  });

  it("moves each seat's paddle with its own finger, two fingers at once", async () => {
    await play("friend");
    // Seat 1 drags to the right edge; seat 2 drags toward the right of the screen, which is its own left.
    touch("p1", "pointerdown", 1, 300);
    touch("p2", "pointerdown", 2, 300);
    await run(40);
    expect(paddleX("rally-paddle-own-p1")).toBeGreaterThan(85);
    expect(paddleX("rally-paddle-own-p2")).toBeLessThan(15);
    expect(q("rally-paddle-own-p1")?.dataset.held).toBe("true");
    // Seat 1 sees seat 2's paddle where seat 2 put it, turned into seat 1's frame.
    expect(paddleX("rally-paddle-rival-p1")).toBeGreaterThan(85);
    touch("p1", "pointerup", 1, 300);
    await settle();
    expect(q("rally-paddle-own-p1")?.dataset.held).toBe("false");
  });

  it("follows the finger while it slides", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 195);
    await run(10);
    touch("p1", "pointermove", 1, 100);
    await run(60);
    expect(paddleX("rally-paddle-own-p1")).toBeLessThan(25);
  });

  it("ignores a second finger in the same half", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, 300);
    touch("p1", "pointerdown", 2, 40);
    touch("p1", "pointermove", 2, 30);
    await run(60);
    expect(paddleX("rally-paddle-own-p1")).toBeGreaterThan(85);
  });

  it("scores when a ball gets past a paddle, for the seat that did not miss", async () => {
    await play("friend");
    await run(240);
    const p1 = points("p1");
    expect(p1.own + p1.rival).toBeGreaterThan(0);
    // The other seat reads the same score the other way round.
    expect(points("p2")).toEqual({ own: p1.rival, rival: p1.own });
    expect(q("rally-score-mine-p1")?.textContent).toContain(String(p1.own));
  });

  it("keeps a finger that went down in the countdown on the paddle once play starts", async () => {
    await play("friend", null, false, 10);
    expect(q("match")?.getAttribute("data-phase")).toBe("countdown");
    touch("p1", "pointerdown", 1, 300);
    // Effects flush after a frame, so let the phase change land before the steps that follow.
    await run(175);
    await run(5);
    await run(60);
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(paddleX("rally-paddle-own-p1")).toBeGreaterThan(85);
  });
});

describe("brick rally view: vs Bot", () => {
  it.each([1, 2, 3] as const)("plays against the level %i bot without touches", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("rally-label-p2")?.textContent).toBe("Bot plays here");
    const seen = new Set<number>();
    for (let i = 0; i < 6; i += 1) {
      await run(40);
      seen.add(Math.round(paddleX("rally-paddle-rival-p1")));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("takes no touches in the bot's seat", async () => {
    await play("bot", 2);
    touch("p2", "pointerdown", 9, 40);
    await run(2);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(q("zone-p2")?.dataset.pointers).toBe("0");
  });
});

describe("brick rally view: reduced motion", () => {
  it("draws ball trails only while motion is allowed", async () => {
    await play("friend");
    expect(count(".rally-ball__trail")).toBeGreaterThan(0);
    document.body.replaceChildren();
    await play("friend", null, true);
    expect(q("rally-p1")?.dataset.reduced).toBe("true");
    expect(count(".rally-ball__trail")).toBe(0);
  });
});
