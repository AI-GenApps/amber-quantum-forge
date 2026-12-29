import { YARD_H, YARD_W } from "@web-games/two-player-core/games/80-cheese-dash";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { frameFor, labelFor, SEAM, toFrame, toPixel, viewBoxOf } from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const fire = (seat: "p1" | "p2", type: string, id: number): void => {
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

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(80, "RT", {
    slug: "cheese-dash",
    name: "Cheese Dash",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "cheese-dash", mode, level, seed: 3 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  for (let left = frames; left > 0; left -= 30) {
    app?.frames(Math.min(30, left));
    await settle();
  }
};

const mouse = (seat: "p1" | "p2", who: "p1" | "p2" = seat) => {
  const el =
    q(`cheese-mouse-${who}`) ??
    app?.host.querySelector(`[data-seat='${seat}'] [data-testid='cheese-mouse-${who}']`);
  const [x, y] = (el?.getAttribute("transform") ?? "").match(/-?\d+(\.\d+)?/g) ?? [];
  return {
    x: Number(x),
    y: Number(y),
    heading: Number((el as HTMLElement | null)?.dataset.heading),
  };
};

describe("cheese dash view: frame maths", () => {
  it("turns the yard half a turn for seat 2 and keeps seat 1 as is", () => {
    expect(toFrame("p1", 10, 600)).toEqual({ x: 10, y: 600 });
    expect(toFrame("p2", 10, 40)).toEqual({ x: YARD_W - 10, y: YARD_H - 40 });
  });

  it("fits the seat's half of the yard and clamps points past the seam", () => {
    const room = frameFor({ width: 844, height: 242 }, true);
    expect(viewBoxOf(true)).toBe("0 0 360 640");
    for (const seat of ["p1", "p2"] as const) {
      const near = toPixel(room, seat, 180, seat === "p1" ? 600 : 40);
      const far = toPixel(room, seat, 180, seat === "p1" ? 40 : 600);
      expect(near.y).toBeGreaterThan(far.y);
      expect(far.y).toBeGreaterThan(0);
      expect(near.y).toBeLessThan(242);
    }
    const frame = frameFor({ width: 390, height: 380 });
    expect(frame.scale).toBeCloseTo(390 / YARD_W);
    expect(frame.left).toBeCloseTo(0);
    expect(toPixel(frame, "p1", 0, SEAM).y).toBe(0);
    expect(toPixel(frame, "p1", 0, 10).y).toBe(0);
    expect(toPixel(frame, "p2", 0, 10).y).toBeGreaterThan(0);
  });

  it("words the run pad for every state", () => {
    expect(labelFor(null, "p1", false, false, false).text).toBe("Hold to RUN");
    expect(labelFor(null, "p1", false, true, false).tone).toBe("go");
    expect(labelFor(null, "p1", false, false, true).text).toBe("Dazed!");
    expect(labelFor(null, "p2", true, false, false).text).toBe("Bot runs here");
    expect(labelFor("p1", "p1", false, false, false).tone).toBe("won");
    expect(labelFor("p1", "p2", false, false, false).tone).toBe("lost");
    expect(labelFor("draw", "p1", false, false, false).tone).toBe("draw");
  });
});

describe("cheese dash view: vs Friend", () => {
  it("shows the yard in both seats, the top copy turned, two mice and cheese", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("cheese-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cheese-p2']"),
    ).not.toBeNull();
    expect(app?.host.querySelectorAll("[data-testid='cheese-wedge']").length).toBe(2);
    expect(q("cheese-label-p1")?.textContent).toBe("Hold to RUN");
  });

  it("runs the mouse while a finger is held and turns it when released", async () => {
    await play("friend");
    const before = mouse("p1");
    await run(30);
    const turned = mouse("p1");
    expect(turned.heading).not.toBe(before.heading);
    expect(turned.x).toBeCloseTo(before.x, 5);
    fire("p1", "pointerdown", 1);
    await run(30);
    expect(q("cheese-p1")?.dataset.pressed).toBe("true");
    expect(q("cheese-label-p1")?.textContent).toBe("RUN");
    const ran = mouse("p1");
    expect(Math.hypot(ran.x - turned.x, ran.y - turned.y)).toBeGreaterThan(20);
    expect(Math.abs(ran.heading - turned.heading)).toBeLessThanOrEqual(3);
    fire("p1", "pointerup", 1);
    await run(30);
    expect(q("cheese-p1")?.dataset.pressed).toBe("false");
    expect(mouse("p1").heading).not.toBe(ran.heading);
  });

  it("ignores a second finger and keeps the seats apart", async () => {
    await play("friend");
    fire("p1", "pointerdown", 1);
    fire("p1", "pointerdown", 2);
    fire("p1", "pointerup", 2);
    await settle();
    expect(q("cheese-p1")?.dataset.pressed).toBe("true");
    expect(q("cheese-p2")?.dataset.pressed).toBe("false");
    fire("p2", "pointerdown", 7);
    await settle();
    expect(q("cheese-p2")?.dataset.pressed).toBe("true");
    fire("p1", "pointerup", 1);
    await settle();
    expect(q("cheese-p1")?.dataset.pressed).toBe("false");
    expect(q("cheese-p2")?.dataset.pressed).toBe("true");
    expect(q("zone-p1")?.dataset.pointers).toBe("0");
  });

  it("shows both seats the same mice, each from its own side", async () => {
    await play("friend");
    const rivalSeenByP1 = mouse("p1", "p2");
    const rivalSeenByP2 = mouse("p2", "p2");
    expect(rivalSeenByP1.x).toBe(rivalSeenByP2.x);
    expect(rivalSeenByP1.y).toBe(rivalSeenByP2.y);
    expect(q("cheese-own-p1")?.dataset.count).toBe("0");
    expect(q("cheese-rival-p2")?.dataset.count).toBe("0");
  });
});

describe("cheese dash view: vs Bot", () => {
  it("leaves the top seat to the bot, which presses through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("cheese-label-p2")?.textContent).toBe("Bot runs here");
    const start = mouse("p2");
    let moved = false;
    for (let i = 0; i < 40 && !moved; i += 1) {
      await run(30);
      const now = mouse("p2");
      moved = Math.hypot(now.x - start.x, now.y - start.y) > 10;
    }
    expect(moved).toBe(true);
  });

  it("shows paws, takes cheese for the bot and plays the score sound", async () => {
    await play("bot", 3);
    let paws = false;
    for (let i = 0; i < 60 && q("cheese-own-p2")?.dataset.count === "0"; i += 1) {
      await run(30);
      paws = paws || app?.host.querySelector("[data-testid='cheese-paw-strip']") != null;
    }
    expect(paws).toBe(true);
    expect(Number(q("cheese-own-p2")?.dataset.count)).toBeGreaterThan(0);
    expect(q("cheese-rival-p1")?.dataset.count).toBe(q("cheese-own-p2")?.dataset.count);
    expect(app?.audioPlayed).toContain("score");
  });
});

describe("cheese dash view: reduced motion", () => {
  it("draws the cheese without the bob", async () => {
    await play("friend", null, { reduced: true });
    expect(q("cheese-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector(".cd-cheese")).toBeNull();
  });
});
