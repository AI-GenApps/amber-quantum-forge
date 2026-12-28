import { createRng } from "@web-games/kit";
import {
  type BowlAction,
  type BowlView,
  HEAD_PIN_Y,
  PIN_SLOTS,
  scoreCard,
  core as tenPinBowlingCore,
  viewBowling,
} from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { BowlSeat } from "./BowlSeat";
import {
  boxOf,
  FOUL_Y,
  LANE_CX,
  LANE_SCALE,
  onLane,
  pictureOf,
  placeBall,
  seatPointOf,
  VIEW_H,
  VIEW_W,
} from "./geometry";
import { game } from "./index";
import { rollMarks } from "./marks";
import { frameLabel, resultText, statusText } from "./status";
import { curvatureOf, rollOf, type Sample, speedOf } from "./swipe";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const inSeat = (seat: Seat, id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;

const pointer = (seat: Seat, type: string, id: number, x: number, y: number): void => {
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

/** The seat whose turn it is to roll, read from the views. */
const roller = (): Seat | null =>
  q("bowl-p1")?.dataset.turn === "yours"
    ? "p1"
    : q("bowl-p2")?.dataset.turn === "yours"
      ? "p2"
      : null;
const stage = (): string | undefined => q("bowl-p1")?.dataset.stage;

/** Presses at `x`, swipes up through two points and lifts. */
const swipeUp = (seat: Seat, x = 195, length = 120, id = 1): void => {
  pointer(seat, "pointerdown", id, x, 300);
  pointer(seat, "pointermove", id, x, 300 - length / 2);
  pointer(seat, "pointermove", id, x, 300 - length);
  pointer(seat, "pointerup", id, x, 300 - length);
};

/** Boots the game and stops once the countdown is over. */
const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(79, "AS", {
    slug: "ten-pin-bowling",
    name: "Ten Pin Bowling",
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "ten-pin-bowling", mode, level, seed: 4 });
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

/** Runs frames until the lane stage is `wanted` (or gives up). */
const until = async (harness: Harness, wanted: string, limit = 300): Promise<void> => {
  for (let i = 0; i < limit && stage() !== wanted; i += 1) {
    harness.frames(10);
    if (i % 5 === 0) await settle();
  }
  await settle();
};

const sample = (x: number, y: number, t: number): Sample => ({ x, y, t });

describe("Ten Pin Bowling view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(tenPinBowlingCore);
    expect(game.Seat).toBe(BowlSeat);
  });

  it("places lane points in the picture and the picture in the seat, and back", () => {
    expect(onLane(0, 0)).toEqual({ x: LANE_CX, y: FOUL_Y });
    expect(onLane(10, 50)).toEqual({ x: LANE_CX + 10 * LANE_SCALE, y: FOUL_Y - 50 * LANE_SCALE });
    const box = { width: VIEW_W, height: VIEW_H };
    expect(seatPointOf(box, { x: 10, y: 20 }, { x: 5, y: 7 })).toEqual({ x: 15, y: 27 });
    expect(seatPointOf({ width: VIEW_W + 100, height: VIEW_H }, { x: 0, y: 0 }).x).toBe(50);
    expect(pictureOf({ width: VIEW_W + 100, height: VIEW_H }, { x: 50, y: 0 }).x).toBe(0);
    expect(boxOf(null, box)).toBe(box);
  });

  it("puts the ball where the finger lands, kept inside the playing width", () => {
    expect(placeBall(LANE_CX)).toBe(0);
    expect(placeBall(LANE_CX + 30)).toBe(5);
    expect(placeBall(LANE_CX - 30)).toBe(-5);
    expect(placeBall(-1000)).toBe(-15);
    expect(placeBall(1000)).toBe(15);
  });

  it("reads curvature, speed and the roll from the swipe", () => {
    const straight = [sample(0, 0, 0), sample(0, -50, 50), sample(0, -100, 100)];
    expect(curvatureOf(straight)).toBe(0);
    expect(curvatureOf(straight.slice(0, 2))).toBe(0);
    // the middle lies left of the chord: the path bends right at the end, a positive hook
    const bendsRight = [sample(0, 0, 0), sample(-20, -50, 50), sample(0, -100, 100)];
    expect(curvatureOf(bendsRight)).toBeCloseTo(0.2, 5);
    const bendsLeft = [sample(0, 0, 0), sample(20, -50, 50), sample(0, -100, 100)];
    expect(curvatureOf(bendsLeft)).toBeCloseTo(-0.2, 5);
    expect(curvatureOf([sample(0, 0, 0), sample(-500, -50, 5), sample(0, -100, 10)])).toBe(1);
    expect(speedOf(straight)).toBeCloseTo(1000, 5);
    // time spent resting before the finger moves does not slow the swipe
    expect(
      speedOf([sample(0, 0, 0), sample(0, 0, 400), sample(0, -50, 450), sample(0, -100, 500)]),
    ).toBeCloseTo(1000, 0);
    expect(speedOf([sample(0, 0, 0), sample(0, -100, 0)])).toBeCloseTo(100 / 0.016, 3);
    expect(speedOf([])).toBe(0);
    expect(rollOf(3, [])).toBeNull();
    expect(rollOf(3, straight)).toEqual({
      type: "roll",
      x: 3,
      dx: 0,
      dy: -100,
      curve: 0,
      speed: 1000,
    });
  });

  it("prints scorecard marks", () => {
    expect(rollMarks([10])).toEqual(["X"]);
    expect(rollMarks([7, 3])).toEqual(["7", "/"]);
    expect(rollMarks([0, 0])).toEqual(["-", "-"]);
    expect(rollMarks([0, 10])).toEqual(["-", "/"]);
    expect(rollMarks([10, 3, 7])).toEqual(["X", "3", "/"]);
    expect(rollMarks([10, 10, 10])).toEqual(["X", "X", "X"]);
    expect(rollMarks([6, 4, 10])).toEqual(["6", "/", "X"]);
    expect(rollMarks([])).toEqual([]);
  });
});

