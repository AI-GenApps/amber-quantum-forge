import { createRng } from "@web-games/kit";
import {
  type DartAction,
  type DartView,
  core as dartBoardCore,
  type Throw,
  viewDart,
} from "@web-games/two-player-core/games/23-dart-board";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { DartSeat } from "./DartSeat";
import {
  BOARD_X,
  BOARD_Y,
  boxOf,
  dragOffset,
  SCALE,
  seatPointOf,
  toPicture,
  VIEW_H,
  VIEW_W,
} from "./geometry";
import { game } from "./index";
import { feelOf, popupText, throwLabel } from "./labels";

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

/** The seat whose turn it is, read from the views. */
const thrower = (): Seat | null =>
  q("dartboard-p1")?.dataset.turn === "yours"
    ? "p1"
    : q("dartboard-p2")?.dataset.turn === "yours"
      ? "p2"
      : null;
/** Darts in the board as the first seat draws them. */
const stuck = (): number =>
  app?.host.querySelectorAll("[data-seat='p1'] [data-testid^='dart-']").length ?? 0;
const remaining = (seat: Seat, of: Seat): number =>
  Number(inSeat(seat, `remaining-${of}`)?.dataset.value);

/** Drags from (100, 100) by `by` and lifts. */
const throwDart = (seat: Seat, by: { x: number; y: number }, id = 1): void => {
  pointer(seat, "pointerdown", id, 100, 100);
  pointer(seat, "pointermove", id, 100 + by.x, 100 + by.y);
  pointer(seat, "pointerup", id, 100 + by.x, 100 + by.y);
};

/** Boots the game and stops once the countdown is over. */
const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(23, "AS", {
    slug: "dart-board",
    name: "Dart Board",
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "dart-board", mode, level, seed: 4 });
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

const dart = (patch: Partial<Throw> = {}): Throw => ({
  ring: "single",
  sector: 20,
  multiplier: 1,
  value: 20,
  seat: "p1",
  index: 0,
  round: 1,
  no: 1,
  x: 3,
  y: -10,
  dist: 10.4,
  bust: false,
  finish: false,
  sudden: false,
  ...patch,
});

describe("Dart Board view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(dartBoardCore);
    expect(game.Seat).toBe(DartSeat);
  });

  it("places board points in the picture and the picture in the seat", () => {
    expect(toPicture({ x: 0, y: 0 })).toEqual({ x: BOARD_X, y: BOARD_Y });
    expect(toPicture({ x: 10, y: -5 })).toEqual({
      x: BOARD_X + 10 * SCALE,
      y: BOARD_Y - 5 * SCALE,
    });
    const box = { width: VIEW_W, height: VIEW_H };
    expect(seatPointOf(box, { x: 10, y: 20 }, { x: 5, y: 7 })).toEqual({ x: 15, y: 27 });
    expect(seatPointOf({ width: VIEW_W + 100, height: VIEW_H }, { x: 0, y: 0 }).x).toBe(50);
    expect(boxOf(null, box)).toBe(box);
    expect(dragOffset({ x: 10, y: 10 }, { x: 40, y: 4 })).toEqual({ dx: 30, dy: -6 });
  });

  it("names the darts and picks their sound", () => {
    expect(throwLabel(dart({ ring: "treble", sector: 20, value: 60 }))).toBe("T20");
    expect(throwLabel(dart({ ring: "double", sector: 16, value: 32 }))).toBe("D16");
    expect(throwLabel(dart({ ring: "bull", sector: null, value: 50 }))).toBe("Bull");
    expect(throwLabel(dart({ ring: "outer-bull", sector: null, value: 25 }))).toBe("25");
    expect(throwLabel(dart({ ring: "miss", sector: null, value: 0 }))).toBe("Miss");
    expect(popupText(dart())).toBe("+20");
    expect(popupText(dart({ ring: "double", sector: 10, value: 20 }))).toBe("D10  +20");
    expect(popupText(dart({ bust: true }))).toBe("Bust");
    expect(popupText(dart({ finish: true }))).toBe("Finish!");
    expect(popupText(dart({ sudden: true }))).toBe("Closest?");
    expect(popupText(dart({ ring: "miss", value: 0 }))).toBe("Miss");
    expect(feelOf(dart({ finish: true }))).toBe("win");
    expect(feelOf(dart({ bust: true }))).toBe("miss");
    expect(feelOf(dart({ ring: "miss", value: 0 }))).toBe("miss");
    expect(feelOf(dart({ ring: "treble", value: 60 }))).toBe("hit");
    expect(feelOf(dart())).toBe("score");
  });
});

