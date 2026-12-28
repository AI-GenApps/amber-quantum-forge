import { createRng } from "@web-games/kit";
import {
  BLACK_ID,
  CUE_ID,
  PULL_MAX,
  core as pool8Core,
} from "@web-games/two-player-core/games/36-pool-8";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { frameFor, GRAB_PX, onCloth, toPixel, toTable } from "./field";
import { game } from "./index";
import { PoolSeat } from "./PoolSeat";
import { pullOf } from "./pull";
import { statusOf } from "./status";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const FRAME = frameFor(REGION);
const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const zone = (seat: Seat): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};
/** A touch at a point of the seat's own upright frame (the top seat's screen is turned half a turn). */
const touch = (
  seat: Seat,
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
  id: number,
  at: { x: number; y: number },
): void => {
  const x = seat === "p1" ? at.x : REGION.width - at.x;
  const y = seat === "p1" ? at.y : REGION.height - at.y;
  zone(seat).dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};
const ballAt = (seat: Seat, id: number): { x: number; y: number } => ({
  x: Number(q(`pool-ball-${seat}-${id}`)?.dataset.x),
  y: Number(q(`pool-ball-${seat}-${id}`)?.dataset.y),
});
const pixelOf = (seat: Seat, id: number) => toPixel(FRAME, ballAt(seat, id));
const stage = (): string => q("pool-p1")?.dataset.stage ?? "";
const mover = (): Seat => (q("pool-p1")?.dataset.turn === "p2" ? "p2" : "p1");

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  systemReduced = false,
): Promise<Harness> => {
  const entry = makeEntry(36, "AS", {
    slug: "pool-8",
    name: "Pool 8",
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(systemReduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "pool-8", mode, level, seed: 4 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};
const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};
/** Runs frames until the condition holds, at most `max`, and says whether it did. */
const until = async (done: () => boolean, max = 1500): Promise<boolean> => {
  for (let spent = 0; spent < max && !done(); spent += 20) await run(20);
  return done();
};

/** Presses on the cue ball, pulls the finger straight down by `pull` table units, and holds it there. */
const pullBack = (
  seat: Seat,
  pull: number,
  id = 1,
): { from: { x: number; y: number }; to: { x: number; y: number } } => {
  const from = pixelOf(seat, CUE_ID);
  const to = { x: from.x, y: from.y + pull * FRAME.scale };
  touch(seat, "pointerdown", id, from);
  touch(seat, "pointermove", id, to);
  return { from, to };
};

describe("pool 8 view: contract and maths", () => {
  it("exports the game module with the core and a seat view", () => {
    expect(game.core).toBe(pool8Core);
    expect(game.Seat).toBe(PoolSeat);
  });

  it("fits the cloth and its rail to the region, and maps pixels both ways", () => {
    expect(FRAME.scale).toBeCloseTo(380 / 204, 5);
    const spot = { x: 50, y: 140 };
    const back = toTable(FRAME, toPixel(FRAME, spot));
    expect(back.x).toBeCloseTo(50, 8);
    expect(back.y).toBeCloseTo(140, 8);
    expect(onCloth({ x: -5, y: 400 })).toEqual({ x: 3.2, y: 186.8 });
    expect(GRAB_PX).toBeGreaterThanOrEqual(22);
  });

  it("caps a pull at full power", () => {
    const pull = pullOf(FRAME, { x: 0, y: 0 }, { x: 0, y: 1000 });
    expect(Math.hypot(pull.x, pull.y)).toBeCloseTo(PULL_MAX, 6);
    expect(pullOf(FRAME, { x: 10, y: 10 }, { x: 10, y: 10 })).toEqual({ x: 0, y: 0 });
  });

  it("says what each seat should do", () => {
    const view = pool8Core.view(
      pool8Core.init({
        seed: 1,
        options: {},
        rng: createRng(1),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      }),
      "p1",
    );
    expect(statusOf(view, "friend", false)).toBe("Pull back from the cue ball");
    expect(statusOf({ ...view, yourTurn: false }, "friend", false)).toBe(
      `${view.you === "p1" ? "Blue" : "Red"} is aiming`,
    );
    expect(statusOf({ ...view, yourTurn: false }, "bot", false)).toBe("Bot is aiming");
    expect(statusOf({ ...view, stage: "roll" }, "friend", false)).toBe("Balls rolling");
    expect(statusOf({ ...view, inHand: true, stage: "place" }, "friend", false)).toBe(
      "Drag the cue ball, lift to place it",
    );
  });
});

describe("pool 8 view: vs Friend", () => {
  it("draws the whole table in both seats with sixteen balls, six pockets, the top seat turned", async () => {
    await play("friend");
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='pool-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`pool-table-${seat}`)?.querySelectorAll(".pool-pocket")).toHaveLength(6);
      expect(app?.host.querySelectorAll(`[data-testid^='pool-ball-${seat}-']`)).toHaveLength(16);
      expect(q(`pool-ball-${seat}-${BLACK_ID}`)?.querySelectorAll(".pool-ball__pip")).toHaveLength(
        6,
      );
      expect(q(`pool-left-own`)).not.toBeNull();
    }
    const first = mover();
    // the rack is on the far side of the seat that breaks, and so on the near side of the other
    expect(ballAt(first, BLACK_ID).y).toBeLessThan(100);
    expect(ballAt(other(first), BLACK_ID).y).toBeGreaterThan(90);
    // the cue ball starts behind the head line of the seat that shoots first, in that seat's frame
    expect(ballAt(first, CUE_ID).y).toBeGreaterThan(130);
    expect(q(`pool-${first}`)?.dataset.live).toBe("true");
    expect(q(`pool-${other(first)}`)?.dataset.live).toBe("false");
    expect(q(`pool-status-${first}`)?.textContent).toBe("Pull back from the cue ball");
    expect(q(`pool-status-${other(first)}`)?.textContent).toBe(
      `${first === "p1" ? "Red" : "Blue"} is aiming`,
    );
    expect(q(`pool-ball-${first}-${CUE_ID}`)?.querySelector(".pool-ball__ring")).not.toBeNull();
    expect(q(`pool-ball-${other(first)}-${CUE_ID}`)?.querySelector(".pool-ball__ring")).toBeNull();
  });

  it("colours each seat's own group in its own colour and the rival's in the other", async () => {
    await play("friend");
    const body = (seat: Seat, id: number) =>
      q(`pool-ball-${seat}-${id}`)
        ?.querySelector<SVGElement>(".pool-ball__body")
        ?.getAttribute("fill");
    expect(body("p1", 1)).toBe("#ff6b57");
    expect(body("p1", 8)).toBe("#4f9dff");
    expect(body("p2", 8)).toBe("#4f9dff");
    expect(body("p2", 1)).toBe("#ff6b57");
  });

  it("stretches the pull band as the finger pulls back and shoots on lift", async () => {
    await play("friend");
    for (const seat of [mover(), null] as const) {
      if (seat === null) break;
      const cueBefore = ballAt(seat, CUE_ID);
      const { to } = pullBack(seat, 30);
      await run(2);
      const aim = q(`pool-aim-${seat}`);
      expect(aim?.dataset.armed).toBe("true");
      expect(Number(aim?.dataset.power)).toBeCloseTo(0.75, 1);
      expect(Number(aim?.dataset.dy)).toBeGreaterThan(20);
      expect(q(`pool-status-${seat}`)?.textContent).toBe("Lift to shoot");
      expect(q(`pool-aim-${other(seat)}`)).toBeNull();
      touch(seat, "pointerup", 1, to);
      await run(10);
      expect(stage()).toBe("roll");
      expect(ballAt(seat, CUE_ID).y).toBeLessThan(cueBefore.y - 1);
    }
  });

  it("lets seat 2 shoot in its own mirrored frame once the turn passes", async () => {
    await play("friend");
    const first = mover();
    // a weak shot misses everything and passes the turn
    const { to } = pullBack(first, 9);
    touch(first, "pointerup", 1, to);
    expect(await until(() => stage() === "aim" && mover() === other(first))).toBe(true);
    const second = other(first);
    expect(q(`pool-${second}`)?.dataset.live).toBe("true");
    const before = ballAt(second, CUE_ID);
    const b = pullBack(second, 30, 7);
    await run(2);
    expect(q(`pool-aim-${second}`)?.dataset.armed).toBe("true");
    touch(second, "pointerup", 7, b.to);
    await run(10);
    expect(ballAt(second, CUE_ID).y).toBeLessThan(before.y - 1);
  });

  it("gives ball in hand after a foul: the rival drags the cue ball and lifts to set it", async () => {
    await play("friend");
    const first = mover();
    const { to } = pullBack(first, 9);
    touch(first, "pointerup", 1, to);
    expect(
      await until(
        () =>
          stage() === "place" ||
          (stage() === "beat" &&
            q(`pool-status-${other(first)}`)?.textContent?.startsWith("Foul") === true),
      ),
    ).toBe(true);
    expect(await until(() => stage() === "place")).toBe(true);
    const second = mover();
    expect(second).toBe(other(first));
    expect(q(`pool-status-${second}`)?.textContent).toBe("Drag the cue ball, lift to place it");
    const target = toPixel(FRAME, { x: 30, y: 150 });
    touch(second, "pointerdown", 3, target);
    touch(second, "pointermove", 3, { x: target.x + 6, y: target.y - 4 });
    await run(2);
    const moved = ballAt(second, CUE_ID);
    expect(Math.abs(moved.x - 31)).toBeLessThan(6);
    expect(Math.abs(moved.y - 148)).toBeLessThan(6);
    touch(second, "pointerup", 3, { x: target.x + 6, y: target.y - 4 });
    await run(4);
    expect(stage()).toBe("aim");
    expect(q(`pool-status-${second}`)?.textContent).toBe("Pull back from the cue ball");
  });

  it("ignores a press away from the cue ball, a short pull, and the waiting seat", async () => {
    await play("friend");
    const first = mover();
    const cue = pixelOf(first, CUE_ID);
    touch(first, "pointerdown", 1, { x: cue.x + 120, y: cue.y - 150 });
    touch(first, "pointermove", 1, { x: cue.x + 120, y: cue.y - 100 });
    await run(2);
    expect(q(`pool-aim-${first}`)).toBeNull();
    touch(first, "pointerup", 1, { x: cue.x + 120, y: cue.y - 100 });
    // the waiting seat's touches do nothing
    const rest = other(first);
    pullBack(rest, 30, 2);
    await run(2);
    expect(q(`pool-aim-${rest}`)).toBeNull();
    touch(rest, "pointerup", 2, pixelOf(rest, CUE_ID));
    // a pull under 8 units is dropped and the seat shoots again
    const { to } = pullBack(first, 4, 3);
    await run(2);
    expect(q(`pool-aim-${first}`)?.dataset.armed).toBe("false");
    touch(first, "pointerup", 3, to);
    await run(4);
    expect(stage()).toBe("aim");
    expect(mover()).toBe(first);
    expect(q(`pool-aim-${first}`)).toBeNull();
  });

  it("cancels a pull when the pointer is cancelled and ignores a second finger", async () => {
    await play("friend");
    const first = mover();
    const { to } = pullBack(first, 25);
    touch(first, "pointerdown", 2, { x: to.x + 40, y: to.y });
    touch(first, "pointermove", 2, { x: to.x + 60, y: to.y + 60 });
    await run(2);
    expect(Number(q(`pool-aim-${first}`)?.dataset.dx)).toBeCloseTo(0, 1);
    touch(first, "pointercancel", 1, to);
    await run(2);
    expect(q(`pool-aim-${first}`)).toBeNull();
    expect(stage()).toBe("aim");
  });

  it("plays one sound for the shot", async () => {
    const harness = await play("friend");
    const heard = harness.audioPlayed.length;
    const first = mover();
    const { to } = pullBack(first, 30);
    touch(first, "pointerup", 1, to);
    await run(3);
    expect(harness.audioPlayed.slice(heard)).toContain("tap");
  });
});

describe("pool 8 view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and shoots by itself", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    if (mover() === "p1") {
      const { to } = pullBack("p1", 9);
      touch("p1", "pointerup", 1, to);
    }
    expect(await until(() => mover() === "p2" && stage() === "aim", 1500)).toBe(true);
    expect(q("pool-status-p2")?.textContent).toMatch(/Bot|aiming|Pull|Lift/);
    const shots = Number(q("pool-p1")?.dataset.shots);
    expect(await until(() => Number(q("pool-p1")?.dataset.shots) > shots, 2400)).toBe(true);
  });

  it("takes no touches in the bot's seat", async () => {
    await play("bot", 2);
    touch("p2", "pointerdown", 9, { x: 195, y: 300 });
    await run(2);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });
});

describe("pool 8 view: reduced motion", () => {
  it("marks the view, drops the pulsing ring animation class hook and still plays", async () => {
    await play("friend", null, true);
    const first = mover();
    expect(q(`pool-${first}`)?.dataset.reduced).toBe("true");
    const { to } = pullBack(first, 30);
    touch(first, "pointerup", 1, to);
    await run(10);
    expect(stage()).toBe("roll");
  });
});
