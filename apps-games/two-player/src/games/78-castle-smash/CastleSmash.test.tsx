import { RANGE_MIN, RANGE_SPAN, SOLDIERS } from "@web-games/two-player-core/games/78-castle-smash";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { CannonArt, SoldierArt } from "./CastleArt";
import {
  ballPose,
  CANNON_Y,
  castleState,
  clockText,
  FAR_Y,
  fitStage,
  flightShare,
  footLabel,
  laneY,
  MUZZLE_Y,
  reloadShare,
  STAGE,
  WALL_Y,
} from "./courtyard";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string | null => q(id)?.textContent ?? null;
const value = (id: string): string | null =>
  q(id)?.querySelector(".duo-hud__value")?.textContent ?? null;

const send = (seat: Seat, type: "pointerdown" | "pointerup" | "pointercancel", id = 1): void => {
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

/** Boots the game and stops on the first step after the countdown. */
const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(78, "RT", {
    slug: "castle-smash",
    name: "Castle Smash",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "castle-smash", mode, level, seed: 11 });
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

/** Sounds are sent from a Preact effect that runs after paint: wait for one, bounded. */
const heard = async (id: string): Promise<void> => {
  for (let i = 0; i < 40 && !app?.audioPlayed.includes(id); i += 1) await settle();
};

const soldiers = (seat: Seat): HTMLElement[] =>
  Array.from(q(`castle-${seat}`)?.querySelectorAll<HTMLElement>("[data-testid^='soldier-']") ?? []);

describe("Castle Smash view: courtyard maths", () => {
  it("lays the lane from the seat's wall at the bottom to the rival's wall at the top", () => {
    expect(laneY(0)).toBe(WALL_Y);
    expect(laneY(380)).toBeCloseTo(FAR_Y);
    expect(laneY(190)).toBeLessThan(laneY(100));
    expect(CANNON_Y).toBeGreaterThan(WALL_Y);
    expect(MUZZLE_Y).toBeLessThan(WALL_Y);
  });

  it("reads a ball's flight from its steps left and arcs it above the lane", () => {
    expect(flightShare(27)).toBe(0);
    expect(flightShare(0)).toBe(1);
    const start = ballPose(300, 27);
    const middle = ballPose(300, 13);
    const end = ballPose(300, 1);
    expect(start.y).toBeCloseTo(MUZZLE_Y);
    expect(middle.r).toBeGreaterThan(start.r);
    expect(end.y).toBeLessThan(MUZZLE_Y);
    expect(end.shadowY).toBeGreaterThan(laneY(300) - 1);
  });

  it("words the clock, the reload and the foot label", () => {
    expect(clockText(7200)).toBe("2:00");
    expect(clockText(59)).toBe("0:01");
    expect(reloadShare(30)).toBe(1);
    expect(reloadShare(0)).toBe(0);
    const base = {
      you: "p1",
      winner: null,
      cannon: { held: false, power: 0, reload: 0 },
    } as unknown as Parameters<typeof footLabel>[0];
    expect(footLabel(base, true, false)).toBe("Get ready");
    expect(footLabel(base, false, false)).toBe("Hold to charge");
    expect(footLabel(base, false, true)).toBe("Bot fires here");
    expect(castleState({ ...base, winner: "p1" })).toBe("won");
    expect(castleState({ ...base, winner: "p2" })).toBe("lost");
  });

  it("scales the stage to fit a seat and centres it", () => {
    const wide = fitStage({ width: 720, height: 430 });
    expect(wide.scale).toBe(1);
    expect(wide.left).toBe((720 - STAGE.width) / 2);
    expect(fitStage({ width: 0, height: 0 }).scale).toBeGreaterThan(0);
  });

  it("draws three soldier types, a cracked heavy shield, and a still cannon without recoil", () => {
    const host = document.createElement("div");
    const make = (type: "grunt" | "runner" | "heavy", hp: number, id = 1) => ({
      id,
      type,
      dist: 200,
      hp,
      wobble: 0,
    });
    render(
      <svg role="img" aria-label="soldiers">
        <SoldierArt soldier={make("runner", 1)} still={false} />
        <SoldierArt soldier={make("heavy", 1, 2)} still={true} />
        <SoldierArt soldier={make("heavy", 2, 3)} still={true} />
        <CannonArt power={1} held={true} reload={0} shots={2} still={true} />
      </svg>,
      host,
    );
    expect(host.querySelector(".cs-soldier--runner .cs-soldier__feather")).not.toBeNull();
    expect(host.querySelectorAll(".cs-soldier__crack")).toHaveLength(1);
    expect(host.querySelectorAll(".cs-soldier--heavy .cs-soldier__shield")).toHaveLength(2);
    expect(host.querySelector(".cs-soldier--runner .cs-soldier__bob")).not.toBeNull();
    expect(host.querySelector(".cs-soldier--heavy .cs-soldier__bob")).toBeNull();
    expect(host.querySelector(".cs-recoil")).toBeNull();
    expect(host.querySelector(".cs-ring--full")).not.toBeNull();
  });
});

describe("Castle Smash view: vs Friend", () => {
  it("draws a courtyard and cannon in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='castle-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`castle-${seat}`)?.querySelector("[data-testid='cannon']")).not.toBeNull();
      expect(text(`castle-label-${seat}`)).toBe("Hold to charge");
      expect(value(`castle-points-${seat}`)).toBe("0");
      expect(text(`castle-goal-${seat}`)).toBe("First to 15");
      expect(text(`castle-clock-${seat}`)).toBe("2:00");
    }
  });

  it("sends the same soldiers down both lanes, in the rival's colour at each wall", async () => {
    await play("friend");
    app?.frames(70);
    await settle();
    const types = (seat: Seat): string[] => soldiers(seat).map((s) => s.dataset.type ?? "");
    expect(soldiers("p1").length).toBeGreaterThan(0);
    expect(types("p1")).toEqual(types("p2"));
    const start = Number(soldiers("p1")[0]?.dataset.dist);
    app?.frames(30);
    await settle();
    expect(Number(soldiers("p1")[0]?.dataset.dist)).toBeLessThan(start);
  });

  it("charges while a finger is down, shows the landing marker, and fires on lift", async () => {
    await play("friend");
    expect(q("castle-p1")?.querySelector("[data-testid='landing-marker']")).toBeNull();
    send("p1", "pointerdown");
    app?.frames(30);
    await settle();
    expect(q("castle-p1")?.dataset.held).toBe("true");
    const power = Number(q("castle-p1")?.dataset.power);
    expect(power).toBeGreaterThan(0.3);
    const marker = q("castle-p1")?.querySelector("[data-testid='landing-marker']");
    expect(
      Math.abs(Number(marker?.getAttribute("data-range")) - (RANGE_MIN + RANGE_SPAN * power)),
    ).toBeLessThan(2);
    expect(text("castle-label-p1")).toBe("Lift to fire");
    send("p1", "pointerup");
    app?.frames(2);
    await settle();
    expect(q("castle-p1")?.dataset.shots).toBe("1");
    expect(q("castle-p1")?.dataset.held).toBe("false");
    expect(q("castle-p1")?.querySelector("[data-testid='ball']")).not.toBeNull();
    expect(q("castle-p2")?.dataset.shots).toBe("0");
    await heard("tap");
    expect(app?.audioPlayed).toContain("tap");
    app?.frames(40);
    await settle();
    expect(q("castle-p1")?.querySelector("[data-testid='ball']")).toBeNull();
    expect(q("castle-p1")?.querySelector("[data-testid='dust-ring']")).not.toBeNull();
    expect(q("castle-p2")?.querySelector("[data-testid='dust-ring']")).toBeNull();
  });

  it("lets both seats charge at the same time, one finger each", async () => {
    await play("friend");
    send("p1", "pointerdown", 1);
    send("p2", "pointerdown", 2);
    app?.frames(20);
    await settle();
    expect(q("castle-p1")?.dataset.held).toBe("true");
    expect(q("castle-p2")?.dataset.held).toBe("true");
    expect(Number(q("castle-p2")?.dataset.power)).toBeGreaterThan(0);
  });

  it("follows only the first finger of a seat", async () => {
    await play("friend");
    send("p1", "pointerdown", 1);
    send("p1", "pointerdown", 2);
    app?.frames(10);
    send("p1", "pointerup", 2);
    app?.frames(2);
    await settle();
    expect(q("castle-p1")?.dataset.held).toBe("true");
    send("p1", "pointerup", 1);
    app?.frames(2);
    await settle();
    expect(q("castle-p1")?.dataset.shots).toBe("1");
  });

  it("fires on a cancelled touch too, so a lost finger never leaves the cannon charging", async () => {
    await play("friend");
    send("p1", "pointerdown");
    app?.frames(20);
    send("p1", "pointercancel");
    app?.frames(2);
    await settle();
    expect(q("castle-p1")?.dataset.shots).toBe("1");
    expect(q("castle-p1")?.dataset.held).toBe("false");
  });

  it("smashes a soldier with a well-timed shot and scores for the shooter", async () => {
    await play("friend");
    let target: HTMLElement | undefined;
    for (let i = 0; i < 200 && !target; i += 1) {
      app?.frames(6);
      await settle();
      target = soldiers("p1").find(
        (s) => s.dataset.type !== "heavy" && Number(s.dataset.dist) <= 260,
      );
    }
    await settle();
    expect(target).toBeDefined();
    const dist = Number(target?.dataset.dist);
    const type = target?.dataset.type as keyof typeof SOLDIERS;
    const aim = dist - (SOLDIERS[type].speed * 27) / 60 - 4;
    const hold = Math.round(((aim - RANGE_MIN) / RANGE_SPAN) * 72);
    send("p1", "pointerdown");
    app?.frames(hold);
    send("p1", "pointerup");
    app?.frames(45);
    await settle();
    expect(Number(value("castle-points-p1"))).toBeGreaterThanOrEqual(1);
    expect(value("castle-rival-points-p2")).toBe(value("castle-points-p1"));
    await heard("score");
    expect(app?.audioPlayed).toContain("score");
  });

  it("gives the sender a point when a soldier gets through, and flashes the wall", async () => {
    await play("friend");
    app?.frames(1000);
    await settle();
    expect(Number(value("castle-rival-points-p1"))).toBeGreaterThan(0);
    await heard("hit");
    expect(app?.audioPlayed).toContain("hit");
    expect(q("castle-p1")?.querySelector(".cs-wall__flash")).not.toBeNull();
  });
});

