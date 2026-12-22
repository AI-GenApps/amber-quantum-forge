import { createRng } from "@web-games/kit";
import {
  FIELD_W,
  type RagAction,
  type RagView,
  core as ragKickCore,
} from "@web-games/two-player-core/games/62-rag-kick";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { dirOf, frameFor, toPixel } from "./field";
import { game } from "./index";
import { RagSeat } from "./RagSeat";
import { inMyFrame } from "./rival";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const zone = (seat: Seat): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};
/** A tap at a point of the seat's own upright frame (the top seat's screen is turned half a turn). */
const tap = (seat: Seat, at: { x: number; y: number }, id = 1): void => {
  const x = seat === "p1" ? at.x : REGION.width - at.x;
  const y = seat === "p1" ? at.y : REGION.height - at.y;
  zone(seat).dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
  zone(seat).dispatchEvent(
    new PointerEvent("pointerup", {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};
const FORWARD = { x: 195, y: 90 };
const BACK = { x: 195, y: 290 };
const num = (id: string, key: string): number => Number(q(id)?.getAttribute(`data-${key}`));
const meX = (seat: Seat): number => num(`rag-me-${seat}`, "x");

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  systemReduced = false,
): Promise<Harness> => {
  const entry = makeEntry(62, "RP", {
    slug: "rag-kick",
    name: "Rag Kick",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(systemReduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "rag-kick", mode, level, seed: 4 });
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

describe("rag kick view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(ragKickCore);
    expect(game.Seat).toBe(RagSeat);
  });

  it("runs the field up the screen with the ground along the left edge", () => {
    const frame = frameFor(REGION);
    const own = toPixel(frame, { x: 0, y: 0 });
    const far = toPixel(frame, { x: FIELD_W, y: 0 });
    const high = toPixel(frame, { x: 80, y: 40 });
    expect(far.y).toBeLessThan(own.y);
    expect(far.x).toBeCloseTo(own.x, 6);
    expect(high.x).toBeGreaterThan(own.x);
    expect(own.y - far.y).toBeCloseTo(FIELD_W * frame.scale, 6);
  });

  it("hops forward in the upper half of the region and back in the lower half", () => {
    expect(dirOf({ x: 10, y: 10 }, 380)).toBe(1);
    expect(dirOf({ x: 10, y: 189 }, 380)).toBe(1);
    expect(dirOf({ x: 10, y: 190 }, 380)).toBe(-1);
    expect(dirOf({ x: 10, y: 370 }, 380)).toBe(-1);
  });

  it("turns the rival, given in its own frame, into this seat's field", () => {
    const state = ragKickCore.init({
      seed: 1,
      options: {},
      rng: createRng(1),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    for (const seat of ["p1", "p2"] as const) {
      const view = ragKickCore.view(state, seat);
      expect(view.me.x).toBeCloseTo(50, 6);
      expect(inMyFrame(view.rival).x).toBeCloseTo(110, 6);
    }
  });
});

describe("rag kick view: vs Friend", () => {
  it("draws the pitch in both seats with two players and a ball, the top seat turned", async () => {
    await play("friend");
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='rag-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`rag-arena-${seat}`)).not.toBeNull();
      expect(q(`rag-goal-own`)).not.toBeNull();
      expect(meX(seat)).toBeCloseTo(50, 1);
      expect(num(`rag-rival-${seat}`, "x")).toBeCloseTo(110, 1);
      expect(num(`rag-ball-${seat}`, "x")).toBeGreaterThan(70);
    }
    expect(q("rag-zones")).not.toBeNull();
    expect(q("zone-p1")?.getAttribute("data-disabled")).toBeNull();
  });

  it("hops forward on a tap above the line: the player rises, swings its leg and moves up the field", async () => {
    await play("friend");
    tap("p1", FORWARD);
    await run(8);
    expect(num("rag-me-p1", "h")).toBeGreaterThan(1);
    expect(num("rag-me-p1", "leg")).toBeGreaterThan(5);
    expect(q("rag-me-p1")?.dataset.canHop).toBe("false");
    await run(40);
    expect(num("rag-me-p1", "h")).toBe(0);
    expect(meX("p1")).toBeGreaterThan(65);
    // the rival, seen from seat 1, did not move
    expect(num("rag-rival-p1", "x")).toBeCloseTo(110, 1);
  });

  it("hops back on a tap below the line", async () => {
    await play("friend");
    tap("p1", BACK);
    await run(45);
    expect(meX("p1")).toBeLessThan(35);
  });

  it("ignores a second tap while airborne and in the landing recovery", async () => {
    await play("friend");
    tap("p1", FORWARD);
    await run(4);
    const hopping = q("rag-me-p1")?.dataset.hop;
    tap("p1", BACK, 2);
    await run(2);
    expect(Number(q("rag-me-p1")?.dataset.hop)).toBeGreaterThan(Number(hopping));
    await run(40);
    expect(meX("p1")).toBeGreaterThan(65);
  });

  it("lets both seats hop in the same step, each toward the rival in its own frame", async () => {
    await play("friend");
    tap("p1", FORWARD, 1);
    tap("p2", FORWARD, 2);
    await run(45);
    expect(meX("p1")).toBeGreaterThan(65);
    expect(meX("p2")).toBeGreaterThan(65);
    // each seat sees the other in its own field: rival moved from 110 toward the middle
    expect(num("rag-rival-p1", "x")).toBeLessThan(95);
    expect(num("rag-rival-p2", "x")).toBeLessThan(95);
  });

  it("plays a tap sound and stays within one hop of input", async () => {
    const harness = await play("friend");
    const heard = harness.audioPlayed.length;
    tap("p1", FORWARD);
    await run(2);
    expect(harness.audioPlayed.slice(heard)).toContain("tap");
  });

  it("ends a round with no goal after the clock and says so", async () => {
    await play("friend");
    let seen = "";
    for (let spent = 0; spent < 2700 && seen === ""; spent += 60) {
      await run(60);
      seen = q("rag-p1")?.dataset.result ?? "";
    }
    expect(["draw", "p1", "p2"]).toContain(seen);
    expect(q("rag-status-p1")?.textContent).toMatch(/Goal|drawn/);
  });
});

describe("rag kick view: vs Bot", () => {
  it.each([1, 2, 3] as const)("seat 2 is the bot at level %i and hops by itself", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("rag-status-p2")?.textContent).toBe("Bot hops here");
    expect(q("rag-zones")).not.toBeNull();
    let hopped = false;
    for (let frame = 0; frame < 2000 && !hopped; frame += 1) {
      app?.frames(1);
      hopped = q("rag-rival-p1")?.dataset.hop !== "";
      if (q("rag-p1")?.dataset.result) break;
    }
    expect(hopped).toBe(true);
  });

  it("takes no touches in the bot's seat", async () => {
    await play("bot", 2);
    tap("p2", FORWARD, 9);
    await run(2);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });
});

