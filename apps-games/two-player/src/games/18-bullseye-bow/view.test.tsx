import { createRng } from "@web-games/kit";
import {
  type BullseyeAction,
  type BullseyeView,
  core as bullseyeBowCore,
  viewBullseye,
} from "@web-games/two-player-core/games/18-bullseye-bow";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { BullseyeSeat } from "./BullseyeSeat";
import {
  boxOf,
  dragOffset,
  FACE_X,
  FACE_Y,
  SCALE,
  seatPointOf,
  toPicture,
  VIEW_H,
  VIEW_W,
} from "./geometry";
import { game } from "./index";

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
const shooter = (): Seat | null =>
  q("bullseye-p1")?.dataset.turn === "yours"
    ? "p1"
    : q("bullseye-p2")?.dataset.turn === "yours"
      ? "p2"
      : null;
const stuck = (): number =>
  app?.host.querySelectorAll("[data-seat='p1'] [data-testid^='stuck-']").length ?? 0;
const left = (seat: Seat): number => Number(inSeat(seat, `rack-${seat}`)?.dataset.left);

/** Drags from (100, 100) by `by` and lifts. */
const shoot = (seat: Seat, by: { x: number; y: number }, id = 1): void => {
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
  const entry = makeEntry(18, "AS", {
    slug: "bullseye-bow",
    name: "Bullseye Bow",
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "bullseye-bow", mode, level, seed: 4 });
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

describe("Bullseye Bow view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(bullseyeBowCore);
    expect(game.Seat).toBe(BullseyeSeat);
  });

  it("places board points in the picture and the picture in the seat", () => {
    expect(toPicture({ x: 0, y: 0 })).toEqual({ x: FACE_X, y: FACE_Y });
    expect(toPicture({ x: 10, y: -5 })).toEqual({ x: FACE_X + 10 * SCALE, y: FACE_Y - 5 * SCALE });
    const box = { width: VIEW_W, height: VIEW_H };
    expect(seatPointOf(box, { x: 10, y: 20 }, { x: 5, y: 7 })).toEqual({ x: 15, y: 27 });
    // a wider seat centres the picture
    expect(seatPointOf({ width: VIEW_W + 100, height: VIEW_H }, { x: 0, y: 0 }).x).toBe(50);
    expect(boxOf(null, box)).toBe(box);
    expect(dragOffset({ x: 10, y: 10 }, { x: 40, y: 4 })).toEqual({ dx: 30, dy: -6 });
  });
});

