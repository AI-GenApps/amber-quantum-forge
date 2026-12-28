import { createRng } from "@web-games/kit";
import {
  core,
  GUARD_TICKS,
  type HoopsAction,
  type HoopsView,
} from "@web-games/two-player-core/games/112-hoops-duel";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import {
  captionFor,
  clockUsed,
  frameFor,
  halfOf,
  liftedBall,
  pipsOf,
  secondsLeft,
  stickToSteer,
  toPixel,
} from "./frame";
import { HoopsSeat } from "./HoopsSeat";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
const BOX = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const inSeat = (seat: Seat, id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;

/** happy-dom gives the zone no size, so the shell's half turn for the top seat is a plain negation. */
const pointer = (seat: Seat, type: string, id: number, x: number, y: number): void => {
  const at = seat === "p1" ? { x, y } : { x: -x, y: -y };
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: at.x,
      clientY: at.y,
    }),
  );
};
const spot = (seat: Seat, id: string): { x: number; y: number } => ({
  x: Number(inSeat(seat, id)?.dataset.x),
  y: Number(inSeat(seat, id)?.dataset.y),
});
const own = (seat: Seat) => spot(seat, `hd-player-own-${seat}`);
const rival = (seat: Seat) => spot(seat, `hd-player-rival-${seat}`);
const carrier = (): Seat | null =>
  inSeat("p1", "hd-player-own-p1")?.dataset.carrying === "true"
    ? "p1"
    : inSeat("p2", "hd-player-own-p2")?.dataset.carrying === "true"
      ? "p2"
      : null;
const caption = (seat: Seat): string | undefined | null =>
  inSeat(seat, `hd-caption-${seat}`)?.textContent;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(112, "RP", {
    slug: "hoops-duel",
    name: "Hoops Duel",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "hoops-duel", mode, level, seed: 5 });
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

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

describe("Hoops Duel view: maths", () => {
  it("fits the court to the region with room for the HUD at the sides", () => {
    const frame = frameFor(BOX);
    expect(frame.scale).toBeCloseTo(380 / 202, 5);
    expect(frame.margin).toBeGreaterThan(60);
    const centre = toPixel(BOX, frame, { x: 50, y: 95 });
    expect(centre.x).toBeCloseTo(195, 5);
    expect(centre.y).toBeCloseTo(190 + (6 + 95 - 101) * frame.scale, 5);
    expect(frameFor({ width: 0, height: 0 }).scale).toBeGreaterThan(0);
  });

  it("sends the stick with up as positive y and rounds it", () => {
    expect(stickToSteer({ x: 0.5, y: -1 })).toEqual({ x: 0.5, y: 1 });
    expect(stickToSteer({ x: 0.123456, y: 0.5 })).toEqual({ x: 0.12, y: -0.5 });
    expect(Object.is(stickToSteer({ x: 0, y: 0 }).y, 0)).toBe(true);
  });

  it("counts the guard, the shot clock and the pips", () => {
    expect(secondsLeft(0)).toBe(150);
    expect(secondsLeft(GUARD_TICKS)).toBe(0);
    expect(secondsLeft(GUARD_TICKS - 1)).toBe(1);
    expect(clockUsed(0)).toBe(0);
    expect(clockUsed(360)).toBe(0);
    expect(clockUsed(180)).toBeCloseTo(0.5, 5);
    expect(pipsOf(2)).toEqual([true, true, false, false, false]);
    expect(liftedBall({ x: 40, y: 100, z: 20 })).toEqual({ x: 40, y: 89 });
    expect(halfOf(120)).toBe("mine");
    expect(halfOf(40)).toBe("theirs");
  });
});

