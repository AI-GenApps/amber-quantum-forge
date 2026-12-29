import { createRng } from "@web-games/kit";
import {
  AIM_TICKS,
  BASE_LEFT,
  BASE_LENGTH,
  type CarromAction,
  type CarromView,
  core as carromCore,
  PULL_MIN,
  SLIDE_TICKS,
  view as viewOf,
} from "@web-games/two-player-core/games/86-carrom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { CarromSeat } from "./CarromSeat";
import {
  baselineX,
  boardToSeat,
  boxOf,
  GRAB_RADIUS,
  nearStriker,
  onSlideTrack,
  pullBetween,
  SLIDER,
  seatToBoard,
  slideFraction,
} from "./geometry";
import { game } from "./index";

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

/** A board point as a point of the seat's frame. */
const onSeat = (point: { x: number; y: number }) => boardToSeat(SEAT_BOX, ZERO, point);

const mover = (): Seat | null =>
  q("carrom-p1")?.dataset.turn === "yours"
    ? "p1"
    : q("carrom-p2")?.dataset.turn === "yours"
      ? "p2"
      : null;
const stage = (): string | undefined => q("carrom-p1")?.dataset.stage;
const strikes = (): number => Number(inSeat("p1", "strikes-p1")?.dataset.strikes);
const strikerAt = (seat: Seat): { x: number; y: number } => {
  const el = inSeat(seat, "striker");
  return { x: Number(el?.dataset.x), y: Number(el?.dataset.y) };
};
const pieces = (seat: Seat) =>
  all(seat, "[data-testid^='piece-']").map((el) => ({
    id: Number(el.dataset.testid?.slice(6)),
    kind: el.dataset.kind,
    own: el.dataset.own === "true",
    x: Number(el.dataset.x),
    y: Number(el.dataset.y),
  }));

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(86, "AS", {
    slug: "carrom",
    name: "Carrom",
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "carrom", mode, level, seed: 6 });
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
const until = async (harness: Harness, want: string, limit = 160): Promise<void> => {
  for (let i = 0; i < limit && stage() !== want; i += 1) {
    harness.frames(6);
    await settle();
  }
};

/** Presses on the striker, pulls it back `length` units (straight down in the seat's frame) and lifts. */
const strike = (seat: Seat, length = 24, id = 1): void => {
  const at = strikerAt(seat);
  const to = { x: at.x, y: at.y + length };
  pointer(seat, "pointerdown", id, onSeat(at));
  pointer(seat, "pointermove", id, onSeat(to));
  pointer(seat, "pointerup", id, onSeat(to));
};

describe("Carrom view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(carromCore);
    expect(game.Seat).toBe(CarromSeat);
  });

  it("maps seat pixels to board units and back", () => {
    const at = { x: 140, y: 210 };
    const there = seatToBoard(SEAT_BOX, { x: 4, y: 3 }, at);
    const back = boardToSeat(SEAT_BOX, { x: 4, y: 3 }, there);
    expect(back.x).toBeCloseTo(at.x, 6);
    expect(back.y).toBeCloseTo(at.y, 6);
    expect(boxOf(null, SEAT_BOX)).toBe(SEAT_BOX);
    expect(pullBetween({ x: 10, y: 20 }, { x: 4, y: 35 })).toEqual({ dx: -6, dy: 15 });
  });

  it("turns a place on the baseline into a fraction and back", () => {
    expect(slideFraction(BASE_LEFT)).toBe(0);
    expect(slideFraction(BASE_LEFT + BASE_LENGTH)).toBe(1);
    expect(slideFraction(-20)).toBe(0);
    expect(baselineX(0.5)).toBeCloseTo(50, 9);
    expect(baselineX(slideFraction(61))).toBeCloseTo(61, 9);
  });

  it("grabs the striker within reach and slides on the slot or the bar only", () => {
    expect(nearStriker({ x: 50, y: 84 }, { x: 50 + GRAB_RADIUS - 0.1, y: 84 })).toBe(true);
    expect(nearStriker({ x: 50, y: 84 }, { x: 50 + GRAB_RADIUS + 0.1, y: 84 })).toBe(false);
    expect(onSlideTrack({ x: 30, y: 84 })).toBe(true);
    expect(onSlideTrack({ x: 30, y: SLIDER.y })).toBe(true);
    expect(onSlideTrack({ x: 30, y: 60 })).toBe(false);
    expect(onSlideTrack({ x: 5, y: 84 })).toBe(false);
  });
});