describe("Bullseye Bow view: vs Friend", () => {
  it("draws the board, the wind and a rack in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='bullseye-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='bullseye-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(inSeat(seat, "board")).not.toBeNull();
      expect(inSeat(seat, "windsock")).not.toBeNull();
      expect(left(seat)).toBe(6);
      expect(inSeat(seat, "end-label")?.textContent).toBe("End 1 of 3");
    }
    const first = shooter();
    expect(first).not.toBeNull();
    const waiting = other(first ?? "p1");
    expect(inSeat(first ?? "p1", "sight")).not.toBeNull();
    expect(inSeat(first ?? "p1", "rival-sight")).toBeNull();
    expect(inSeat(waiting, "sight")).toBeNull();
    expect(inSeat(waiting, "rival-sight")).not.toBeNull();
    expect(inSeat(first ?? "p1", `status-${first}`)?.textContent).toBe("Press and drag to aim");
    expect(inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${waiting === "p1" ? "Blue" : "Red"} is aiming`,
    );
    // both seats read the same wind
    expect(inSeat("p1", "windsock")?.dataset.wind).toBe(inSeat("p2", "windsock")?.dataset.wind);
  });

  it("drags the sight, fires on lift, and shows the arrow to both seats", async () => {
    const harness = await play("friend");
    const first = shooter() ?? "p1";
    const rest = other(first);
    pointer(first, "pointerdown", 1, 100, 100);
    pointer(first, "pointermove", 1, 160, 100);
    harness.frames(3);
    await settle();
    expect(inSeat(first, `status-${first}`)?.textContent).toBe("Lift to shoot");
    expect(Number(inSeat(first, "sight")?.dataset.x)).toBeGreaterThan(15);
    pointer(first, "pointerup", 1, 160, 100);
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(1);
    expect(inSeat(rest, "stuck-0")).not.toBeNull();
    expect(left(first)).toBe(5);
    expect(inSeat(rest, "popup")).not.toBeNull();
    expect(harness.audioPlayed.some((id) => ["score", "hit", "miss"].includes(id))).toBe(true);
    expect(inSeat(first, "sight")).toBeNull();
    // after the result beat the turn passes to the other seat
    harness.frames(60);
    await settle();
    expect(shooter()).toBe(rest);
  });

  it("ignores a press from the waiting seat and drops a drag that is too short", async () => {
    const harness = await play("friend");
    const first = shooter() ?? "p1";
    shoot(other(first), { x: 90, y: 0 });
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(0);
    // a 2 point drag is not a shot, and the same finger can try again
    shoot(first, { x: 2, y: 0 });
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(0);
    expect(shooter()).toBe(first);
    shoot(first, { x: 60, y: -30 }, 2);
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(1);
  });

  it("follows only one finger per seat", async () => {
    const harness = await play("friend");
    const first = shooter() ?? "p1";
    pointer(first, "pointerdown", 1, 100, 100);
    pointer(first, "pointerdown", 2, 300, 300);
    pointer(first, "pointermove", 2, 380, 300);
    pointer(first, "pointermove", 1, 100, 100);
    harness.frames(2);
    await settle();
    // the second finger's travel never reaches the core
    pointer(first, "pointerup", 2, 380, 300);
    harness.frames(1);
    await settle();
    expect(stuck()).toBe(0);
    pointer(first, "pointerup", 1, 100, 100);
    harness.frames(1);
    await settle();
    expect(stuck()).toBe(0);
  });

  it("lets the arm tire: the timer grows while the finger stays down", async () => {
    const harness = await play("friend");
    const first = shooter() ?? "p1";
    pointer(first, "pointerdown", 1, 100, 100);
    harness.frames(60);
    await settle();
    expect(Number(inSeat(first, "arm")?.dataset.held)).toBeGreaterThan(30);
  });
});

describe("Bullseye Bow view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and shoots by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(inSeat("p1", "hud-other-p1")?.textContent).toContain("Bot");
    let shots = 0;
    for (let i = 0; i < 40 && shots < 2; i += 1) {
      if (shooter() === "p1" && stuck() === shots) {
        shoot("p1", { x: 50, y: 20 }, i + 1);
      }
      harness.frames(30);
      await settle();
      shots = stuck();
    }
    expect(shots).toBeGreaterThanOrEqual(2);
    expect(
      app?.host.querySelector("[data-seat='p1'] [data-seat='p2'][data-testid^='stuck-']"),
    ).not.toBeNull();
    expect(q("bullseye-p2")?.dataset.turn).toBeDefined();
  });
});

describe("Bullseye Bow view: reduced motion", () => {
  it("still plays and lands the arrow without the landing animation", async () => {
    const harness = await play("friend", null, true);
    expect(q("bullseye-p1")?.dataset.reduced).toBe("true");
    shoot(shooter() ?? "p1", { x: 60, y: 10 });
    harness.frames(2);
    await settle();
    expect(stuck()).toBe(1);
    expect(app?.host.querySelector(".bb-stuck--land")).toBeNull();
  });
});

describe("Bullseye Bow view: the seat view on its own", () => {
  const played: string[] = [];
  const base = (wind: number): SeatProps<BullseyeView, BullseyeAction> => {
    const state = bullseyeBowCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return {
      seat: "p1",
      view: { ...viewBullseye(state, "p1"), wind },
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
  const mount = (props: SeatProps<BullseyeView, BullseyeAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<BullseyeSeat {...props} />, host);
    return host;
  };

  it("streams the windsock toward the wind in the seat's own frame and prints its strength", () => {
    const right = mount(base(4.2)).querySelector<SVGElement>("[data-testid='windsock']");
    expect(right?.getAttribute("data-direction")).toBe("1");
    expect(right?.querySelector("[data-testid='wind-number']")?.textContent).toBe("4.2");
    const left = mount(base(-6)).querySelector<SVGElement>("[data-testid='windsock']");
    expect(left?.getAttribute("data-direction")).toBe("-1");
    expect(left?.textContent).toContain("‹");
    const calm = mount(base(0)).querySelector<SVGElement>("[data-testid='windsock']");
    expect(calm?.getAttribute("data-direction")).toBe("0");
  });

  it("marks the arrow that just landed with its points, and sudden death arrows apart", async () => {
    const props = base(1);
    const arrows = [
      { seat: "p1" as const, shot: 0, x: 1, y: 1, dist: 1.4, points: 10, sudden: false },
      { seat: "p2" as const, shot: 1, x: -20, y: 5, dist: 20.6, points: 4, sudden: true },
    ];
    const host = mount({ ...props, view: { ...props.view, phase: "beat", arrows } });
    expect(host.querySelectorAll("[data-testid^='stuck-']")).toHaveLength(2);
    expect(host.querySelector("[data-testid='popup']")?.textContent).toBe("Closer?");
    expect(host.querySelectorAll(".bb-sudden")).toHaveLength(1);
    // a new arrow after mounting gets one sound, from the seat that shot it
    const host2 = mount(props);
    const first = arrows[0];
    if (!first) throw new Error("missing arrow");
    render(
      <BullseyeSeat {...props} view={{ ...props.view, phase: "beat", arrows: [first] }} />,
      host2,
    );
    await settle();
    expect(host2.querySelector("[data-testid='popup']")?.textContent).toBe("+10");
    expect(played).toContain("score");
  });
});
