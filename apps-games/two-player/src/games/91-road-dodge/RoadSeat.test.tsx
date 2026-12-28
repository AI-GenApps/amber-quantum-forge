import type { RoadView } from "@web-games/two-player-core/games/91-road-dodge";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import {
  advanceScroll,
  blockedLanes,
  labelOf,
  laneX,
  obstacleAt,
  ROAD_LEFT,
  rowY,
  steerDir,
  timeText,
} from "./road";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

/** Taps the seat's own left or right pad (the top seat's screen is turned half a turn). */
const steer = (seat: Seat, side: "left" | "right", id = 1): void => {
  const own = side === "left" ? 60 : REGION.width - 60;
  const x = seat === "p1" ? own : REGION.width - own;
  for (const type of ["pointerdown", "pointerup"]) {
    sizeZone(seat).dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: x,
        clientY: 100,
      }),
    );
  }
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(91, "RT", {
    slug: "road-dodge",
    name: "Lane Swerve",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "road-dodge", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const data = (seat: Seat, key: string): string | undefined => q(`road-${seat}`)?.dataset[key];
const lane = (seat: Seat): number => Number(data(seat, "lane"));

/** Steers `seat` out of the way of the nearest row, like a careful player would. */
const dodge = (seat: Seat): void => {
  const root = q(`road-${seat}`);
  const row = root?.querySelector<SVGElement>("[data-testid='road-row']");
  if (!row || data(seat, "moving") === "true") return;
  const mask = Number(row.getAttribute("data-mask"));
  const here = lane(seat);
  if ((mask & (1 << here)) === 0) return;
  const free = [0, 1, 2].filter((l) => (mask & (1 << l)) === 0 && Math.abs(l - here) === 1);
  const target = free[0];
  if (target !== undefined) steer(seat, target < here ? "left" : "right");
};

const view = (patch: Partial<RoadView> = {}): RoadView => ({
  you: "p1",
  tick: 10,
  speed: 260,
  lane: 1,
  from: 1,
  moving: false,
  crashed: false,
  rows: [],
  survival: { p1: 10, p2: 10 },
  result: null,
  ...patch,
});

describe("road dodge view: road maths", () => {
  it("places lanes, rows and pads in the seat frame", () => {
    expect(laneX(0)).toBe(ROAD_LEFT + 40);
    expect(laneX(1)).toBe(195);
    expect(laneX(2)).toBeGreaterThan(laneX(1));
    expect(rowY(0)).toBeGreaterThan(rowY(60));
    expect(steerDir(20, 390)).toBe(-1);
    expect(steerDir(300, 390)).toBe(1);
    expect(blockedLanes(0b101)).toEqual([0, 2]);
    expect(obstacleAt(4, 1)).toBe(obstacleAt(4, 1));
    expect(new Set([0, 1, 2, 3].map((id) => obstacleAt(id, 0))).size).toBe(2);
    expect(timeText(90)).toBe("1.5");
  });

  it("scrolls the scenery with the road and never twice for one step", () => {
    const start = { tick: 0, offset: 0 };
    const moved = advanceScroll(start, 60, 260, false);
    expect(moved.offset).toBeGreaterThan(0);
    expect(advanceScroll(moved, 60, 260, false)).toBe(moved);
    expect(advanceScroll(start, 60, 260, true).offset).toBe(0);
    expect(advanceScroll(moved, 3, 260, false)).toEqual({ tick: 3, offset: 0 });
  });

  it("words the seat's state", () => {
    expect(labelOf(view(), "p1", "playing", false).text).toBe("Tap left or right");
    expect(labelOf(view(), "p1", "playing", true).text).toBe("Bot drives here");
    expect(labelOf(view({ crashed: true }), "p1", "playing", false).text).toBe("Crashed!");
    expect(labelOf(view({ result: "p1" }), "p1", "round-end", false).tone).toBe("won");
    expect(labelOf(view({ result: "p2" }), "p1", "round-end", false).tone).toBe("lost");
  });
});

describe("road dodge view: vs Friend", () => {
  it("shows a road in both seats, the top copy turned, with the cars in the middle lane", async () => {
    await play("friend");
    expect(q("road-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='road-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(lane("p1")).toBe(1);
    expect(lane("p2")).toBe(1);
    expect(q("road-label-p1")?.textContent).toBe("Tap left or right");
    expect(q("road-car")).not.toBeNull();
  });

  it("steers one lane per tap, holds the lane change lock and stops at the edge", async () => {
    await play("friend");
    steer("p1", "left");
    await settle();
    expect(lane("p1")).toBe(0);
    expect(data("p1", "moving")).toBe("true");
    expect(
      app?.host.querySelector("[data-testid='road-p1'] [data-testid='road-skid']"),
    ).not.toBeNull();
    steer("p1", "right", 2);
    await settle();
    expect(lane("p1")).toBe(0);
    app?.frames(9);
    await settle();
    expect(data("p1", "moving")).toBe("false");
    steer("p1", "left");
    await settle();
    expect(lane("p1")).toBe(0);
    steer("p1", "right");
    await settle();
    expect(lane("p1")).toBe(1);
    expect(lane("p2")).toBe(1);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("maps the top seat's pads into its own frame", async () => {
    await play("friend");
    steer("p2", "right");
    await settle();
    expect(lane("p2")).toBe(2);
    expect(lane("p1")).toBe(1);
  });

  it("crashes a car that stays in the way while the other dodges, and shows the result", async () => {
    await play("friend");
    for (let i = 0; i < 400 && q("match")?.dataset.phase === "playing"; i += 1) {
      dodge("p2");
      app?.frames(3);
      await settle();
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(data("p1", "crashed")).toBe("true");
    expect(data("p1", "state")).toBe("lost");
    expect(data("p2", "state")).toBe("won");
    expect(q("road-label-p1")?.textContent).toBe("Red crashed");
    expect(q("road-label-p2")?.textContent).toBe("Last car running!");
    expect(
      app?.host.querySelector("[data-testid='road-p1'] [data-testid='road-crash']"),
    ).not.toBeNull();
    expect(app?.audioPlayed).toContain("hit");
    const time = q("road-time-p1")?.querySelector(".duo-hud__value")?.textContent;
    expect(Number(time)).toBeGreaterThan(1.9);
    expect(q("road-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe(time);
  });
});

describe("road dodge view: vs Bot", () => {
  it("leaves the top seat to the bot, which steers through the core and outlasts a parked car", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("road-label-p2")?.textContent).toBe("Bot drives here");
    let steered = false;
    for (let i = 0; i < 400 && q("match")?.dataset.phase === "playing"; i += 1) {
      app?.frames(3);
      await settle();
      if (lane("p2") !== 1) steered = true;
    }
    expect(steered).toBe(true);
    expect(data("p1", "crashed")).toBe("true");
    expect(data("p2", "state")).toBe("won");
    steer("p2", "left");
    await settle();
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });
});

describe("road dodge view: reduced motion", () => {
  it("steers and crashes without skid marks, smoke or scenery scroll", async () => {
    await play("friend", null, true);
    expect(data("p1", "reduced")).toBe("true");
    steer("p1", "left");
    await settle();
    expect(lane("p1")).toBe(0);
    expect(q("road-skid")).toBeNull();
    app?.frames(9);
    steer("p1", "right");
    await settle();
    for (let i = 0; i < 400 && q("match")?.dataset.phase === "playing"; i += 1) {
      dodge("p2");
      app?.frames(3);
      await settle();
    }
    expect(data("p1", "crashed")).toBe("true");
    expect(q("road-crash")).toBeNull();
    expect(app?.host.querySelector(".rd-dash")?.getAttribute("stroke-dashoffset")).toBe("0");
  });
});
