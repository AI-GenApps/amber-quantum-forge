import { createRng } from "@web-games/kit";
import {
  type PuttAction,
  type PuttView,
  core as powerKickGolfCore,
} from "@web-games/two-player-core/games/100-power-kick-golf";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { HUD_H } from "../8-putt-shot/frame";
import { createRig, other, SEAT } from "../8-putt-shot/testkit";
import { game } from "./index";
import { ARROW_SEGMENTS, KickGizmo } from "./KickGizmo";
import { PowerKickSeat } from "./PowerKickSeat";

const rig = createRig({
  id: 100,
  slug: "power-kick-golf",
  name: "Power Kick Golf",
  prefix: "kick",
  game,
  plane: "side",
});
afterEach(() => rig.close());

/** The finger above and to the right of the ball: a 45 degree kick toward the cup. */
const UP_RIGHT = { x: 30, y: -30 };

/** Presses at the ball plus `by`, holds for `frames` display frames, and returns the pointer id. */
const press = async (seat: "p1" | "p2", by: { x: number; y: number }, id = 1) => {
  const from = rig.ballAt(seat);
  rig.pointer(seat, "pointerdown", id, { x: from.x + by.x, y: from.y + by.y });
  return { from, id, to: { x: from.x + by.x, y: from.y + by.y } };
};

describe("Power Kick Golf view: contract", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(powerKickGolfCore);
    expect(game.Seat).toBe(PowerKickSeat);
    expect(ARROW_SEGMENTS).toBeGreaterThan(4);
  });
});