describe("Castle Smash view: vs Bot", () => {
  it("leaves the top seat to the bot, which fires through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(text("castle-label-p2")).toBe("Bot fires here");
    for (let i = 0; i < 20 && q("castle-p2")?.dataset.shots === "0"; i += 1) {
      app?.frames(60);
    }
    await settle();
    expect(Number(q("castle-p2")?.dataset.shots)).toBeGreaterThan(0);
    // The bot's region makes no sound of its own.
    expect(app?.audioPlayed.filter((id) => id === "tap")).toHaveLength(0);
  });

  it("lets the player fire against the bot", async () => {
    await play("bot", 1);
    send("p1", "pointerdown");
    app?.frames(15);
    send("p1", "pointerup");
    app?.frames(2);
    await settle();
    expect(q("castle-p1")?.dataset.shots).toBe("1");
  });
});

describe("Castle Smash view: reduced motion", () => {
  it("still plays, with no marching bob and a still dust ring", async () => {
    await play("friend", null, true);
    expect(q("castle-p1")?.dataset.reduced).toBe("true");
    app?.frames(70);
    send("p1", "pointerdown");
    app?.frames(10);
    send("p1", "pointerup");
    app?.frames(45);
    await settle();
    expect(soldiers("p1").length).toBeGreaterThan(0);
    expect(q("castle-p1")?.querySelector(".cs-soldier__bob")).toBeNull();
    expect(q("castle-p1")?.querySelector(".cs-recoil")).toBeNull();
    expect(q("castle-p1")?.querySelector(".cs-dust--still")).not.toBeNull();
    expect(q("castle-p1")?.dataset.shots).toBe("1");
  });
});
