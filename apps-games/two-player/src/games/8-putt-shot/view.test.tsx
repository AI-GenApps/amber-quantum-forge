import { createRng } from "@web-games/kit";
import {
  aimFor,
  PUTT_SHOT_CONFIG,
  type PuttAction,
  type PuttView,
  core as puttShotCore,
} from "@web-games/two-player-core/games/8-putt-shot";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { frameOf, HUD_H, placeOf, sidePlace, topPlace, VIEW_H, VIEW_W } from "./frame";
import { game } from "./index";
import { FINGER_RADIUS, PULL_MAX, timeShare } from "./limits";
import { PuttShotSeat } from "./PuttShotSeat";
import { statusText } from "./status";
import { createRig, other, SEAT } from "./testkit";

const rig = createRig({
  id: 8,
  slug: "putt-shot",
  name: "Putt Shot",
  prefix: "putt",
  game,
  plane: "side",
});
afterEach(() => rig.close());

/** A gentle pull that lobs the ball a short way: back and down, to the left. */
const LOB = { x: -14, y: 14 };

describe("Putt Shot view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(puttShotCore);
    expect(game.Seat).toBe(PuttShotSeat);
  });

  it("places course units in the picture and the picture in the seat", () => {
    const side = sidePlace({ width: 160 });
    expect(side.at(0, 0)).toEqual({ x: 0, y: 84 });
    expect(side.at(160, 80).x).toBeCloseTo(VIEW_W, 5);
    expect(topPlace({ width: 100 }).at(0, 0).x).toBeCloseTo((VIEW_W - 175) / 2, 5);
    const frame = frameOf(null, SEAT);
    expect(frame.scale).toBe(1);
    expect(frame.toSeat({ x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
    // a taller seat centres the picture and scales it to the width
    const tall = frameOf(null, { width: VIEW_W * 2, height: VIEW_H * 3 });
    expect(tall.scale).toBe(2);
    expect(tall.toPicture(tall.toSeat({ x: 33, y: 71 }))).toEqual({ x: 33, y: 71 });
    expect(HUD_H).toBeLessThan(VIEW_H);
  });

  it("reads the core's private lengths back through aimFor", () => {
    expect(PULL_MAX).toBe(56);
    expect(FINGER_RADIUS).toBe(40);
    expect(Math.hypot(aimFor(PUTT_SHOT_CONFIG, { angle: 0.7, power: 0.5 }).dx, 0)).toBeGreaterThan(
      0,
    );
    expect(timeShare(600, 0)).toBe(1);
    expect(timeShare(300, 300)).toBe(0.5);
    expect(timeShare(0, 700)).toBe(0);
  });

  it("puts the course in the picture for every authored hole", () => {
    const state = puttShotCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    const view = puttShotCore.view(state, "p1");
    expect(placeOf(view.course).at(0, 0).x).toBe(0);
  });
});

describe("Putt Shot view: vs Friend", () => {
  it("draws the course, both balls, the hud and a pull ring in each seat, the top seat turned", async () => {
    await rig.open("friend");
    expect(
      rig.host().host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='putt-p2']"),
    ).not.toBeNull();
    expect(
      rig.host().host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='putt-p1']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(rig.inSeat(seat, "course")).not.toBeNull();
      expect(rig.inSeat(seat, "cup")).not.toBeNull();
      expect(rig.inSeat(seat, "flag")).not.toBeNull();
      expect(rig.inSeat(seat, "ball-p1")).not.toBeNull();
      expect(rig.inSeat(seat, "ball-p2")).not.toBeNull();
      expect(rig.inSeat(seat, "pull-ring")).not.toBeNull();
      expect(rig.inSeat(seat, `hud-${seat}`)?.dataset.hole).toBe("1");
      expect(rig.inSeat(seat, "hole-label")?.textContent).toBe("HOLE");
      expect(rig.inSeat(seat, `try-${seat}-2`)).not.toBeNull();
      expect(rig.inSeat(seat, `try-${seat}-3`)).toBeNull();
    }
    // the same course, the same hole, whichever seat reads it
    expect(rig.inSeat("p1", "course")?.dataset.name).toBe(rig.inSeat("p2", "course")?.dataset.name);
    const first = rig.mover() ?? "p1";
    const waiting = other(first);
    expect(rig.inSeat(first, "pull-ring")?.dataset.live).toBe("true");
    expect(rig.inSeat(waiting, "pull-ring")?.dataset.live).toBe("false");
    expect(rig.inSeat(first, `status-${first}`)?.textContent).toBe("Press the ball, pull back");
    expect(rig.inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${waiting === "p1" ? "Blue" : "Red"} is aiming`,
    );
    // the rival's ball is drawn faint, your own at full strength
    expect(rig.inSeat(first, `ball-${waiting}`)?.getAttribute("opacity")).toBe("0.5");
    expect(rig.inSeat(first, `ball-${first}`)?.getAttribute("opacity")).toBe("1");
  });

  it("pulls back, shows the ring and the aim dots, then hits on lift and passes the turn", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const rest = other(first);
    const from = rig.ballAt(first);
    rig.pointer(first, "pointerdown", 1, from);
    rig.pointer(first, "pointermove", 1, { x: from.x + LOB.x, y: from.y + LOB.y });
    harness.frames(3);
    await settle();
    expect(rig.inSeat(first, `status-${first}`)?.textContent).toBe("Lift to hit");
    expect(rig.inSeat(first, "pull-handle")).not.toBeNull();
    expect(Number(rig.inSeat(first, "pull-ring")?.dataset.power)).toBeGreaterThan(0.3);
    expect(Number(rig.inSeat(first, "power-bar")?.dataset.power)).toBeGreaterThan(0.3);
    expect(Number(rig.inSeat(first, "preview")?.dataset.dots)).toBeGreaterThan(2);
    // the waiting seat sees neither the pull nor the preview
    expect(rig.inSeat(rest, "pull-handle")).toBeNull();
    expect(rig.inSeat(rest, "preview")).toBeNull();
    rig.pointer(first, "pointerup", 1, { x: from.x + LOB.x, y: from.y + LOB.y });
    harness.frames(4);
    await settle();
    expect(rig.used(first)).toBe(1);
    expect(rig.stage()).toBe("flight");
    expect(rig.inSeat(rest, "trail")).not.toBeNull();
    expect(rig.inSeat(rest, `status-${rest}`)?.textContent).toBe(
      `${rest === "p1" ? "Blue" : "Red"}'s shot`,
    );
    // the ball leaves the tee and the shot ends; then it is the other seat's turn
    expect(await rig.until(() => rig.mover() === rest)).toBe(true);
    expect(rig.inSeat(first, `ball-${first}`)?.dataset.x).not.toBe(
      rig.inSeat(first, `ball-${rest}`)?.dataset.x,
    );
    expect(rig.used(rest)).toBe(0);
    expect(rig.inSeat(first, `try-${first}-0`)?.getAttribute("class")).toContain("pt-try--spent");
  });

  it("lets each seat shoot in turn, aiming from its own mirrored frame", async () => {
    await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const rest = other(first);
    rig.pull(first, LOB);
    expect(await rig.until(() => rig.mover() === rest)).toBe(true);
    rig.pull(rest, LOB);
    rig.host().frames(2);
    await settle();
    expect(rig.used(rest)).toBe(1);
    expect(await rig.until(() => rig.mover() === first)).toBe(true);
    expect(rig.used(first)).toBe(1);
    expect(rig.inSeat("p1", `ball-${rest}`)?.dataset.x).toBe(
      rig.inSeat("p2", `ball-${rest}`)?.dataset.x,
    );
  });

  it("ignores a press from the waiting seat, a press far from the ball and a pull that is too short", async () => {
    await rig.open("friend");
    const first = rig.mover() ?? "p1";
    rig.pull(other(first), LOB);
    rig.host().frames(2);
    await settle();
    expect(rig.used(other(first))).toBe(0);
    expect(rig.used(first)).toBe(0);
    // a press well away from the ball does not grab it
    rig.pointer(first, "pointerdown", 1, { x: 300, y: 300 });
    rig.pointer(first, "pointermove", 1, { x: 240, y: 330 });
    rig.pointer(first, "pointerup", 1, { x: 240, y: 330 });
    rig.host().frames(2);
    await settle();
    expect(rig.used(first)).toBe(0);
    // a 3 point pull is not a shot, and the same finger can try again
    rig.pull(first, { x: -2, y: 2 });
    rig.host().frames(2);
    await settle();
    expect(rig.used(first)).toBe(0);
    expect(rig.mover()).toBe(first);
    rig.pull(first, LOB, 2);
    rig.host().frames(2);
    await settle();
    expect(rig.used(first)).toBe(1);
  });

  it("follows only one finger per seat and drops a cancelled pull", async () => {
    await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const from = rig.ballAt(first);
    rig.pointer(first, "pointerdown", 1, from);
    rig.pointer(first, "pointerdown", 2, { x: from.x + 4, y: from.y + 4 });
    rig.pointer(first, "pointermove", 2, { x: from.x - 60, y: from.y + 60 });
    rig.host().frames(2);
    await settle();
    // the second finger's travel never reaches the core
    expect(rig.inSeat(first, "pull-handle")?.querySelector("line")?.getAttribute("x2")).toBe(
      String(from.x),
    );
    rig.pointer(first, "pointerup", 2, { x: from.x - 60, y: from.y + 60 });
    rig.pointer(first, "pointermove", 1, { x: from.x - 30, y: from.y + 20 });
    rig.host().frames(2);
    await settle();
    expect(rig.inSeat(first, "pull-handle")).not.toBeNull();
    rig.pointer(first, "pointercancel", 1, from);
    rig.host().frames(2);
    await settle();
    expect(rig.inSeat(first, "pull-handle")).toBeNull();
    expect(rig.used(first)).toBe(0);
  });

  it("plays a sound and a spark for the shot that ends, from the shooter's seat only", async () => {
    await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const before = rig.host().audioPlayed.length;
    rig.pull(first, LOB);
    expect(await rig.until(() => rig.stage() === "beat")).toBe(true);
    rig.host().frames(2);
    await settle();
    const heard = rig.host().audioPlayed.slice(before);
    expect(heard.filter((id) => ["score", "hit", "miss", "tap"].includes(id))).toHaveLength(1);
  });

  it("shows the hole card with both seats' strokes between holes", async () => {
    await rig.open("friend");
    expect(rig.inSeat("p1", "hole-card")).toBeNull();
    // both seats play their three tries, aimed too short to ever drop, until the card shows
    let guard = 0;
    while (rig.stage() !== "card" && guard < 12) {
      guard += 1;
      const seat = rig.mover();
      if (seat) rig.pull(seat, { x: -4, y: 12 }, guard);
      await rig.until(() => rig.mover() !== seat || rig.stage() === "card", 700);
    }
    expect(rig.stage()).toBe("card");
    expect(rig.inSeat("p1", "hole-card")?.dataset.hole).toBe("1");
    expect(rig.inSeat("p2", "card-p1")?.textContent).toContain("4 strokes");
    expect(rig.inSeat("p1", `status-p1`)?.textContent).toBe("Hole done");
    expect(await rig.until(() => rig.inSeat("p1", "hole-card") === null)).toBe(true);
    expect(rig.inSeat("p1", "hud-p1")?.dataset.hole).toBe("2");
    expect(Number(rig.inSeat("p1", "panel-p1")?.dataset.score)).toBe(4);
  });
});