describe("Power Kick Golf view: vs Friend", () => {
  it("draws the pitch, the cup on its mound, a kicker and a guide ring in each seat, top seat turned", async () => {
    await rig.open("friend");
    expect(
      rig.host().host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='kick-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(rig.inSeat(seat, "course")).not.toBeNull();
      expect(rig.inSeat(seat, "mound")).not.toBeNull();
      expect(rig.inSeat(seat, "kicker")?.dataset.pose).toBe("rest");
      expect(rig.inSeat(seat, "guide-ring")).not.toBeNull();
      expect(rig.inSeat(seat, `hud-${seat}`)?.dataset.hole).toBe("1");
      expect(rig.inSeat(seat, `try-${seat}-2`)).not.toBeNull();
    }
    const first = rig.mover() ?? "p1";
    const waiting = other(first);
    expect(rig.inSeat(first, "kick-gizmo")?.dataset.live).toBe("true");
    expect(rig.inSeat(waiting, "kick-gizmo")?.dataset.live).toBe("false");
    // the live seat shows the whole arrow, the waiting one only its guide ring
    expect(rig.inSeat(first, "seg-0")).not.toBeNull();
    expect(rig.inSeat(waiting, "seg-0")).toBeNull();
    expect(rig.inSeat(first, `status-${first}`)?.textContent).toBe(
      "Press and hold, point at the cup",
    );
    expect(rig.inSeat(waiting, `status-${waiting}`)?.textContent).toBe(
      `${waiting === "p1" ? "Blue" : "Red"} is aiming`,
    );
    // the ball wears a ring of colour patches
    expect(rig.inSeat(first, `ball-${first}`)?.querySelectorAll("circle").length).toBeGreaterThan(
      5,
    );
  });

  it("charges while the finger stays down, lights the arrow, and kicks on lift", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const rest = other(first);
    const { id, to } = await press(first, UP_RIGHT);
    harness.frames(3);
    await settle();
    expect(rig.inSeat(first, "kicker")?.dataset.pose).toBe("windup");
    expect(rig.inSeat(first, "finger")).not.toBeNull();
    const early = Number(rig.inSeat(first, "kick-gizmo")?.dataset.charge);
    harness.frames(30);
    await settle();
    const later = Number(rig.inSeat(first, "kick-gizmo")?.dataset.charge);
    expect(later).toBeGreaterThan(early);
    expect(rig.inSeat(first, `status-${first}`)?.textContent).toBe("Lift to kick");
    expect(Number(rig.inSeat(first, "power-bar")?.dataset.power)).toBeCloseTo(later, 1);
    const lit = rig.inSeat(first, "kick-gizmo")?.querySelectorAll("[data-lit='true']").length ?? 0;
    expect(lit).toBeGreaterThan(0);
    expect(lit).toBeLessThan(ARROW_SEGMENTS);
    // the angle follows the finger: up and to the right is a 45 degree arrow
    expect(Number(rig.inSeat(first, "kick-gizmo")?.dataset.angle)).toBeCloseTo(Math.PI / 4, 1);
    // the waiting seat sees neither the arrow nor the finger
    expect(rig.inSeat(rest, "finger")).toBeNull();
    rig.pointer(first, "pointerup", id, to);
    harness.frames(4);
    await settle();
    expect(rig.used(first)).toBe(1);
    expect(rig.stage()).toBe("flight");
    expect(rig.inSeat(first, "kicker")?.dataset.pose).toBe("kicked");
    expect(rig.inSeat(rest, "trail")).not.toBeNull();
    expect(await rig.until(() => rig.mover() === rest)).toBe(true);
  });

  it("moves the arrow with the finger around the ball", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const { id, from } = await press(first, UP_RIGHT);
    rig.pointer(first, "pointermove", id, { x: from.x + 40, y: from.y - 12 });
    harness.frames(2);
    await settle();
    const low = Number(rig.inSeat(first, "kick-gizmo")?.dataset.angle);
    rig.pointer(first, "pointermove", id, { x: from.x + 12, y: from.y - 40 });
    harness.frames(2);
    await settle();
    const high = Number(rig.inSeat(first, "kick-gizmo")?.dataset.angle);
    expect(high).toBeGreaterThan(low);
    // a finger below the ball clamps to the flattest kick (15 degrees)
    rig.pointer(first, "pointermove", id, { x: from.x + 40, y: from.y + 30 });
    harness.frames(2);
    await settle();
    expect(Number(rig.inSeat(first, "kick-gizmo")?.dataset.angle)).toBeCloseTo(
      (15 * Math.PI) / 180,
      2,
    );
  });

  it("takes a press anywhere below the hud, not only on the ball, and refuses one in the hud", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    rig.pointer(first, "pointerdown", 1, { x: 200, y: HUD_H - 10 });
    harness.frames(2);
    await settle();
    expect(rig.inSeat(first, "finger")).toBeNull();
    expect(rig.inSeat(first, "kicker")?.dataset.pose).toBe("rest");
    rig.pointer(first, "pointerup", 1, { x: 200, y: HUD_H - 10 });
    rig.pointer(first, "pointerdown", 2, { x: 250, y: 300 });
    harness.frames(2);
    await settle();
    expect(rig.inSeat(first, "kicker")?.dataset.pose).toBe("windup");
    rig.pointer(first, "pointercancel", 2, { x: 250, y: 300 });
    harness.frames(2);
    await settle();
    expect(rig.inSeat(first, "kicker")?.dataset.pose).toBe("rest");
    expect(rig.used(first)).toBe(0);
  });

  it("drops a press shorter than 0.15 s, keeps the turn, and lets the seat try again", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const { id, to } = await press(first, UP_RIGHT);
    harness.frames(2);
    rig.pointer(first, "pointerup", id, to);
    harness.frames(2);
    await settle();
    expect(rig.used(first)).toBe(0);
    expect(rig.mover()).toBe(first);
    const again = await press(first, UP_RIGHT, 2);
    harness.frames(20);
    rig.pointer(first, "pointerup", again.id, again.to);
    harness.frames(3);
    await settle();
    expect(rig.used(first)).toBe(1);
  });

  it("ignores the waiting seat and a second finger in the seat that is aiming", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const waiting = other(first);
    await press(waiting, UP_RIGHT);
    harness.frames(10);
    await settle();
    expect(rig.inSeat(waiting, "kicker")?.dataset.pose).toBe("rest");
    const { from, id } = await press(first, UP_RIGHT);
    rig.pointer(first, "pointerdown", 2, { x: from.x + 80, y: from.y - 80 });
    rig.pointer(first, "pointermove", 2, { x: from.x + 10, y: from.y - 60 });
    harness.frames(2);
    await settle();
    expect(Number(rig.inSeat(first, "kick-gizmo")?.dataset.angle)).toBeCloseTo(Math.PI / 4, 1);
    rig.pointer(first, "pointercancel", id, from);
  });

  it("lets the other seat kick in its own mirrored frame and plays one sound per kick", async () => {
    const harness = await rig.open("friend");
    const first = rig.mover() ?? "p1";
    const rest = other(first);
    const heardBefore = harness.audioPlayed.length;
    const a = await press(first, UP_RIGHT);
    harness.frames(14);
    rig.pointer(first, "pointerup", a.id, a.to);
    expect(await rig.until(() => rig.mover() === rest)).toBe(true);
    harness.frames(2);
    await settle();
    const kicks = harness.audioPlayed
      .slice(heardBefore)
      .filter((id) => ["score", "hit", "miss", "tap"].includes(id));
    expect(kicks).toHaveLength(1);
    const b = await press(rest, UP_RIGHT, 3);
    harness.frames(14);
    rig.pointer(rest, "pointerup", b.id, b.to);
    harness.frames(3);
    await settle();
    expect(rig.used(rest)).toBe(1);
  });
});