describe("Ten Pin Bowling view: vs Friend", () => {
  it("draws a lane, the rival lane and a scoreboard in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bowl-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='bowl-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(inSeat(seat, `lane-${seat}`)).not.toBeNull();
      expect(inSeat(seat, `lane-${other(seat)}`)).not.toBeNull();
      expect(inSeat(seat, `lane-${seat}`)?.querySelectorAll("[data-testid^='pin-']")).toHaveLength(
        10,
      );
      expect(inSeat(seat, `strip-${seat}`)).not.toBeNull();
      expect(inSeat(seat, "frame-label")?.textContent).toBe("Frame 1 of 4  Roll 1");
      expect(inSeat(seat, `frame-${seat}-3`)).not.toBeNull();
      expect(inSeat(seat, "mini-label")?.textContent).toBe(
        `${seat === "p1" ? "Blue" : "Red"}'s lane`,
      );
    }
    const first = roller() ?? "p1";
    const waiting = other(first);
    expect(inSeat(first, `lane-${first}`)?.dataset.dim).toBe("false");
    expect(inSeat(waiting, `lane-${waiting}`)?.dataset.dim).toBe("true");
    expect(inSeat(first, `lane-${first}`)?.querySelector(".bw-ball--lit")).not.toBeNull();
    expect(inSeat(waiting, `lane-${waiting}`)?.querySelector(".bw-ball--lit")).toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Press, then swipe up");
    expect(inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${waiting === "p1" ? "Blue" : "Red"} is aiming`,
    );
    expect(inSeat(first, "clock")).not.toBeNull();
  });

  it("places the ball where the finger lands and follows the swipe", async () => {
    const harness = await play("friend");
    const first = roller() ?? "p1";
    pointer(first, "pointerdown", 1, 195, 300);
    pointer(first, "pointermove", 1, 195, 270);
    pointer(first, "pointermove", 1, 195, 240);
    harness.frames(2);
    await settle();
    expect(inSeat(first, "swipe")).not.toBeNull();
    expect(inSeat(first, "hint")).toBeNull();
    expect(stage()).toBe("aim");
    pointer(first, "pointerup", 1, 195, 240);
    harness.frames(3);
    await settle();
    expect(stage()).toBe("roll");
    expect(inSeat(first, "swipe")).toBeNull();
    // the other seat watches the roll on the small lane
    const rest = other(first);
    expect(inSeat(rest, `lane-${first}`)?.querySelector("[data-testid='ball']")).not.toBeNull();
    expect(inSeat(rest, `status-${rest}`)?.textContent).toBe(
      `${rest === "p1" ? "Blue" : "Red"} is rolling`,
    );
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Rolling");
    expect(roller()).toBeNull();
  });

  it("rolls, counts the pins, sounds the roll and then keeps or passes the lane", async () => {
    const harness = await play("friend");
    const first = roller() ?? "p1";
    swipeUp(first);
    await until(harness, "beat");
    expect(stage()).toBe("beat");
    const result = inSeat(first, "result");
    expect(result).not.toBeNull();
    expect(
      ["Strike!", "Spare!", "Gutter ball", "No pins"].includes(result?.textContent ?? "") ||
        /pins?$/.test(result?.textContent ?? ""),
    ).toBe(true);
    expect(harness.audioPlayed.some((id) => ["win", "hit", "score", "miss"].includes(id))).toBe(
      true,
    );
    const filled = inSeat(first, `frame-${first}-0`)?.querySelector(
      ".bw-frame__marks",
    )?.textContent;
    expect(filled).toBeTruthy();
    await until(harness, "aim");
    // a strike hands the lane over; any other roll leaves a second roll on the same lane
    const marks = filled ?? "";
    expect(roller()).toBe(marks === "X" ? other(first) : first);
  });

  it("ignores a press from the waiting seat and sends back a swipe that is too short", async () => {
    const harness = await play("friend");
    const first = roller() ?? "p1";
    swipeUp(other(first));
    harness.frames(3);
    await settle();
    expect(stage()).toBe("aim");
    // a 10 point swipe is cancelled; the same seat can try again
    swipeUp(first, 195, 10);
    harness.frames(3);
    await settle();
    expect(stage()).toBe("aim");
    expect(roller()).toBe(first);
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Swipe up, a bit faster");
    swipeUp(first, 195, 120, 2);
    harness.frames(3);
    await settle();
    expect(stage()).toBe("roll");
  });

  it("follows only one finger per seat", async () => {
    const harness = await play("friend");
    const first = roller() ?? "p1";
    pointer(first, "pointerdown", 1, 195, 300);
    pointer(first, "pointerdown", 2, 300, 300);
    pointer(first, "pointermove", 2, 300, 200);
    pointer(first, "pointerup", 2, 300, 200);
    harness.frames(2);
    await settle();
    expect(stage()).toBe("aim");
    pointer(first, "pointermove", 1, 195, 250);
    pointer(first, "pointermove", 1, 195, 180);
    pointer(first, "pointerup", 1, 195, 180);
    harness.frames(3);
    await settle();
    expect(stage()).toBe("roll");
  });

  it("rolls a gutter ball when the eight seconds run out", async () => {
    const harness = await play("friend");
    expect(
      Number(inSeat("p1", "clock")?.dataset.left) + Number(inSeat("p2", "clock")?.dataset.left),
    ).toBeGreaterThan(0.9);
    harness.frames(60 * 8 + 10);
    await settle();
    expect(["roll", "beat"]).toContain(stage());
    await until(harness, "beat");
    expect(q("result")?.textContent ?? inSeat("p1", "result")?.textContent).toBe("Gutter ball");
  });
});

describe("Ten Pin Bowling view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and rolls by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(inSeat("p1", "mini-label")?.textContent).toBe("Bot's lane");
    let botRolled = false;
    for (let i = 0; i < 160 && !botRolled; i += 1) {
      if (roller() === "p1") swipeUp("p1", 195, 120, i + 1);
      harness.frames(30);
      await settle();
      botRolled =
        (inSeat("p1", "frame-p2-0")?.querySelector(".bw-frame__marks")?.textContent ?? "") !== "";
    }
    expect(botRolled).toBe(true);
    expect(inSeat("p1", "row-p2")).not.toBeNull();
  });
});

describe("Ten Pin Bowling view: reduced motion", () => {
  it("still plays, with no hint pulse and no sweep", async () => {
    const harness = await play("friend", null, true);
    expect(q("bowl-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector("[data-testid='hint']")).toBeNull();
    swipeUp(roller() ?? "p1");
    await until(harness, "beat");
    expect(stage()).toBe("beat");
    expect(app?.host.querySelector("[data-testid='sweep']")).toBeNull();
    expect(app?.host.querySelector(".bw-burst--pop")).toBeNull();
  });
});

describe("Ten Pin Bowling view: the seat view on its own", () => {
  const played: string[] = [];
  const state = tenPinBowlingCore.init({
    seed: 3,
    options: {},
    rng: createRng(3),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });
  const base = (reducedMotion = false): SeatProps<BowlView, BowlAction> => ({
    seat: "p1",
    view: viewBowling(state, "p1"),
    phase: "playing",
    mode: "friend",
    isBot: false,
    scores: { p1: 0, p2: 0 },
    submit: () => true,
    size: { width: 390, height: 410 },
    feel: createFeel({
      audio: { play: (id) => played.push(id) > 0 },
      haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
      settings: () => ({ sound: true, haptics: false, reducedMotion: false }),
      rng: createRng(2),
    }),
    reducedMotion,
  });
  const mount = (props: SeatProps<BowlView, BowlAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<BowlSeat {...props} />, host);
    return host;
  };

  it("shows the live pins: a fallen pin fades, a pin removed earlier is not drawn", () => {
    const props = base();
    const pins = PIN_SLOTS.map((slot, i) => ({ slot: i, x: slot.x, y: slot.y, standing: i > 2 }));
    const standing = props.view.standing.p1.map((on, i) => on && i !== 9);
    const host = mount({
      ...props,
      view: {
        ...props.view,
        stage: "roll",
        yourTurn: false,
        standing: { p1: standing, p2: props.view.standing.p2 },
        pins,
        ball: { x: 1, y: HEAD_PIN_Y - 6 },
      },
    });
    const lane = host.querySelector("[data-testid='lane-p1']");
    expect(lane?.querySelectorAll("[data-testid^='pin-']")).toHaveLength(9);
    expect(lane?.querySelector("[data-testid='pin-9']")).toBeNull();
    expect(lane?.querySelector("[data-testid='pin-1']")?.getAttribute("data-standing")).toBe(
      "false",
    );
    expect(lane?.querySelector("[data-testid='pin-1']")?.classList.contains("bw-pin--down")).toBe(
      true,
    );
    expect(lane?.querySelector("[data-testid='pin-5']")?.getAttribute("data-standing")).toBe(
      "true",
    );
    expect(lane?.querySelector("[data-resting='false']")).not.toBeNull();
    const still = mount({
      ...base(true),
      view: { ...props.view, stage: "roll", pins, ball: null },
    });
    expect(still.querySelector("[data-testid='pin-1']")?.classList.contains("bw-pin--gone")).toBe(
      true,
    );
  });

  it("marks strikes and spares on the card, and bursts for a strike", async () => {
    const props = base();
    const rolls = [10, 4, 6, 0, 0];
    const last = { seat: "p1" as const, pins: 10, strike: true, spare: false, gutter: false };
    const host = mount({
      ...props,
      view: {
        ...props.view,
        stage: "beat",
        yourTurn: false,
        cards: { p1: scoreCard(rolls), p2: props.view.cards.p2 },
        totals: { p1: 30, p2: 0 },
        last,
      },
    });
    expect(host.querySelector("[data-testid='frame-p1-0'] .bw-frame__marks")?.textContent).toBe(
      "X",
    );
    expect(host.querySelector("[data-testid='frame-p1-1'] .bw-frame__marks")?.textContent).toBe(
      "4 /",
    );
    expect(host.querySelector("[data-testid='frame-p1-0']")?.getAttribute("data-mark")).toBe(
      "strike",
    );
    expect(host.querySelector("[data-testid='burst']")).not.toBeNull();
    expect(host.querySelector("[data-testid='result']")?.textContent).toBe("Strike!");
    expect(host.querySelector("[data-testid='total-p1']")?.textContent).toBe("30");
    expect(host.querySelector("[data-testid='sweep']")).not.toBeNull();
    // a roll that ends after mounting gets one sound, from the seat that rolled it
    const host2 = mount(props);
    render(<BowlSeat {...props} view={{ ...props.view, stage: "beat", last }} />, host2);
    await settle();
    expect(played).toContain("win");
  });

  it("words the frame, the result and the status", () => {
    const view = base().view;
    expect(frameLabel(view)).toBe("Frame 1 of 4  Roll 1");
    expect(frameLabel({ ...view, attempt: 2 })).toBe("Roll-off 2 of 3");
    expect(resultText({ seat: "p1", pins: 3, strike: false, spare: false, gutter: false })).toBe(
      "3 pins",
    );
    expect(resultText({ seat: "p1", pins: 1, strike: false, spare: false, gutter: false })).toBe(
      "1 pin",
    );
    expect(resultText({ seat: "p1", pins: 0, strike: false, spare: false, gutter: false })).toBe(
      "No pins",
    );
    expect(resultText({ seat: "p1", pins: 0, strike: false, spare: false, gutter: true })).toBe(
      "Gutter ball",
    );
    expect(resultText({ seat: "p1", pins: 4, strike: false, spare: true, gutter: false })).toBe(
      "Spare!",
    );
    expect(statusText(view, false, false, false)).toBe("Get ready");
    expect(statusText(view, true, true, false)).toBe("Bot is aiming");
    expect(statusText({ ...view, winner: "draw" }, true, false, false)).toBe("A draw");
    expect(statusText({ ...view, winner: "p2" }, true, false, false)).toBe("Blue wins");
    expect(statusText({ ...view, yourTurn: false }, true, true, false)).toBe("Wait for the player");
    const rivalLast = { seat: "p2" as const, pins: 7, strike: false, spare: false, gutter: false };
    expect(
      statusText({ ...view, stage: "beat", yourTurn: false, last: rivalLast }, true, false, false),
    ).toBe("Blue: 7 pins");
  });
});