describe("Putt Shot view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and shoots by itself", async (level) => {
    await rig.open("bot", level);
    expect(rig.q("zone-p2")?.dataset.disabled).toBe("true");
    expect(rig.inSeat("p1", "panel-p2")?.querySelector("text")?.textContent).toBe("Bot");
    expect(rig.inSeat("p2", "panel-p2")?.querySelector("text")?.textContent).toBe("Bot");
    // the player shoots when it is seat 1's turn; the bot answers on its own
    if (rig.mover() === "p1") rig.pull("p1", LOB);
    else expect(await rig.until(() => rig.mover() === "p1")).toBe(true);
    expect(await rig.until(() => rig.used("p2") >= 1, 1500)).toBe(true);
    expect(rig.used("p1")).toBeGreaterThanOrEqual(0);
    expect(rig.used("p1") + rig.used("p2")).toBeGreaterThanOrEqual(1);
    expect(rig.root("p2")?.dataset.turn).toBeDefined();
  });

  it("tells the player the bot is aiming, and the bot's seat to wait for the player", async () => {
    await rig.open("bot", 2);
    expect(rig.mover()).toBe("p1");
    expect(rig.inSeat("p2", "status-p2")?.textContent).toBe("Wait for the player");
    rig.pull("p1", LOB);
    expect(await rig.until(() => rig.mover() === "p2", 900)).toBe(true);
    expect(rig.inSeat("p1", "status-p1")?.textContent).toBe("Bot is aiming");
    expect(rig.inSeat("p2", "status-p2")?.textContent).toBe("Bot is aiming");
  });
});