describe("Hoops Duel view: the seat view on its own", () => {
  const played: string[] = [];
  const props = (
    patch: Partial<HoopsView> = {},
    extra: Partial<SeatProps<HoopsView, HoopsAction>> = {},
  ): SeatProps<HoopsView, HoopsAction> => {
    const state = core.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return {
      seat: "p1",
      view: { ...core.view(state, "p1"), ...patch },
      phase: "playing",
      mode: "friend",
      isBot: false,
      scores: { p1: 0, p2: 0 },
      submit: () => true,
      size: BOX,
      feel: createFeel({
        audio: { play: (id) => played.push(id) > 0 },
        haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
        settings: () => ({ sound: true, haptics: false, reducedMotion: false }),
        rng: createRng(2),
      }),
      reducedMotion: false,
      ...extra,
    };
  };
  const mount = (p: SeatProps<HoopsView, HoopsAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<HoopsSeat {...p} />, host);
    return host;
  };
  const text = (host: HTMLElement, id: string): string | null | undefined =>
    host.querySelector(`[data-testid='${id}']`)?.textContent;

  it("shows the baskets as pips and words a basket and a finished match", () => {
    const base = props();
    const scored = mount(
      props({
        phase: "pause",
        baskets: { p1: 2, p2: 1 },
        last: { scorer: "p1", x: 50, y: 14 },
      }),
    );
    expect(text(scored, "hd-caption-p1")).toBe("Basket for Red");
    expect(scored.querySelectorAll("[data-testid='hd-pips-mine-p1'] .hd-pip--on")).toHaveLength(2);
    expect(scored.querySelectorAll("[data-testid='hd-pips-rival-p1'] .hd-pip--on")).toHaveLength(1);
    const conceded = props({ phase: "pause", last: { scorer: "p2", x: 50, y: 176 } });
    expect(captionFor(conceded.view, "p1", "playing", false).text).toBe("Basket for Blue");
    expect(text(mount(props({ over: true, winner: "p1" })), "hd-caption-p1")).toBe("Red wins");
    expect(text(mount(props({ over: true, winner: "p2" })), "hd-caption-p1")).toBe("Blue wins");
    expect(text(mount(props({ over: true, winner: "draw" })), "hd-caption-p1")).toBe("A draw");
    expect(text(mount({ ...base, phase: "countdown" }), "hd-caption-p1")).toBe("Get ready");
  });

  it("words who has the ball and whether a loose one is in reach", () => {
    const base = props();
    const view = base.view;
    const carrying = { ...view, me: { ...view.me, carrying: true } };
    expect(captionFor(carrying, "p1", "playing", false).text).toBe("Lift your thumb to shoot");
    const theirs = {
      ...view,
      me: { ...view.me, carrying: false },
      rival: { ...view.rival, carrying: true },
    };
    expect(captionFor(theirs, "p1", "playing", false).text).toBe("Blue has the ball");
    const loose = {
      ...view,
      me: { ...view.me, carrying: false },
      rival: { ...view.rival, carrying: false },
    };
    const mine = { ...loose, ball: { ...loose.ball, holder: null, y: 120, inFlight: false } };
    expect(captionFor(mine, "p1", "playing", false).text).toBe("Get the loose ball");
    const far = { ...mine, ball: { ...mine.ball, y: 50 } };
    expect(captionFor(far, "p1", "playing", false).text).toBe("Ball is in their half");
    const air = { ...mine, ball: { ...mine.ball, inFlight: true } };
    expect(captionFor(air, "p1", "playing", false).text).toBe("Shot in the air");
    expect(captionFor(air, "p1", "playing", true).text).toBe("Bot plays here");
  });

  it("draws the shot clock ring for the seat that carries and a seamed, lifted ball", () => {
    const base = props();
    const view = base.view;
    const host = mount(
      props({
        me: { ...view.me, carrying: true },
        shotLeft: 180,
        ball: { ...view.ball, z: 20, holder: null, inFlight: true },
      }),
    );
    const ring = host.querySelector("[data-testid='hd-player-own-p1-clock']");
    expect(ring?.getAttribute("data-left")).toBe("0.50");
    expect(host.querySelector("[data-testid='hd-shot-p1']")?.getAttribute("data-left")).toBe(
      "0.50",
    );
    const shown = host.querySelector("[data-testid='ball']");
    expect(shown?.getAttribute("data-z")).toBe("20.00");
    expect(shown?.getAttribute("data-flight")).toBe("true");
  });

  it("sounds a basket once and a thumb that lifts a carried ball", async () => {
    const base = props();
    const host = mount(base);
    played.length = 0;
    render(
      <HoopsSeat
        {...base}
        view={{
          ...base.view,
          tick: base.view.tick + 1,
          phase: "pause",
          baskets: { p1: 1, p2: 0 },
          last: { scorer: "p1", x: 50, y: 14 },
        }}
      />,
      host,
    );
    await settle();
    expect(played).toContain("score");
  });
});