describe("Power Kick Golf view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and kicks by itself", async (level) => {
    await rig.open("bot", level);
    expect(rig.q("zone-p2")?.dataset.disabled).toBe("true");
    expect(rig.inSeat("p1", "panel-p2")?.querySelector("text")?.textContent).toBe("Bot");
    expect(rig.inSeat("p2", "kick-gizmo")?.dataset.live).toBe("false");
    if (rig.mover() === "p1") {
      const { id, to } = await press("p1", UP_RIGHT);
      rig.host().frames(14);
      rig.pointer("p1", "pointerup", id, to);
    } else {
      expect(await rig.until(() => rig.mover() === "p1")).toBe(true);
    }
    expect(await rig.until(() => rig.used("p2") >= 1, 1800)).toBe(true);
    expect(rig.inSeat("p1", "status-p1")?.textContent?.length).toBeGreaterThan(0);
  });
});

describe("Power Kick Golf view: reduced motion", () => {
  it("still plays, with no drifting clouds or waving flag", async () => {
    const harness = await rig.open("friend", null, true);
    expect(rig.root("p1")?.dataset.reduced).toBe("true");
    expect(rig.host().host.querySelector(".pt-cloud--drift")).toBeNull();
    expect(rig.host().host.querySelector(".pt-flag--wave")).toBeNull();
    const first = rig.mover() ?? "p1";
    const { id, to } = await press(first, UP_RIGHT);
    harness.frames(14);
    rig.pointer(first, "pointerup", id, to);
    harness.frames(3);
    await settle();
    expect(rig.used(first)).toBe(1);
  });
});

describe("Power Kick Golf view: the gizmo on its own", () => {
  const view = (): PuttView => {
    const state = powerKickGolfCore.init({
      seed: 3,
      options: {},
      rng: createRng(3),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return powerKickGolfCore.view(state, "p1");
  };
  const mount = (v: PuttView, live: boolean): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(
      <svg viewBox="0 0 390 380" role="img" aria-label="Kick gizmo">
        <KickGizmo
          view={v}
          place={{ scale: 2.4375, at: (x, y) => ({ x: x * 2.4375, y: 84 + y * 2.4375 }) }}
          reduced={false}
          seat="p1"
          ball={{ x: 30, y: 220 }}
          perPixel={1}
          live={live}
        />
      </svg>,
      host,
    );
    return host;
  };

  it("lights segments by charge and hides the arrow for a seat that is waiting", () => {
    const v = view();
    const charged: PuttView = {
      ...v,
      holding: true,
      charge: 0.5,
      shot: { angle: 0.9, power: 0.5 },
    };
    const host = mount(charged, true);
    expect(host.querySelectorAll("[data-lit='true']")).toHaveLength(ARROW_SEGMENTS / 2);
    expect(host.querySelector("[data-testid='kicker']")?.getAttribute("data-pose")).toBe("windup");
    expect(mount(v, false).querySelector("[data-testid='seg-0']")).toBeNull();
    const holed: PuttView = {
      ...v,
      balls: { p1: { ...v.balls.p1, holed: true }, p2: v.balls.p2 },
    };
    expect(mount(holed, true).querySelector("[data-testid='kick-gizmo']")).toBeNull();
  });

  it("builds a seat view for the core's own view type", () => {
    const props: SeatProps<PuttView, PuttAction> = {
      seat: "p1",
      view: view(),
      phase: "playing",
      mode: "friend",
      isBot: false,
      scores: { p1: 0, p2: 0 },
      submit: () => true,
      size: SEAT,
      feel: createFeel({
        audio: { play: () => true },
        haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
        settings: () => ({ sound: false, haptics: false, reducedMotion: false }),
        rng: createRng(2),
      }),
      reducedMotion: false,
    };
    const host = document.createElement("div");
    document.body.append(host);
    render(<PowerKickSeat {...props} />, host);
    expect(host.querySelector("[data-testid='kick-p1']")?.getAttribute("data-stage")).toBe("aim");
    expect(host.querySelectorAll("[data-testid^='try-p1-']")).toHaveLength(3);
  });
});
