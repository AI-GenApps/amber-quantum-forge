import { core as tableTennisCore } from "@web-games/two-player-core/games/102-table-tennis";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  FAR_RACKET_GONE_Y,
  FAR_RACKET_WHOLE_Y,
  farRacketOpacity,
  frameFor,
  toPixel,
  toTable,
  VIEW_TOP,
} from "./frame";
import { game } from "./index";
import { TennisSeat } from "./TennisSeat";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const inSeat = (seat: "p1" | "p2", id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;

const REGION = { width: 390, height: 380 };
const frame = frameFor(REGION);

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const zone = (seat: "p1" | "p2"): HTMLElement => {
  const element = q(`zone-${seat}`);
  if (!element) throw new Error(`no zone for ${seat}`);
  element.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return element;
};

type Touch = "pointerdown" | "pointermove" | "pointerup";

/** A touch at a table point of the seat's own frame. */
const touch = (seat: "p1" | "p2", type: Touch, id: number, at: { x: number; y: number }): void => {
  const own = toPixel(frame, at);
  // The top seat's zone turns clientX/Y half a turn, so a touch meant for (x, y) lands mirrored.
  const pixel = seat === "p1" ? own : { x: REGION.width - own.x, y: REGION.height - own.y };
  zone(seat).dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: pixel.x,
      clientY: pixel.y,
    }),
  );
};

const racketAt = (seat: "p1" | "p2", which: "own" | "rival"): { x: number; y: number } => {
  const element = inSeat(seat, `racket-${which}-${seat}`);
  const match = /translate\(([-\d.e]+) ([-\d.e]+)\)/.exec(element?.getAttribute("transform") ?? "");
  if (!match) throw new Error(`no transform on racket-${which}-${seat}`);
  return { x: Number(match[1]), y: Number(match[2]) };
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  extra: { systemReducedMotion?: () => boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(102, "RP", {
    slug: "table-tennis",
    name: "Table Tennis",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry], ...extra });
  app.services.router.push("play", { slug: "table-tennis", mode, level, seed: 5 });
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

describe("Table Tennis view: contract and frame", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(tableTennisCore);
    expect(game.Seat).toBe(TennisSeat);
  });

  it("maps pixels and table points both ways and shows the net and the whole own half", () => {
    const point = { x: 33, y: 140 };
    const back = toTable(frame, toPixel(frame, point));
    expect(back.x).toBeCloseTo(point.x);
    expect(back.y).toBeCloseTo(point.y);
    expect(toTable(frame, { x: 0, y: REGION.height }).y).toBeGreaterThan(172);
    expect(toTable(frame, { x: 0, y: 0 }).y).toBeLessThan(80);
    expect(toTable(frame, { x: 0, y: 0 }).x).toBeLessThan(0);
    expect(toTable(frame, { x: REGION.width, y: 0 }).x).toBeGreaterThan(100);
  });
});

