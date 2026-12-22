import { createRng } from "@web-games/kit";
import {
  GAP_LEFT,
  GAP_RIGHT,
  MID,
  PULL_MIN,
  type SlingAction,
  type SlingView,
  core as slingPuckCore,
  view as viewOf,
} from "@web-games/two-player-core/games/68-sling-puck";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { boxOf, GRAB_RADIUS, puckAt, pullBetween, rinkToSeat, seatToRink } from "./geometry";
import { game } from "./index";
import { SlingSeat } from "./SlingSeat";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
const SEAT_BOX = { width: 390, height: 380 };
const ZERO = { x: 0, y: 0 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const inSeat = (seat: Seat, id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;
const all = (seat: Seat, selector: string): HTMLElement[] => [
  ...(app?.host.querySelectorAll<HTMLElement>(`[data-seat='${seat}'] ${selector}`) ?? []),
];

/** A point of the seat's frame as the jsdom client position (the zone has no size: seat 2 is negated). */
const client = (seat: Seat, point: { x: number; y: number }): { x: number; y: number } =>
  seat === "p1" ? point : { x: -point.x, y: -point.y };
const pointer = (seat: Seat, type: string, id: number, point: { x: number; y: number }): void => {
  const at = client(seat, point);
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

interface Spot {
  id: number;
  own: boolean;
  across: boolean;
  /** Rink units. */
  x: number;
  y: number;
}
/** Every puck of a seat's view, read from the drawing. */
const pucks = (seat: Seat): Spot[] =>
  all(seat, "[data-testid^='puck-']").map((el) => ({
    id: Number(el.dataset.testid?.slice(5)),
    own: el.dataset.own === "true",
    across: el.dataset.across === "true",
    x: Number(el.dataset.x),
    y: Number(el.dataset.y),
  }));
const ownPucks = (seat: Seat): Spot[] => pucks(seat).filter((p) => p.own);
/** A rink point as a point of the seat's frame. */
const onSeat = (point: { x: number; y: number }) => rinkToSeat(SEAT_BOX, ZERO, point);

const mover = (): Seat | null =>
  q("sling-p1")?.dataset.turn === "yours"
    ? "p1"
    : q("sling-p2")?.dataset.turn === "yours"
      ? "p2"
      : null;
const stage = (): string | undefined => q("sling-p1")?.dataset.stage;
const flicks = (seat: Seat): number => Number(inSeat(seat, `flicks-${seat}`)?.dataset.flick);

/** The own puck nearest the gap, and the pull (rink units) that sends it through the middle. */
const aimAtGap = (seat: Seat, length = 22): { puck: Spot; pull: { x: number; y: number } } => {
  const puck = ownPucks(seat).sort(
    (a, b) => Math.abs(a.x - 50) + (170 - a.y) * 0.01 - (Math.abs(b.x - 50) + (170 - b.y) * 0.01),
  )[0] as Spot;
  const dx = 50 - puck.x;
  const dy = MID - puck.y;
  const d = Math.hypot(dx, dy);
  return { puck, pull: { x: (-dx / d) * length, y: (-dy / d) * length } };
};

/** Presses on a puck, pulls to `pull` units away from it and lifts. */
const flick = (seat: Seat, puck: Spot, pull: { x: number; y: number }, id = 1): void => {
  const from = onSeat(puck);
  const to = onSeat({ x: puck.x + pull.x, y: puck.y + pull.y });
  pointer(seat, "pointerdown", id, from);
  pointer(seat, "pointermove", id, to);
  pointer(seat, "pointerup", id, to);
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(68, "AS", {
    slug: "sling-puck",
    name: "Glacier Flick",
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "sling-puck", mode, level, seed: 6 });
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

/** Runs frames until the stage is `want` (the page only updates after a settle). */
const until = async (harness: Harness, want: string, limit = 120): Promise<void> => {
  for (let i = 0; i < limit && stage() !== want; i += 1) {
    harness.frames(4);
    await settle();
  }
};

describe("Glacier Flick view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(slingPuckCore);
    expect(game.Seat).toBe(SlingSeat);
  });

  it("maps seat pixels to rink units and back", () => {
    const at = { x: 140, y: 210 };
    const there = seatToRink(SEAT_BOX, { x: 4, y: 3 }, at);
    const back = rinkToSeat(SEAT_BOX, { x: 4, y: 3 }, there);
    expect(back.x).toBeCloseTo(at.x, 6);
    expect(back.y).toBeCloseTo(at.y, 6);
    expect(boxOf(null, SEAT_BOX)).toBe(SEAT_BOX);
    expect(pullBetween({ x: 10, y: 20 }, { x: 4, y: 35 })).toEqual({ dx: -6, dy: 15 });
  });

  it("grabs the nearest puck within reach and nothing farther", () => {
    const row = [
      { id: 1, x: 20, y: 120 },
      { id: 2, x: 34, y: 120 },
    ];
    expect(puckAt(row, { x: 30, y: 120 })?.id).toBe(2);
    expect(puckAt(row, { x: 20 - GRAB_RADIUS + 0.1, y: 120 })?.id).toBe(1);
    expect(puckAt(row, { x: 60, y: 120 })).toBeNull();
    expect(GRAB_RADIUS).toBeGreaterThan(6 * 1.14);
  });
});

describe("Glacier Flick view: vs Friend", () => {
  it("draws the whole rink in each seat, own pucks nearest, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='sling-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='sling-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(pucks(seat)).toHaveLength(8);
      expect(ownPucks(seat)).toHaveLength(4);
      // in its own frame every seat has its own pucks on the near (lower) half
      expect(ownPucks(seat).every((p) => p.y > MID)).toBe(true);
      expect(
        pucks(seat)
          .filter((p) => !p.own)
          .every((p) => p.y < MID),
      ).toBe(true);
      expect(all(seat, "[data-testid='barrier']")).toHaveLength(2);
      expect(inSeat(seat, `home-${seat}-${seat}`)?.dataset.value).toBe("4");
    }
    const first = mover() ?? "p1";
    const waiting = other(first);
    expect(all(first, ".sp-puck--lit")).toHaveLength(4);
    expect(all(waiting, ".sp-puck--lit")).toHaveLength(0);
    expect(all(waiting, ".sp-dim")).toHaveLength(1);
    expect(all(first, ".sp-dim")).toHaveLength(0);
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Pull a puck back and let go");
    expect(inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${waiting === "p1" ? "Blue" : "Red"} is aiming`,
    );
    expect(inSeat(first, `flicks-${first}`)?.textContent).toContain("1/10");
  });

  it("stretches a band while pulling and flicks the puck the other way on lift", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const rest = other(first);
    const { puck, pull } = aimAtGap(first);
    const from = onSeat(puck);
    const before = pucks(rest).find((p) => p.id === puck.id) as Spot;
    pointer(first, "pointerdown", 1, from);
    pointer(first, "pointermove", 1, onSeat({ x: puck.x + pull.x, y: puck.y + pull.y }));
    harness.frames(2);
    await settle();
    const band = inSeat(first, "band");
    expect(band).not.toBeNull();
    expect(band?.dataset.armed).toBe("true");
    expect(Number(band?.dataset.power)).toBeGreaterThan(0.3);
    expect(inSeat(first, "aim-line")).not.toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Let go to flick");
    expect(inSeat(rest, "band")).toBeNull();
    pointer(first, "pointerup", 1, onSeat({ x: puck.x + pull.x, y: puck.y + pull.y }));
    harness.frames(10);
    await settle();
    expect(stage()).toBe("slide");
    expect(inSeat(first, "band")).toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Pucks are sliding");
    expect(harness.audioPlayed).toContain("tap");
    // the same puck is moving up the rink in this seat, and the other seat sees it moving down
    const moved = ownPucks(first).find((p) => p.id === puck.id) as Spot;
    expect(moved.y).toBeLessThan(puck.y - 5);
    const seenAcross = pucks(rest).find((p) => p.id === puck.id) as Spot;
    expect(seenAcross.y).toBeGreaterThan(before.y + 5);
    // it settles, the beat counts out and the turn passes
    await until(harness, "beat");
    expect(stage()).toBe("beat");
    await until(harness, "aim");
    expect(mover()).toBe(rest);
    expect(flicks(first)).toBe(1);
    expect(flicks(rest)).toBe(0);
  });

  it("counts pucks across and sounds a puck crossing the barrier", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const { puck, pull } = aimAtGap(first, 30);
    flick(first, puck, pull);
    harness.frames(2);
    await settle();
    await until(harness, "beat", 200);
    const own = pucks(first).find((p) => p.id === puck.id) as Spot;
    // however the puck bounced, the view's own count agrees with where it lies
    const across = ownPucks(first).filter((p) => p.across).length;
    expect(inSeat(first, `home-${first}-${first}`)?.dataset.value).toBe(String(4 - across));
    expect(own.across).toBe(own.y < MID - 1.5);
    expect(across).toBeGreaterThanOrEqual(0);
    expect(harness.audioPlayed.some((id) => ["score", "hit", "tap"].includes(id))).toBe(true);
  });

  it("ignores the waiting seat, a rival puck, empty ice and a second finger", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const rest = other(first);
    const own = aimAtGap(first);
    // the waiting seat cannot pull its own puck
    const theirs = aimAtGap(rest);
    pointer(rest, "pointerdown", 1, onSeat(theirs.puck));
    pointer(rest, "pointermove", 1, onSeat({ x: theirs.puck.x + 20, y: theirs.puck.y + 20 }));
    harness.frames(1);
    await settle();
    expect(inSeat(rest, "band")).toBeNull();
    expect(inSeat(first, "band")).toBeNull();
    pointer(rest, "pointerup", 1, onSeat(theirs.puck));
    // a rival puck is not the seat's to flick
    const rival = pucks(first).find((p) => !p.own) as Spot;
    pointer(first, "pointerdown", 2, onSeat(rival));
    pointer(first, "pointermove", 2, onSeat({ x: rival.x, y: rival.y - 30 }));
    harness.frames(1);
    await settle();
    expect(inSeat(first, "band")).toBeNull();
    pointer(first, "pointerup", 2, onSeat(rival));
    // empty ice
    pointer(first, "pointerdown", 3, onSeat({ x: 50, y: 160 }));
    pointer(first, "pointermove", 3, onSeat({ x: 50, y: 130 }));
    harness.frames(1);
    await settle();
    expect(inSeat(first, "band")).toBeNull();
    pointer(first, "pointerup", 3, onSeat({ x: 50, y: 160 }));
    // a second finger does not take over the pull
    pointer(first, "pointerdown", 4, onSeat(own.puck));
    pointer(first, "pointerdown", 5, onSeat(own.puck));
    pointer(first, "pointermove", 5, onSeat({ x: own.puck.x, y: own.puck.y + 40 }));
    harness.frames(1);
    await settle();
    expect(inSeat(first, "band")?.dataset.power).toBe("0.00");
    pointer(first, "pointerup", 5, onSeat(own.puck));
    pointer(first, "pointerup", 4, onSeat(own.puck));
    harness.frames(1);
    await settle();
    expect(stage()).toBe("aim");
    expect(mover()).toBe(first);
  });

  it("cancels a pull shorter than the least that counts and says so", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const { puck } = aimAtGap(first);
    flick(first, puck, { x: 0, y: PULL_MIN - 4 });
    harness.frames(2);
    await settle();
    expect(stage()).toBe("aim");
    expect(inSeat(first, "band")).toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Pull the puck back further");
    // and the same finger can try again
    const again = aimAtGap(first);
    flick(first, again.puck, again.pull, 2);
    harness.frames(2);
    await settle();
    expect(stage()).toBe("slide");
  });

  it("keeps the barrier drawn with its gap and runs the clock down for the seat to move", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const bars = all(first, "[data-testid='barrier'] rect.sp-bar");
    expect(bars).toHaveLength(2);
    expect(Number(bars[0]?.getAttribute("width"))).toBe(GAP_LEFT);
    expect(Number(bars[1]?.getAttribute("x"))).toBe(GAP_RIGHT);
    const before = Number(inSeat(first, `clock-${first}`)?.dataset.fill);
    harness.frames(120);
    await settle();
    expect(Number(inSeat(first, `clock-${first}`)?.dataset.fill)).toBeLessThan(before - 0.2);
    expect(Number(inSeat(other(first), `clock-${other(first)}`)?.dataset.fill)).toBe(0);
  });
});

describe("Glacier Flick view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and flicks by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("zone-p1")?.dataset.disabled).toBeUndefined();
    expect(inSeat("p1", "home-p2-p1")?.textContent).toContain("Bot");
    expect(inSeat("p2", "status-p2")?.textContent).not.toBe("");
    for (let i = 0; i < 12 && flicks("p1") < 1; i += 1) {
      if (mover() === "p1" && stage() === "aim") {
        const { puck, pull } = aimAtGap("p1");
        flick("p1", puck, pull, i + 1);
      }
      harness.frames(10);
      await settle();
    }
    expect(flicks("p1")).toBe(1);
    // the bot takes its turn: it gets its flick in after the beat and its think time
    for (let i = 0; i < 120 && flicks("p2") < 1; i += 1) {
      harness.frames(10);
      await settle();
    }
    expect(flicks("p2")).toBe(1);
  }, 30000);
});

describe("Glacier Flick view: reduced motion", () => {
  it("draws the lit pucks without the pulse and still plays", async () => {
    const harness = await play("friend", null, true);
    expect(q("sling-p1")?.dataset.reduced).toBe("true");
    const first = mover() ?? "p1";
    expect(all(first, ".sp-glow")).toHaveLength(4);
    expect(all(first, ".sp-glow--pulse")).toHaveLength(0);
    const { puck, pull } = aimAtGap(first);
    flick(first, puck, pull);
    harness.frames(2);
    await settle();
    expect(stage()).toBe("slide");
  });
});

describe("Glacier Flick view: the seat view on its own", () => {
  const played: string[] = [];
  const props = (patch: Partial<SlingView> = {}): SeatProps<SlingView, SlingAction> => {
    const state = slingPuckCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return {
      seat: "p1",
      view: { ...viewOf(state, "p1"), ...patch },
      phase: "playing",
      mode: "friend",
      isBot: false,
      scores: { p1: 0, p2: 0 },
      submit: () => true,
      size: SEAT_BOX,
      feel: createFeel({
        audio: { play: (id) => played.push(id) > 0 },
        haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
        settings: () => ({ sound: true, haptics: false, reducedMotion: false }),
        rng: createRng(2),
      }),
      reducedMotion: false,
    };
  };
  const mount = (p: SeatProps<SlingView, SlingAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<SlingSeat {...p} />, host);
    return host;
  };
  const status = (host: HTMLElement): string | undefined | null =>
    host.querySelector("[data-testid='status-p1']")?.textContent;

  it("shows a short pull as unarmed and a long one as armed with its aim line", () => {
    const base = props();
    const puck = base.view.pucks[0] as SlingView["pucks"][number];
    const line: readonly [{ x: number; y: number }, { x: number; y: number }] = [
      { x: puck.x, y: puck.y },
      { x: puck.x, y: puck.y - 20 },
    ];
    const short = mount({
      ...base,
      view: {
        ...base.view,
        held: { puck: 0, dx: 0, dy: 4, power: 0.08, armed: false, line: [line[0], line[0]] },
      },
    });
    expect(short.querySelector("[data-testid='band']")?.getAttribute("data-armed")).toBe("false");
    expect(short.querySelector("[data-testid='aim-line']")).toBeNull();
    expect(status(short)).toBe("Pull back further");
    const long = mount({
      ...base,
      view: { ...base.view, held: { puck: 0, dx: 0, dy: 30, power: 0.6, armed: true, line } },
    });
    expect(long.querySelector("[data-testid='band']")?.getAttribute("data-armed")).toBe("true");
    expect(long.querySelector("[data-testid='aim-line']")).not.toBeNull();
    expect(long.querySelector(".sp-puck--held")).not.toBeNull();
  });

  it("shows the result of a finished match and a skipped turn", () => {
    expect(status(mount(props({ stage: "over", winner: "p1" })))).toBe("Red wins");
    expect(status(mount(props({ stage: "over", winner: "p2" })))).toBe("Blue wins");
    expect(status(mount(props({ stage: "over", draw: true })))).toBe("A draw");
    expect(status(mount({ ...props(), phase: "countdown" }))).toBe("Get ready");
    const skipped = mount(
      props({ stage: "beat", last: { seat: "p1", puck: null, power: 0, skipped: true } }),
    );
    expect(status(skipped)).toBe("Out of time");
  });

  it("marks a puck that is across and sounds it once when it crosses", async () => {
    const base = props();
    const host = mount(base);
    const first = base.view.pucks[0] as SlingView["pucks"][number];
    const crossed = base.view.pucks.map((p) =>
      p.id === first.id ? { ...p, y: 60, across: true } : p,
    );
    render(
      <SlingSeat {...base} view={{ ...base.view, stage: "slide", turn: "p1", pucks: crossed }} />,
      host,
    );
    await settle();
    expect(
      host.querySelector(`[data-testid='puck-${first.id}']`)?.getAttribute("data-across"),
    ).toBe("true");
    expect(host.querySelector(".sp-puck__across")).not.toBeNull();
    expect(played).toContain("score");
  });
});