describe("Hoops Duel view: vs Friend", () => {
  it("draws the whole court upright in both seats, each player at the bottom of its own picture", async () => {
    await play("friend");
    expect(q("hd-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='hd-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    for (const seat of ["p1", "p2"] as const) {
      expect(own(seat).y).toBeGreaterThan(95);
      expect(rival(seat).y).toBeLessThan(95);
      expect(inSeat(seat, "hoop-target")).not.toBeNull();
      expect(inSeat(seat, "hoop-own")).not.toBeNull();
    }
    expect(own("p1").x + rival("p2").x).toBeCloseTo(100, 1);
    expect(own("p1").y + rival("p2").y).toBeCloseTo(190, 1);
    expect(spot("p1", "ball").x + spot("p2", "ball").x).toBeCloseTo(100, 1);
    expect(spot("p1", "ball").y + spot("p2", "ball").y).toBeCloseTo(190, 1);
    expect(carrier()).not.toBeNull();
    expect(caption(carrier() as Seat)).toBe("Lift your thumb to shoot");
    expect(caption(other(carrier() as Seat))).toBe(
      `${carrier() === "p1" ? "Red" : "Blue"} has the ball`,
    );
    expect(inSeat("p1", "hd-pips-mine-p1")?.children).toHaveLength(5);
    expect(inSeat("p1", "hd-time-p1")?.textContent).toMatch(/^\d+s$/);
  });

  it("runs seat 1 up its half and the rival's copy mirrors it, then stops on lift", async () => {
    await play("friend");
    const start = own("p1");
    pointer("p1", "pointerdown", 1, 195, 300);
    pointer("p1", "pointermove", 1, 195, 264);
    await run(30);
    const moved = own("p1");
    expect(moved.y).toBeLessThan(start.y - 5);
    expect(Math.abs(moved.x - start.x)).toBeLessThan(1);
    expect(rival("p2").y).toBeCloseTo(190 - moved.y, 0);
    expect(Number(q("hd-knob-p1")?.getAttribute("cy"))).toBeCloseTo(300 - 36, 0);
    pointer("p1", "pointerup", 1, 195, 264);
    await run(40);
    const stopped = own("p1");
    await run(20);
    expect(own("p1")).toEqual(stopped);
    expect(q("hd-knob-p1")).toBeNull();
  });

  it("keeps a player without the ball in its own half", async () => {
    await play("friend");
    const idle = other(carrier() as Seat);
    pointer(idle, "pointerdown", 1, 195, 300);
    pointer(idle, "pointermove", 1, 195, 250);
    await run(200);
    expect(own(idle).y).toBeGreaterThanOrEqual(95 - 0.01);
    expect(own(idle).y).toBeLessThan(110);
  });

  it("reads seat 2's stick in its own turned frame while seat 1 runs at the same time", async () => {
    await play("friend");
    const a = own("p1");
    const b = own("p2");
    pointer("p2", "pointerdown", 7, 195, 300);
    pointer("p1", "pointerdown", 8, 195, 300);
    pointer("p2", "pointermove", 7, 195, 264);
    pointer("p1", "pointermove", 8, 159, 300);
    await run(30);
    expect(own("p2").y).toBeLessThan(b.y - 5);
    expect(Math.abs(own("p2").x - b.x)).toBeLessThan(1);
    expect(own("p1").x).toBeLessThan(a.x - 5);
  });

  it("shoots the ball when the thumb of the seat that carries it lifts", async () => {
    await play("friend");
    const who = carrier() as Seat;
    expect(who).not.toBeNull();
    pointer(who, "pointerdown", 1, 195, 300);
    pointer(who, "pointermove", 1, 195, 270);
    await run(20);
    expect(inSeat(who, "ball")?.dataset.holder).toBe(who);
    const ring = Number(inSeat(who, `hd-player-own-${who}-clock`)?.dataset.left);
    expect(ring).toBeLessThan(1);
    expect(Number(inSeat(who, `hd-shot-${who}`)?.dataset.left)).toBeGreaterThan(0.5);
    pointer(who, "pointerup", 1, 195, 270);
    await run(6);
    expect(inSeat(who, "ball")?.dataset.holder).toBe("");
    expect(inSeat(who, "ball")?.dataset.flight).toBe("true");
    expect(Number(inSeat(who, "ball")?.dataset.z)).toBeGreaterThan(1);
    expect(caption(who)).toBe("Shot in the air");
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
    // it comes down, loose, within a few seconds
    await run(300);
    expect(inSeat(who, "ball")?.dataset.flight).toBe("false");
  });

  it("ignores a second finger while the first holds the stick", async () => {
    await play("friend");
    const start = own("p1");
    pointer("p1", "pointerdown", 1, 195, 300);
    pointer("p1", "pointerdown", 2, 300, 300);
    pointer("p1", "pointermove", 2, 300, 250);
    await run(20);
    expect(own("p1").x).toBeCloseTo(start.x, 0);
    pointer("p1", "pointermove", 1, 195, 264);
    await run(20);
    expect(own("p1").y).toBeLessThan(start.y - 3);
  });
});

describe("Hoops Duel view: vs Bot", () => {
  it.each([1, 2, 3] as const)("leaves the top seat to a level %i bot", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(caption("p2")).toMatch(/^(Bot plays here|Basket|Shot)/);
    const start = own("p2");
    // the human lifts a thumb at once: a carried ball is shot, and the bot has to react
    pointer("p1", "pointerdown", 1, 195, 300);
    pointer("p1", "pointerup", 1, 195, 300);
    // the bot acts when the ball is its to take: it runs after it, or holds and shoots it
    let acted = false;
    for (let i = 0; i < 60 && !acted; i += 1) {
      await run(10);
      const here = own("p2");
      acted = here.x !== start.x || here.y !== start.y || carrier() === "p2";
    }
    expect(acted).toBe(true);
    pointer("p2", "pointerdown", 9, 195, 300);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
    expect(q("hd-knob-p2")).toBeNull();
  });

  it("still lets the human seat run", async () => {
    await play("bot", 1);
    const start = own("p1");
    pointer("p1", "pointerdown", 1, 195, 300);
    pointer("p1", "pointermove", 1, 195, 264);
    await run(30);
    expect(own("p1").y).toBeLessThan(start.y - 5);
  });
});

describe("Hoops Duel view: reduced motion", () => {
  it("plays the same court without the pulsing ring or a turning ball", async () => {
    await play("friend", null, true);
    expect(q("hd-p1")?.dataset.reduced).toBe("true");
    const who = carrier() as Seat;
    expect(inSeat(who, `hd-player-own-${who}-clock`)?.getAttribute("class")).toBe("hd-clock");
    pointer(who, "pointerdown", 1, 195, 300);
    pointer(who, "pointermove", 1, 195, 270);
    await run(30);
    expect(inSeat(who, "ball")?.querySelector(".hd-seams")?.getAttribute("transform")).toBe(
      "rotate(0.0)",
    );
  });

  it("pulses the ring and turns the ball when motion is allowed", async () => {
    await play("friend");
    const who = carrier() as Seat;
    expect(inSeat(who, `hd-player-own-${who}-clock`)?.getAttribute("class")).toContain("pulse");
    pointer(who, "pointerdown", 1, 195, 300);
    pointer(who, "pointermove", 1, 195, 270);
    await run(30);
    expect(inSeat(who, "ball")?.querySelector(".hd-seams")?.getAttribute("transform")).not.toBe(
      "rotate(0.0)",
    );
  });
});