describe("rag kick view: reduced motion", () => {
  it("keeps clouds still and the limp wobble frozen", async () => {
    await play("friend", null, true);
    expect(q("rag-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector(".rag-cloud--drift")).toBeNull();
    tap("p1", FORWARD);
    await run(10);
    expect(num("rag-me-p1", "h")).toBeGreaterThan(1);
  });
});

describe("rag kick view: a goal on its own", () => {
  const seatProps = (view: RagView, reducedMotion: boolean): SeatProps<RagView, RagAction> => ({
    seat: "p1",
    view,
    phase: "round-end",
    mode: "friend",
    isBot: false,
    scores: { p1: 1, p2: 0 },
    submit: () => true,
    size: REGION,
    feel: createFeel({
      audio: { play: () => true },
      haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
      settings: () => ({ sound: false, haptics: false, reducedMotion: false }),
      rng: createRng(2),
    }),
    reducedMotion,
  });
  const mount = (view: RagView, reduced = false): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<RagSeat {...seatProps(view, reduced)} />, host);
    return host;
  };
  const base = (): RagView =>
    ragKickCore.view(
      ragKickCore.init({
        seed: 3,
        options: {},
        rng: createRng(3),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      }),
      "p1",
    );

  it("shows confetti at the end that was scored on, and the words for the seat", () => {
    const mine = mount({ ...base(), result: "p1" });
    expect(mine.querySelector("[data-testid='rag-confetti-p1']")).not.toBeNull();
    expect(mine.querySelector("[data-testid='rag-status-p1']")?.textContent).toBe("Goal for Red");
    expect(mine.querySelector(".rag-confetti--pop")).not.toBeNull();
    const theirs = mount({ ...base(), result: "p2" }, true);
    expect(theirs.querySelector("[data-testid='rag-status-p1']")?.textContent).toBe(
      "Goal for Blue",
    );
    expect(theirs.querySelector(".rag-confetti--pop")).toBeNull();
    expect(
      mount({ ...base(), result: "draw" }).querySelector("[data-testid='rag-confetti-p1']"),
    ).toBeNull();
  });
});