describe("Carrom view: vs Friend", () => {
  it("draws the whole board in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='carrom-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='carrom-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      const all19 = pieces(seat);
      expect(all19).toHaveLength(19);
      expect(all19.filter((p) => p.kind === "queen")).toHaveLength(1);
      expect(all19.filter((p) => p.own)).toHaveLength(9);
      expect(all(seat, "[data-testid='pocket']")).toHaveLength(4);
      expect(all(seat, "[data-testid^='baseline-']")).toHaveLength(2);
      expect(inSeat(seat, `left-${seat}-${seat}`)?.dataset.value).toBe("9");
      expect(inSeat(seat, "queen-badge")?.dataset.status).toBe("board");
    }
    const first = mover() ?? "p1";
    const waiting = other(first);
    expect(inSeat(first, "striker")?.dataset.live).toBe("true");
    expect(inSeat(waiting, "striker")?.dataset.live).toBe("false");
    expect(all(waiting, ".cr-striker--dim")).toHaveLength(1);
    expect(all(first, ".cr-striker--dim")).toHaveLength(0);
    expect(all(first, ".cr-glow--pulse")).toHaveLength(1);
    // the striker sits on the near baseline of the seat that moves, and on the far one for the rival
    expect(strikerAt(first).y).toBeGreaterThan(50);
    expect(strikerAt(waiting).y).toBeLessThan(50);
    expect(inSeat(first, `status-${first}`)?.textContent).toBe(
      "Slide the striker, then pull it back",
    );
    expect(inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${first === "p1" ? "Red" : "Blue"} is aiming`,
    );
    expect(inSeat(first, `strikes-${first}`)?.textContent).toBe("1/30");
  });

  it("slides the striker along the baseline from the bar and from the slot, in both seats", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    pointer(first, "pointerdown", 1, onSeat({ x: baselineX(0.2), y: SLIDER.y }));
    harness.frames(1);
    await settle();
    expect(strikerAt(first).x).toBeCloseTo(baselineX(0.2), 0);
    expect(Number(inSeat(first, "slider")?.dataset.x)).toBeCloseTo(baselineX(0.2), 0);
    pointer(first, "pointermove", 1, onSeat({ x: baselineX(0.8), y: SLIDER.y + 3 }));
    harness.frames(1);
    await settle();
    expect(strikerAt(first).x).toBeCloseTo(baselineX(0.8), 0);
    // the rival's copy of the same striker is the half-turned picture of it
    const rest = other(first);
    expect(strikerAt(rest).x).toBeCloseTo(100 - baselineX(0.8), 0);
    expect(strikerAt(rest).y).toBeCloseTo(100 - strikerAt(first).y, 0);
    pointer(first, "pointerup", 1, onSeat({ x: baselineX(0.8), y: SLIDER.y }));
    // the baseline slot slides it too
    pointer(first, "pointerdown", 2, onSeat({ x: baselineX(0.35), y: 84 + 4 }));
    pointer(first, "pointerup", 2, onSeat({ x: baselineX(0.35), y: 84 }));
    harness.frames(1);
    await settle();
    expect(strikerAt(first).x).toBeCloseTo(baselineX(0.35), 0);
    expect(stage()).toBe("slide");
  });

  it("slides the striker by dragging it sideways and pulls it on a drag back", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const at = strikerAt(first);
    pointer(first, "pointerdown", 1, onSeat(at));
    pointer(first, "pointermove", 1, onSeat({ x: at.x + 14, y: at.y + 1 }));
    harness.frames(1);
    await settle();
    expect(strikerAt(first).x).toBeCloseTo(at.x + 14, 0);
    expect(inSeat(first, "band")).toBeNull();
    pointer(first, "pointerup", 1, onSeat({ x: at.x + 14, y: at.y }));
    expect(stage()).toBe("slide");
    const moved = strikerAt(first);
    pointer(first, "pointerdown", 2, onSeat(moved));
    pointer(first, "pointermove", 2, onSeat({ x: moved.x, y: moved.y + 20 }));
    harness.frames(1);
    await settle();
    expect(inSeat(first, "band")).not.toBeNull();
    expect(stage()).toBe("aim");
  });

  it("stretches a band with a power and aim line while pulling, and strikes the other way on lift", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const rest = other(first);
    const at = strikerAt(first);
    const to = { x: at.x + 6, y: at.y + 26 };
    pointer(first, "pointerdown", 1, onSeat(at));
    pointer(first, "pointermove", 1, onSeat(to));
    harness.frames(2);
    await settle();
    const band = inSeat(first, "band");
    expect(band?.dataset.armed).toBe("true");
    expect(Number(band?.dataset.power)).toBeGreaterThan(0.4);
    expect(inSeat(first, "aim-line")).not.toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Let go to strike");
    expect(inSeat(rest, "band")).toBeNull();
    expect(stage()).toBe("aim");
    pointer(first, "pointerup", 1, onSeat(to));
    harness.frames(8);
    await settle();
    expect(stage()).toBe("roll");
    expect(inSeat(first, "band")).toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Pieces are rolling");
    expect(harness.audioPlayed).toContain("tap");
    // the striker flies up the board in this seat and down it in the rival's
    expect(strikerAt(first).y).toBeLessThan(at.y - 3);
    expect(strikerAt(rest).y).toBeGreaterThan(100 - at.y + 3);
    await until(harness, "beat");
    expect(stage()).toBe("beat");
    await until(harness, "slide");
    expect(strikes()).toBe(1);
  });

  it("keeps all 19 pieces drawn on a seat only while they are on the board", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    strike(first, 36);
    await until(harness, "beat", 220);
    const onBoard = pieces(first).length;
    const left9 = Number(inSeat(first, `left-${first}-${first}`)?.dataset.value);
    const leftRival = Number(inSeat(first, `left-${other(first)}-${first}`)?.dataset.value);
    // every piece that is not drawn went into a pocket and is counted
    expect(19 - onBoard).toBeLessThanOrEqual(18 - left9 - leftRival + 1);
    expect(left9 + leftRival).toBeLessThanOrEqual(18);
  });

  it("ignores the waiting seat, a press on empty board, a rival piece and a second finger", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const rest = other(first);
    const theirs = strikerAt(rest);
    pointer(rest, "pointerdown", 1, onSeat(theirs));
    pointer(rest, "pointermove", 1, onSeat({ x: theirs.x, y: theirs.y + 20 }));
    harness.frames(1);
    await settle();
    expect(inSeat(rest, "band")).toBeNull();
    expect(inSeat(first, "band")).toBeNull();
    pointer(rest, "pointerup", 1, onSeat(theirs));
    // empty board
    pointer(first, "pointerdown", 2, onSeat({ x: 50, y: 40 }));
    pointer(first, "pointermove", 2, onSeat({ x: 50, y: 70 }));
    harness.frames(1);
    await settle();
    expect(inSeat(first, "band")).toBeNull();
    pointer(first, "pointerup", 2, onSeat({ x: 50, y: 40 }));
    // a second finger does not take over the pull
    const at = strikerAt(first);
    pointer(first, "pointerdown", 4, onSeat(at));
    pointer(first, "pointerdown", 5, onSeat(at));
    pointer(first, "pointermove", 4, onSeat({ x: at.x, y: at.y + 18 }));
    pointer(first, "pointermove", 5, onSeat({ x: at.x, y: at.y + 40 }));
    harness.frames(1);
    await settle();
    expect(Number(inSeat(first, "band")?.dataset.power)).toBeLessThan(0.6);
    pointer(first, "pointercancel", 5, onSeat(at));
    pointer(first, "pointercancel", 4, onSeat(at));
    harness.frames(1);
    await settle();
    expect(stage()).toBe("aim");
    expect(mover()).toBe(first);
    expect(inSeat(first, "band")).toBeNull();
  });

  it("cancels a pull shorter than the least that counts and says so", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    strike(first, PULL_MIN - 3);
    harness.frames(2);
    await settle();
    expect(stage()).toBe("aim");
    expect(inSeat(first, "band")).toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Pull the striker back further");
    // and the same finger can pull again
    strike(first, 28, 2);
    harness.frames(2);
    await settle();
    expect(stage()).toBe("roll");
  });

  it("runs the clock down for the seat to move, from the slide time to the aim time", async () => {
    const harness = await play("friend");
    const first = mover() ?? "p1";
    const before = Number(inSeat(first, `clock-${first}`)?.dataset.fill);
    harness.frames(120);
    await settle();
    const later = Number(inSeat(first, `clock-${first}`)?.dataset.fill);
    expect(later).toBeLessThan(before - 0.15);
    expect(Number(inSeat(other(first), `clock-${other(first)}`)?.dataset.fill)).toBe(0);
    expect(SLIDE_TICKS).toBeLessThan(AIM_TICKS);
  });
});

describe("Carrom view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and strikes by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("zone-p1")?.dataset.disabled).toBeUndefined();
    expect(inSeat("p1", "left-p2-p1")?.textContent).toContain("Bot");
    expect(inSeat("p2", "status-p2")?.textContent).not.toBe("");
    for (let i = 0; i < 40 && strikes() < 1; i += 1) {
      if (mover() === "p1" && stage() === "slide") strike("p1", 26, i + 1);
      harness.frames(10);
      await settle();
    }
    expect(strikes()).toBeGreaterThanOrEqual(1);
    // the bot gets its strike in after its think time, whoever started
    const seen: string[] = [];
    for (let i = 0; i < 400 && !seen.includes("p2"); i += 1) {
      if (mover() === "p1" && stage() === "slide") strike("p1", 26, 100 + i);
      if (mover() === "p2") seen.push("p2");
      harness.frames(10);
      await settle();
    }
    expect(seen).toContain("p2");
    expect(inSeat("p2", "status-p2")?.textContent).toBe("Bot is aiming");
  }, 60000);
});

describe("Carrom view: reduced motion", () => {
  it("draws the lit striker without the pulse and still plays", async () => {
    const harness = await play("friend", null, true);
    expect(q("carrom-p1")?.dataset.reduced).toBe("true");
    const first = mover() ?? "p1";
    expect(all(first, ".cr-glow")).toHaveLength(1);
    expect(all(first, ".cr-glow--pulse")).toHaveLength(0);
    strike(first);
    harness.frames(2);
    await settle();
    expect(stage()).toBe("roll");
  });
});

describe("Carrom view: the seat view on its own", () => {
  const played: string[] = [];
  const props = (patch: Partial<CarromView> = {}): SeatProps<CarromView, CarromAction> => {
    const state = carromCore.init({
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
  const mount = (p: SeatProps<CarromView, CarromAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<CarromSeat {...p} />, host);
    return host;
  };
  const status = (host: HTMLElement): string | undefined | null =>
    host.querySelector("[data-testid='status-p1']")?.textContent;
  const last = (patch: Partial<NonNullable<CarromView["last"]>>): CarromView["last"] => ({
    seat: "p1",
    own: 0,
    rival: 0,
    queen: null,
    foul: false,
    skipped: false,
    keeps: false,
    ...patch,
  });

  it("shows a short pull as unarmed and a long one as armed with its aim line", () => {
    const base = props();
    const striker = base.view.striker as NonNullable<CarromView["striker"]>;
    const line: readonly [{ x: number; y: number }, { x: number; y: number }] = [
      { x: striker.x, y: striker.y },
      { x: striker.x, y: striker.y - 40 },
    ];
    const short = mount({
      ...base,
      view: {
        ...base.view,
        stage: "aim",
        held: { dx: 0, dy: 4, power: 0.1, armed: false, line: [line[0], line[0]] },
      },
    });
    expect(short.querySelector("[data-testid='band']")?.getAttribute("data-armed")).toBe("false");
    expect(short.querySelector("[data-testid='aim-line']")).toBeNull();
    expect(status(short)).toBe("Pull back further");
    const long = mount({
      ...base,
      view: {
        ...base.view,
        stage: "aim",
        held: { dx: 0, dy: 30, power: 0.75, armed: true, line },
      },
    });
    expect(long.querySelector("[data-testid='band']")?.getAttribute("data-armed")).toBe("true");
    expect(long.querySelector("[data-testid='aim-line']")).not.toBeNull();
    expect(status(long)).toBe("Let go to strike");
  });

  it("reads the result of the last strike, a foul, a skipped turn and the end of the match", () => {
    expect(status(mount(props({ stage: "over", winner: "p1" })))).toBe("Red wins");
    expect(status(mount(props({ stage: "over", winner: "p2" })))).toBe("Blue wins");
    expect(status(mount(props({ stage: "over", draw: true })))).toBe("A draw");
    expect(status(mount({ ...props(), phase: "countdown" }))).toBe("Get ready");
    expect(status(mount(props({ stage: "beat", last: last({ skipped: true }) })))).toBe(
      "Red ran out of time",
    );
    expect(status(mount(props({ stage: "beat", last: last({ foul: true }) })))).toBe(
      "Red: foul, a puck goes back",
    );
    expect(status(mount(props({ stage: "beat", last: last({ own: 2 }) })))).toBe("Red potted 2");
    expect(status(mount(props({ stage: "beat", last: last({ rival: 1 }) })))).toBe(
      "Red potted a puck of Blue",
    );
    expect(status(mount(props({ stage: "beat", last: last({ queen: "returned" }) })))).toBe(
      "The queen goes back to the centre",
    );
    expect(
      status(mount(props({ stage: "beat", last: last({ seat: "p2", queen: "covered" }) }))),
    ).toBe("Blue covered the queen");
    expect(status(mount(props({ stage: "beat", last: last({}) })))).toBe("No pot");
  });

  it("shows the queen's state and asks the seat to cover her", () => {
    const pending = mount(props({ queen: { status: "pending", by: "p1" } }));
    expect(pending.querySelector("[data-testid='queen-badge']")?.getAttribute("data-status")).toBe(
      "pending",
    );
    expect(status(pending)).toBe("Cover the queen with your next puck");
    const covered = mount(props({ queen: { status: "covered", by: "p2" } }));
    expect(covered.querySelector("[data-testid='queen-badge']")?.getAttribute("data-by")).toBe(
      "p2",
    );
    expect(covered.querySelector(".cr-queen-ring--p2")).not.toBeNull();
  });

  it("sounds a piece that drops into a pocket once", async () => {
    const base = props();
    const host = mount(base);
    const first = base.view.pieces.find((p) => p.own) as CarromView["pieces"][number];
    const potted = base.view.pieces.map((p) => (p.id === first.id ? { ...p, down: true } : p));
    await act(() => {
      render(
        <CarromSeat {...base} view={{ ...base.view, stage: "roll", turn: "p1", pieces: potted }} />,
        host,
      );
    });
    expect(host.querySelector(`[data-testid='piece-${first.id}']`)).toBeNull();
    expect(played).toContain("score");
  });
});