describe("Dart Board view: vs Friend", () => {
  it("draws the board, scores and pips in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='dartboard-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='dartboard-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(inSeat(seat, "board")).not.toBeNull();
      expect(remaining(seat, seat)).toBe(301);
      expect(remaining(seat, other(seat))).toBe(301);
      expect(inSeat(seat, "round-label")?.textContent).toBe("Round 1 of 12");
      expect(inSeat(seat, "pips")?.querySelectorAll("circle")).toHaveLength(3);
    }
    const first = thrower() ?? "p1";
    const waiting = other(first);
    expect(inSeat(first, "sight")).not.toBeNull();
    expect(inSeat(first, "rival-sight")).toBeNull();
    expect(inSeat(waiting, "sight")).toBeNull();
    expect(inSeat(waiting, "rival-sight")).not.toBeNull();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Press and drag to aim");
    expect(inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${waiting === "p1" ? "Blue" : "Red"} is aiming`,
    );
  });

  it("drags the sight, throws on lift, and shows the dart to both seats", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    const rest = other(first);
    pointer(first, "pointerdown", 1, 100, 100);
    pointer(first, "pointermove", 1, 160, 100);
    harness.frames(3);
    await settle();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Lift to throw");
    expect(Number(inSeat(first, "sight")?.dataset.x)).toBeGreaterThan(15);
    pointer(first, "pointerup", 1, 160, 100);
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(1);
    expect(inSeat(rest, "dart-0")).not.toBeNull();
    expect(inSeat(rest, "popup")).not.toBeNull();
    expect(inSeat(first, "pips")?.dataset.thrown).toBe("1");
    expect(harness.audioPlayed.some((id) => ["score", "hit", "miss", "win"].includes(id))).toBe(
      true,
    );
    expect(inSeat(first, "sight")).toBeNull();
    // the same seat keeps the board for its three darts
    harness.frames(60);
    await settle();
    expect(thrower()).toBe(first);
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Press and drag to aim");
  });

  it("takes points off the score and passes the board after three darts", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    // a small pull lands on the middle of the board, a few units from the bull
    for (let i = 0; i < 3; i += 1) {
      throwDart(first, { x: 12, y: 8 }, i + 1);
      harness.frames(70);
      await settle();
    }
    expect(stuck()).toBe(3);
    expect(remaining(first, first)).toBeLessThan(301);
    expect(remaining(other(first), first)).toBe(remaining(first, first));
    harness.frames(120);
    await settle();
    expect(thrower()).toBe(other(first));
    expect(inSeat("p1", "turn-total")).toBeNull();
    expect(stuck()).toBe(0);
  });

  it("ignores a press from the waiting seat and drops a drag that is too short", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    throwDart(other(first), { x: 90, y: 0 });
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(0);
    // a 2 point drag is not a throw, and the same finger can try again
    throwDart(first, { x: 2, y: 0 });
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(0);
    expect(thrower()).toBe(first);
    throwDart(first, { x: 60, y: -30 }, 2);
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(1);
  });

  it("follows only one finger per seat", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    pointer(first, "pointerdown", 1, 100, 100);
    pointer(first, "pointerdown", 2, 300, 300);
    pointer(first, "pointermove", 2, 380, 300);
    pointer(first, "pointermove", 1, 100, 100);
    harness.frames(2);
    await settle();
    pointer(first, "pointerup", 2, 380, 300);
    harness.frames(1);
    await settle();
    expect(stuck()).toBe(0);
    pointer(first, "pointerup", 1, 100, 100);
    harness.frames(1);
    await settle();
    // the first finger never moved: its throw is under the minimum drag and is dropped
    expect(stuck()).toBe(0);
  });

  it("lets the arm tire: the meter grows while the finger stays down", async () => {
    const harness = await play("friend");
    const first = thrower() ?? "p1";
    pointer(first, "pointerdown", 1, 100, 100);
    harness.frames(60);
    await settle();
    expect(Number(inSeat(first, "arm")?.dataset.held)).toBeGreaterThan(30);
  });
});

describe("Dart Board view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and throws by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(inSeat("p1", "status-p1")?.textContent).toBeTruthy();
    let botDarts = 0;
    for (let i = 0; i < 120 && botDarts === 0; i += 1) {
      if (thrower() === "p1" && inSeat("p1", "sight")) throwDart("p1", { x: 50, y: 20 }, i + 1);
      harness.frames(30);
      await settle();
      botDarts =
        app?.host.querySelectorAll("[data-seat='p1'] [data-seat='p2'][data-testid^='dart-']")
          .length ?? 0;
    }
    expect(botDarts).toBeGreaterThanOrEqual(1);
    expect(q("dartboard-p2")?.dataset.turn).toBeDefined();
  });
});

describe("Dart Board view: reduced motion", () => {
  it("still plays and lands the dart without the landing animation", async () => {
    const harness = await play("friend", null, true);
    expect(q("dartboard-p1")?.dataset.reduced).toBe("true");
    throwDart(thrower() ?? "p1", { x: 60, y: 10 });
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(1);
    expect(app?.host.querySelector(".db-dart--land")).toBeNull();
  });
});

describe("Dart Board view: the seat view on its own", () => {
  const played: string[] = [];
  const base = (): SeatProps<DartView, DartAction> => {
    const state = dartBoardCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return {
      seat: "p1",
      view: viewDart(state, "p1"),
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
      reducedMotion: false,
    };
  };
  const mount = (props: SeatProps<DartView, DartAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<DartSeat {...props} />, host);
    return host;
  };

  it("crosses out the darts of a busted turn and says so", () => {
    const props = base();
    const darts = [
      dart({ index: 0, value: 20 }),
      dart({ index: 1, x: -8, y: 12, ring: "treble", value: 60, bust: true }),
    ];
    const host = mount({
      ...props,
      view: {
        ...props.view,
        phase: "beat",
        thrower: "p1",
        turnDarts: darts,
        lastThrow: darts[1] ?? null,
        press: null,
        sight: null,
      },
    });
    expect(host.querySelectorAll("[data-void='true']")).toHaveLength(2);
    expect(host.querySelector("[data-testid='popup']")?.textContent).toBe("Bust");
    expect(host.querySelector("[data-testid='turn-total']")?.textContent).toBe("Turn lost");
    expect(host.querySelector("[data-testid='status-p1']")?.textContent).toBe("Bust: turn lost");
  });

  it("marks sudden death darts apart, shows the winner and sounds a new dart once", async () => {
    const props = base();
    const sudden = dart({ index: 3, seat: "p2", sudden: true, no: 1, x: 1, y: 1 });
    const host = mount({
      ...props,
      view: {
        ...props.view,
        sudden: true,
        phase: "beat",
        thrower: "p2",
        turnDarts: [sudden],
        lastThrow: sudden,
      },
    });
    expect(host.querySelectorAll(".db-sudden")).toHaveLength(1);
    expect(host.querySelector("[data-testid='round-label']")?.textContent).toBe("Sudden death");
    const won = mount({ ...props, view: { ...props.view, winner: "p1" } });
    expect(won.querySelector("[data-testid='status-p1']")?.textContent).toBe("Red wins");
    // a dart that lands after mounting gets one sound, from the seat that threw it
    const host2 = mount(props);
    const landed = dart({ index: 0, ring: "treble", value: 60 });
    await act(() => {
      render(
        <DartSeat
          {...props}
          view={{ ...props.view, phase: "beat", turnDarts: [landed], lastThrow: landed }}
        />,
        host2,
      );
    });
    expect(host2.querySelector("[data-testid='popup']")?.textContent).toBe("T20  +60");
    expect(played).toEqual(["hit"]);
  });
});
