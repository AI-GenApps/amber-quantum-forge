import { createRng } from "@web-games/kit";
import { teeSpot } from "@web-games/two-player-core/games/8-putt-shot";
import {
  MINI_GOLF_COURSES,
  core as miniGolfCore,
  type PuttState,
  type PuttView,
} from "@web-games/two-player-core/games/75-mini-golf";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { frameOf, topPlace } from "../8-putt-shot/frame";
import { createRig, other, SEAT } from "../8-putt-shot/testkit";
import { game } from "./index";
import { MiniGolfSeat } from "./MiniGolfSeat";

const rig = createRig({
  id: 75,
  slug: "mini-golf",
  name: "Mini Golf",
  prefix: "mini",
  game,
  plane: "top",
});
afterEach(() => rig.close());

/** Pulling straight down from the tee sends the ball straight up the lawn at the hole. */
const STRAIGHT = { x: 0, y: 38 };
/** A soft tap: the ball rolls a short way and stops. */
const TAP = { x: 0, y: 12 };

describe("Mini Golf view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(miniGolfCore);
    expect(game.Seat).toBe(MiniGolfSeat);
  });

  it("centres the 100 by 160 hole in the picture, tee end nearest the seat", () => {
    const place = topPlace({ width: 100 });
    expect(place.scale).toBe(1.75);
    expect(place.at(50, 0).x).toBeCloseTo(195, 5);
    const frame = frameOf(null, SEAT);
    const tee = frame.toSeat(place.at(50, 144));
    const hole = frame.toSeat(place.at(50, 26));
    expect(tee.y).toBeGreaterThan(hole.y);
  });
});