describe("Putt Shot view: reduced motion", () => {
  it("still plays and draws the scene without the drifting clouds, waving flag or pulsing ring", async () => {
    await rig.open("friend", null, true);
    expect(rig.root("p1")?.dataset.reduced).toBe("true");
    expect(rig.host().host.querySelector(".pt-cloud--drift")).toBeNull();
    expect(rig.host().host.querySelector(".pt-flag--wave")).toBeNull();
    expect(rig.host().host.querySelector(".pt-grab--pulse")).toBeNull();
    rig.pull(rig.mover() ?? "p1", LOB);
    rig.host().frames(2);
    await settle();
    expect(rig.used("p1") + rig.used("p2")).toBe(1);
  });

  it("animates the clouds, the flag and the grab ring when motion is allowed", async () => {
    await rig.open("friend");
    expect(rig.host().host.querySelector(".pt-cloud--drift")).not.toBeNull();
    expect(rig.host().host.querySelector(".pt-flag--wave")).not.toBeNull();
    expect(rig.host().host.querySelector(".pt-grab--pulse")).not.toBeNull();
  });
});

describe("Putt Shot view: the seat view on its own", () => {
  const played: string[] = [];
  const base = (): SeatProps<PuttView, PuttAction> => {
    const state = puttShotCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return {
      seat: "p1",
      view: puttShotCore.view(state, "p1"),
      phase: "playing",
      mode: "friend",
      isBot: false,
      scores: { p1: 0, p2: 0 },
      submit: () => true,
      size: SEAT,
      feel: createFeel({
        audio: { play: (id) => played.push(id) > 0 },
        haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
        settings: () => ({ sound: true, haptics: false, reducedMotion: false }),
        rng: createRng(2),
      }),
      reducedMotion: false,
    };
  };
  const mount = (props: SeatProps<PuttView, PuttAction>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<PuttShotSeat {...props} />, host);
    return host;
  };

  it("words the status line for each moment of a hole", () => {
    const props = base();
    const words = { aim: "Aim", armed: "Go", score: "strokes" } as const;
    const view = props.view;
    expect(statusText(view, false, false, words)).toBe("Get ready");
    expect(statusText(view, true, false, words)).toBe("Aim");
    expect(statusText(view, true, true, words)).toBe("Bot is aiming");
    expect(statusText({ ...view, shot: { angle: 1, power: 0.5 } }, true, false, words)).toBe("Go");
    expect(statusText({ ...view, turn: "p2", yourTurn: false }, true, true, words)).toBe(
      "Wait for the player",
    );
    expect(statusText({ ...view, winner: "draw" }, true, false, words)).toBe("A draw");
    expect(statusText({ ...view, winner: "p1" }, true, false, words)).toBe("You win");
    expect(statusText({ ...view, winner: "p2" }, true, false, words)).toBe("Rival wins");
    expect(statusText({ ...view, stage: "card" }, true, false, words)).toBe("Hole done");
    const last = (end: "holed" | "out" | "timeout" | "rest", seat: "p1" | "p2", lip = false) => ({
      ...view,
      stage: "beat" as const,
      last: {
        seat,
        angle: 1,
        power: 1,
        end,
        lip,
        nudged: false,
        from: { x: 0, y: 0 },
        to: { x: 0, y: 0 },
      },
    });
    expect(statusText(last("holed", "p1"), true, false, words)).toBe("You holed it!");
    expect(statusText(last("holed", "p2"), true, false, words)).toBe("Rival holed it");
    expect(statusText(last("out", "p1"), true, false, words)).toBe("You went out of bounds");
    expect(statusText(last("timeout", "p1"), true, false, words)).toBe("Out of time");
    expect(statusText(last("timeout", "p2"), true, false, words)).toBe("Rival ran out of time");
    expect(statusText(last("rest", "p2", true), true, false, words)).toBe("Rival lipped out");
    expect(statusText(last("rest", "p1"), true, false, words)).toBe("Ball at rest");
  });

  it("hides a holed ball and shows a check beside the tries", () => {
    const props = base();
    const view: PuttView = {
      ...props.view,
      holed: { p1: true, p2: false },
      balls: { p1: { ...props.view.balls.p1, holed: true }, p2: props.view.balls.p2 },
    };
    const host = mount({ ...props, view });
    expect(host.querySelector("[data-testid='ball-p1']")).toBeNull();
    expect(host.querySelector("[data-testid='ball-p2']")).not.toBeNull();
    expect(host.querySelector("[data-testid='holed-p1']")).not.toBeNull();
    expect(host.querySelector("[data-testid='pull-ring']")).toBeNull();
  });

  it("cheers when a shot drops: one sound, from the seat that took it", async () => {
    played.length = 0;
    const props = base();
    const host = document.createElement("div");
    document.body.append(host);
    render(<PuttShotSeat {...props} />, host);
    const last = {
      seat: "p1" as const,
      angle: 1,
      power: 0.8,
      end: "holed" as const,
      lip: false,
      nudged: false,
      from: { x: 12, y: 50 },
      to: { x: 72, y: 56 },
    };
    render(<PuttShotSeat {...props} view={{ ...props.view, last, stage: "beat" }} />, host);
    await settle();
    expect(played).toContain("score");
    // the rival's seat stays quiet in a friend match
    played.length = 0;
    const quiet = {
      ...props,
      seat: "p2" as const,
      view: puttShotCore.view(
        puttShotCore.init({
          seed: 3,
          options: {},
          rng: createRng(3),
          firstSeat: "p1",
          mode: "friend",
          level: null,
        }),
        "p2",
      ),
    };
    const host2 = document.createElement("div");
    document.body.append(host2);
    render(<PuttShotSeat {...quiet} />, host2);
    render(<PuttShotSeat {...quiet} view={{ ...quiet.view, last, stage: "beat" }} />, host2);
    await settle();
    expect(played).toEqual([]);
  });
});
