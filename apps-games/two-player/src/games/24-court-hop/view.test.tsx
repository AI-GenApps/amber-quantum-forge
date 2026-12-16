import { PLAYER_X } from "@web-games/two-player-core/games/24-court-hop";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { frameFor, liftOf, pipsOf, recoveryShare, seatX, seatY, streakOf } from "./court";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const press = (seat: Seat, type: "pointerdown" | "pointerup", id: number): void => {
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: 9,
      clientY: 9,
    }),
  );
};
const tap = (seat: Seat, id = 1): void => {
  press(seat, "pointerdown", id);
  press(seat, "pointerup", id);
};

const num = (id: string, key: string): number => Number(q(id)?.dataset[key]);
const lift = (seat: Seat, which: "me" | "rival" = "me"): number =>
  num(`court-hopper-${which}-${seat}`, "lift");

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(24, "RP", {
    slug: "court-hop",
    name: "Court Hop",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "court-hop", mode, level, seed: 3 });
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

describe("court hop view: court maths", () => {
  it("fits the whole 160 unit court across the region with room for the lobs", () => {
    const frame = frameFor({ width: 390, height: 380 });
    expect(frame.scale).toBeCloseTo(390 / 160, 5);
    expect(frame.ground).toBeGreaterThan(60);
    expect(frame.ground).toBeLessThan(frame.high);
    const wide = frameFor({ width: 900, height: 380 });
    expect(wide.wide).toBeGreaterThan(160);
    expect(wide.viewBox.startsWith("-")).toBe(true);
  });

  it("reads each seat at the left end of its own picture", () => {
    expect(seatX("p1", PLAYER_X.p1)).toBe(18);
    expect(seatX("p2", PLAYER_X.p2)).toBe(18);
    expect(seatX("p2", PLAYER_X.p1)).toBe(142);
    const frame = frameFor({ width: 390, height: 380 });
    expect(seatY(frame, 0)).toBe(frame.ground);
  });

  it("measures the jump lift, recovery ring, pips and streak", () => {
    expect(liftOf(10)).toBe(0);
    expect(liftOf(44)).toBe(34);
    expect(recoveryShare(0)).toBe(1);
    expect(recoveryShare(9)).toBe(0);
    expect(recoveryShare(3)).toBeCloseTo(2 / 3, 5);
    expect(pipsOf(2, 5)).toEqual([true, true, false, false, false]);
    expect(streakOf(10, 10)).toEqual({ x: 0, y: 0 });
    const fast = streakOf(140, 0);
    expect(fast.x).toBeGreaterThan(5);
    expect(fast.y).toBe(0);
  });
});

describe("court hop view: vs Friend", () => {
  it("draws the court in both seats, the top copy turned for the player across", async () => {
    await play("friend");
    expect(q("court-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='court-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    // Each seat sees itself at the left end and its rival at the right.
    expect(num("court-hopper-me-p1", "x")).toBeCloseTo(18, 1);
    expect(num("court-hopper-me-p2", "x")).toBeCloseTo(18, 1);
    expect(num("court-hopper-rival-p1", "x")).toBeCloseTo(142, 1);
    expect(q("court-label-p1")?.textContent).toMatch(/serve/i);
  });

  it("jumps seat 1's hopper on a tap and ignores a tap in the air", async () => {
    await play("friend");
    expect(lift("p1")).toBe(0);
    tap("p1");
    await run(10);
    const early = lift("p1");
    expect(early).toBeGreaterThan(5);
    // The same hopper seen from the other seat has risen too.
    expect(lift("p2", "rival")).toBeCloseTo(early, 5);
    expect(lift("p2")).toBe(0);
    await run(10);
    // A tap in the air is refused: the jump ends on schedule and does not start over.
    tap("p1", 2);
    await run(24);
    expect(lift("p1")).toBe(0);
    expect(q("court-hopper-me-p1-ring")).not.toBeNull();
    await run(30);
    expect(lift("p1")).toBe(0);
    expect(q("court-hopper-me-p1-ring")).toBeNull();
  });

  it("lets both seats jump in the same step", async () => {
    await play("friend");
    press("p1", "pointerdown", 4);
    press("p2", "pointerdown", 5);
    await run(8);
    expect(lift("p1")).toBeGreaterThan(3);
    expect(lift("p2")).toBeGreaterThan(3);
    expect(q("zone-p1")?.dataset.downs).toBe("1");
    expect(q("zone-p2")?.dataset.downs).toBe("1");
  });

  it("shows the rally points as pips and moves the ball", async () => {
    await play("friend");
    const start = num("court-ball-p1", "x");
    await run(120);
    expect(num("court-ball-p1", "x")).not.toBe(start);
    expect(q("court-pips-mine-p1")?.querySelectorAll(".court__pip--full").length).toBe(
      Number(q("court-p1")?.dataset.pointsMine),
    );
  });

  it("scores a point when nobody returns the ball, and both seats show it", async () => {
    await play("friend");
    for (
      let i = 0;
      i < 40 &&
      Number(q("court-p1")?.dataset.pointsMine) + Number(q("court-p1")?.dataset.pointsRival) === 0;
      i += 1
    ) {
      await run(30);
    }
    const mine = Number(q("court-p1")?.dataset.pointsMine);
    const rival = Number(q("court-p1")?.dataset.pointsRival);
    expect(mine + rival).toBe(1);
    expect(Number(q("court-p2")?.dataset.pointsRival)).toBe(mine);
    expect(Number(q("court-p2")?.dataset.pointsMine)).toBe(rival);
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
  });
});

describe("court hop view: vs Bot", () => {
  it("leaves the top seat to the bot, which jumps through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("court-label-p2")?.textContent).toBe("Bot plays here");
    let jumped = false;
    for (let i = 0; i < 60 && !jumped; i += 1) {
      await run(10);
      jumped = lift("p2") > 1;
    }
    expect(jumped).toBe(true);
    // Touches on the bot's region do nothing.
    press("p2", "pointerdown", 9);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });

  it("still lets the human seat jump", async () => {
    await play("bot", 1);
    tap("p1");
    await run(10);
    expect(lift("p1")).toBeGreaterThan(5);
  });
});

describe("court hop view: reduced motion", () => {
  it("plays the same match without the ball streak", async () => {
    await play("friend", null, true);
    expect(q("court-p1")?.dataset.reduced).toBe("true");
    tap("p1");
    await run(10);
    expect(lift("p1")).toBeGreaterThan(5);
    expect(app?.host.querySelector(".court-streak")).toBeNull();
  });
});