describe("Mini Golf view: vs Friend", () => {
  it("draws the felt, rails, tee, hole and flag in each seat, the top seat turned", async () => {
    await rig.open("friend");
    expect(
      rig.host().host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='mini-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(rig.inSeat(seat, "course")).not.toBeNull();
      expect(rig.inSeat(seat, "wall-3")).not.toBeNull();
      expect(rig.inSeat(seat, "hole")).not.toBeNull();
      expect(rig.inSeat(seat, "tee")).not.toBeNull();
      expect(rig.inSeat(seat, "flag")).not.toBeNull();
      expect(rig.inSeat(seat, "gate")).toBeNull();
      expect(rig.inSeat(seat, `try-${seat}-5`)).not.toBeNull();
      expect(rig.inSeat(seat, `try-${seat}-6`)).toBeNull();
      expect(rig.inSeat(seat, `hud-${seat}`)?.dataset.hole).toBe("1");
    }
    expect(rig.inSeat("p1", "hole")?.dataset.x).toBe(rig.inSeat("p2", "hole")?.dataset.x);
    const first = rig.mover() ?? "p1";
    const waiting = other(first);
    expect(rig.inSeat(first, "pull-ring")?.dataset.live).toBe("true");
    expect(rig.inSeat(waiting, "pull-ring")?.dataset.live).toBe("false");
    expect(rig.inSeat(first, `status-${first}`)?.textContent).toBe("Press the ball, pull back");
    expect(rig.inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${waiting === "p1" ? "Blue" : "Red"} is aiming`,
    );
  });

  it("shows the aim dots and the power bar while pulling, and a tap leaves the ball nearby", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const rest = other(first);
    const from = rig.ballAt(first);
    rig.pointer(first, "pointerdown", 1, from);
    rig.pointer(first, "pointermove", 1, { x: from.x, y: from.y + 30 });
    harness.frames(3);
    await settle();
    expect(rig.inSeat(first, `status-${first}`)?.textContent).toBe("Lift to putt");
    expect(Number(rig.inSeat(first, "preview")?.dataset.dots)).toBeGreaterThan(1);
    expect(Number(rig.inSeat(first, "power-bar")?.dataset.power)).toBeGreaterThan(0.4);
    expect(rig.inSeat(rest, "preview")).toBeNull();
    rig.pointer(first, "pointerup", 1, { x: from.x, y: from.y + 30 });
    harness.frames(3);
    await settle();
    expect(rig.used(first)).toBe(1);
    expect(rig.inSeat(rest, "trail")).not.toBeNull();
    expect(await rig.until(() => rig.mover() === rest)).toBe(true);
  });

  it("drops a straight putt on the first hole: ball gone, check in the hud, a cheer", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const before = harness.audioPlayed.length;
    rig.pull(first, STRAIGHT);
    expect(await rig.until(() => rig.stage() === "beat", 900)).toBe(true);
    harness.frames(2);
    await settle();
    expect(rig.inSeat(first, `holed-${first}`)).not.toBeNull();
    expect(rig.inSeat(other(first), `ball-${first}`)).toBeNull();
    expect(rig.inSeat(first, `status-${first}`)?.textContent).toBe(
      `${first === "p1" ? "Red" : "Blue"} holed it`,
    );
    expect(rig.inSeat(other(first), `status-${other(first)}`)?.textContent).toBe(
      `${first === "p1" ? "Red" : "Blue"} holed it`,
    );
    expect(harness.audioPlayed.slice(before)).toContain("score");
  });

  it("shows the card with both seats' strokes and the point once the hole is done", async () => {
    await rig.open("friend");
    // seat 1 and seat 2 each take a tap and a straight putt; the first to sink wins the hole
    let guard = 0;
    while (rig.stage() !== "card" && guard < 20) {
      guard += 1;
      const seat = rig.mover();
      if (seat) rig.pull(seat, STRAIGHT, guard);
      await rig.until(() => rig.mover() !== null || rig.stage() === "card", 900);
    }
    expect(rig.stage()).toBe("card");
    expect(rig.inSeat("p1", "hole-card")).not.toBeNull();
    expect(rig.inSeat("p2", "card-p1")?.textContent).toContain("stroke");
    expect(rig.inSeat("p1", "status-p1")?.textContent).toBe("Hole done");
  });

  it("ignores the waiting seat, a press far from the ball, a tiny pull and a second finger", async () => {
    await rig.open("friend");
    const first = rig.mover() ?? "p1";
    rig.pull(other(first), STRAIGHT);
    rig.pointer(first, "pointerdown", 1, { x: 330, y: 120 });
    rig.pointer(first, "pointerup", 1, { x: 330, y: 160 });
    rig.pull(first, { x: 1, y: 2 });
    rig.host().frames(3);
    await settle();
    expect(rig.used("p1") + rig.used("p2")).toBe(0);
    const from = rig.ballAt(first);
    rig.pointer(first, "pointerdown", 1, from);
    rig.pointer(first, "pointerdown", 2, { x: from.x + 6, y: from.y });
    rig.pointer(first, "pointermove", 2, { x: from.x + 6, y: from.y + 50 });
    rig.host().frames(2);
    await settle();
    expect(rig.inSeat(first, "pull-handle")?.querySelector("line")?.getAttribute("x2")).toBe(
      String(from.x),
    );
    rig.pointer(first, "pointercancel", 1, from);
    rig.host().frames(2);
    await settle();
    expect(rig.used(first)).toBe(0);
  });

  it("lets the other seat putt in its own mirrored frame, with the ball ghosted for the rival", async () => {
    await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const rest = other(first);
    rig.pull(first, TAP);
    expect(await rig.until(() => rig.mover() === rest)).toBe(true);
    rig.pull(rest, TAP);
    rig.host().frames(2);
    await settle();
    expect(rig.used(rest)).toBe(1);
    expect(rig.inSeat(first, `ball-${rest}`)?.getAttribute("opacity")).toBe("0.5");
    expect(rig.inSeat(first, `ball-${first}`)?.getAttribute("opacity")).toBe("1");
    expect(await rig.until(() => rig.mover() === first)).toBe(true);
  });
});

describe("Mini Golf view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and putts by itself", async (level) => {
    await rig.open("bot", level);
    expect(rig.q("zone-p2")?.dataset.disabled).toBe("true");
    expect(rig.inSeat("p1", "panel-p2")?.querySelector("text")?.textContent).toBe("Bot");
    if (rig.mover() === "p1") rig.pull("p1", TAP);
    else expect(await rig.until(() => rig.mover() === "p1")).toBe(true);
    expect(await rig.until(() => rig.used("p2") >= 1, 1500)).toBe(true);
    expect(rig.inSeat("p1", "status-p1")?.textContent).toBeDefined();
  });
});

describe("Mini Golf view: reduced motion", () => {
  it("still plays without the waving flag and the pulsing grab ring", async () => {
    await rig.open("friend", null, true);
    expect(rig.root("p1")?.dataset.reduced).toBe("true");
    expect(rig.host().host.querySelector(".pt-flag--wave")).toBeNull();
    expect(rig.host().host.querySelector(".pt-grab--pulse")).toBeNull();
    rig.pull(rig.mover() ?? "p1", TAP);
    rig.host().frames(2);
    await settle();
    expect(rig.used("p1") + rig.used("p2")).toBe(1);
  });
});

describe("Mini Golf view: the seat view on its own", () => {
  const props = (hole: number, patch: (s: PuttState) => PuttState = (s) => s) => {
    const first = miniGolfCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    const course = first.courses[hole];
    if (!course) throw new Error("no such hole");
    const tee = teeSpot(course);
    const state = patch({ ...first, hole, lies: { p1: tee, p2: tee }, tick: 36 });
    const view: PuttView = miniGolfCore.view(state, "p1");
    const seatProps: SeatProps<PuttView, never> = {
      seat: "p1",
      view,
      phase: "playing",
      mode: "friend",
      isBot: false,
      scores: { p1: 0, p2: 0 },
      submit: () => true,
      size: SEAT,
      feel: createFeel({
        audio: { play: () => true },
        haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
        settings: () => ({ sound: true, haptics: false, reducedMotion: false }),
        rng: createRng(2),
      }),
      reducedMotion: false,
    };
    return seatProps;
  };
  const mount = (p: SeatProps<PuttView, never>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<MiniGolfSeat {...(p as SeatProps<PuttView, never>)} />, host);
    return host;
  };

  it("draws a bumper hole with its sand and each bumper in coral or blue", () => {
    const hole = MINI_GOLF_COURSES.findIndex((c) => c.bumpers.length >= 3 && c.sand.length > 0);
    expect(hole).toBeGreaterThan(0);
    const course = MINI_GOLF_COURSES[hole];
    const host = mount(props(hole));
    expect(host.querySelectorAll("[data-testid^='bumper-']")).toHaveLength(
      course?.bumpers.length ?? 0,
    );
    expect(host.querySelectorAll("[data-testid^='sand-']")).toHaveLength(course?.sand.length ?? 0);
    expect(host.querySelector(".mg-bumper--coral")).not.toBeNull();
    expect(host.querySelector(".mg-bumper--blue")).not.toBeNull();
  });

  it("draws the sliding gate where the core says it is now", () => {
    const hole = MINI_GOLF_COURSES.findIndex((c) => c.gate !== null);
    expect(hole).toBeGreaterThan(0);
    const early = mount(props(hole, (s) => ({ ...s, tick: 0 })));
    const late = mount(props(hole, (s) => ({ ...s, tick: 72 })));
    const a = Number(early.querySelector("[data-testid='gate']")?.getAttribute("data-x"));
    const b = Number(late.querySelector("[data-testid='gate']")?.getAttribute("data-x"));
    expect(a).not.toBe(b);
    const x = (host: HTMLElement) => Number(host.querySelector(".mg-gate")?.getAttribute("x"));
    expect(x(early)).not.toBe(x(late));
  });
});