describe("Table Tennis view: vs Friend", () => {
  it("draws the table, net, both rackets and the ball in both seats, the top seat turned", async () => {
    await play("friend");
    await run(60);
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='tennis-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(inSeat(seat, "table")).not.toBeNull();
      expect(inSeat(seat, "net")).not.toBeNull();
      expect(inSeat(seat, "ball")).not.toBeNull();
      // Own racket low (near its end line), the rival's high, in each seat's own frame.
      expect(racketAt(seat, "own").y).toBeGreaterThan(120);
      expect(racketAt(seat, "rival").y).toBeLessThan(40);
      expect(inSeat(seat, `points-${seat}`)?.dataset.own).toBe("0");
    }
  });

  it("moves each seat's racket with its own finger, two fingers at once", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, { x: 20, y: 150 });
    touch("p2", "pointerdown", 2, { x: 80, y: 150 });
    await run(60);
    expect(racketAt("p1", "own").x).toBeCloseTo(20, 0);
    expect(racketAt("p1", "own").y).toBeCloseTo(150, 0);
    expect(racketAt("p2", "own").x).toBeCloseTo(80, 0);
    expect(inSeat("p1", "racket-own-p1")?.dataset.held).toBe("true");
    // Seat 1 sees seat 2's racket turned into its own frame: x 80 for seat 2 is x 20 for seat 1.
    expect(racketAt("p1", "rival").x).toBeCloseTo(20, 0);
    expect(racketAt("p1", "rival").y).toBeCloseTo(160 - 150, 0);
    touch("p1", "pointerup", 1, { x: 20, y: 150 });
    await run(2);
    expect(inSeat("p1", "racket-own-p1")?.dataset.held).toBe("false");
  });

  it("fades the rival's racket where the view's edge would cut it, so no half racket sits under the centre strip", async () => {
    expect(FAR_RACKET_WHOLE_Y).toBeGreaterThan(VIEW_TOP + 9);
    expect(farRacketOpacity(FAR_RACKET_WHOLE_Y)).toBe(1);
    expect(farRacketOpacity(FAR_RACKET_WHOLE_Y + 1)).toBe(1);
    expect(farRacketOpacity(FAR_RACKET_GONE_Y)).toBe(0);
    expect(farRacketOpacity(10)).toBe(0);
    const middle = farRacketOpacity((FAR_RACKET_WHOLE_Y + FAR_RACKET_GONE_Y) / 2);
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(1);
    await play("friend");
    for (const seat of ["p1", "p2"] as const) {
      // The rival starts at its own end, out of the view: its racket is drawn but invisible.
      expect(inSeat(seat, `racket-rival-${seat}`)?.getAttribute("opacity")).toBe("0.00");
      expect(inSeat(seat, `racket-own-${seat}`)?.getAttribute("opacity")).toBeNull();
    }
  });

  it("keeps the racket inside its own half: a finger past the net stops at the net line", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, { x: 50, y: 60 });
    await run(120);
    expect(racketAt("p1", "own").y).toBeGreaterThanOrEqual(80 + 9 - 0.5);
  });

  it("ignores a second finger in the same half", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, { x: 20, y: 150 });
    touch("p1", "pointerdown", 2, { x: 95, y: 150 });
    touch("p1", "pointermove", 2, { x: 96, y: 140 });
    await run(80);
    expect(racketAt("p1", "own").x).toBeCloseTo(20, 0);
  });

  it("keeps both points displays in step and shows a point after a rally ends", async () => {
    await play("friend");
    await run(60 * 12);
    const own = Number(inSeat("p1", "points-p1")?.dataset.own);
    const rival = Number(inSeat("p1", "points-p1")?.dataset.rival);
    expect(own + rival).toBeGreaterThan(0);
    expect(inSeat("p2", "points-p2")?.dataset.own).toBe(String(rival));
    expect(inSeat("p2", "points-p2")?.dataset.rival).toBe(String(own));
  });
});

describe("Table Tennis view: vs Bot", () => {
  it("gives the bot seat no touches, and says so", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(inSeat("p2", "status-p2")?.textContent).toBe("Bot");
  });

  it("moves the bot's racket through the same inputs while the player moves theirs", async () => {
    await play("bot", 3);
    const home = racketAt("p1", "rival");
    touch("p1", "pointerdown", 1, { x: 30, y: 150 });
    let farthest = 0;
    for (let chunk = 0; chunk < 40; chunk += 1) {
      await run(15);
      const now = racketAt("p1", "rival");
      farthest = Math.max(farthest, Math.hypot(now.x - home.x, now.y - home.y));
    }
    expect(racketAt("p1", "own").x).toBeCloseTo(30, 0);
    expect(farthest).toBeGreaterThan(3);
    // The bot's racket stays on its own side of the net in the player's picture.
    expect(racketAt("p1", "rival").y).toBeLessThan(80);
  });
});

describe("Table Tennis view: motion", () => {
  it("draws a ball trail while motion is allowed and none when it is reduced", async () => {
    await play("friend");
    await run(60);
    for (let i = 0; i < 12; i += 1) await run(1);
    const trailed = inSeat("p1", "ball")?.querySelectorAll("circle").length ?? 0;
    expect(trailed).toBeGreaterThan(6);
    document.body.replaceChildren();
    await play("friend", null, { systemReducedMotion: () => true });
    await run(60);
    for (let i = 0; i < 12; i += 1) await run(1);
    expect(q("tennis-p1")?.getAttribute("data-reduced")).toBe("true");
    expect(inSeat("p1", "ball")?.querySelectorAll("circle").length).toBe(3);
  });
});
