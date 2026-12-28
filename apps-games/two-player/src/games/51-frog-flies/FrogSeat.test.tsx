import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { clampSlide, cooldownShare, frameFor, meadowX, toPixels, wordsFor } from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const REGION = { width: 390, height: 380 };
const frame = frameFor(REGION);
/** The pixel x in the seat's own frame for a meadow x. */
const px = (x: number): number => toPixels(frame, { x, y: 0 }).x;

const zone = (seat: "p1" | "p2"): HTMLElement => {
  const el = q(`zone-${seat}`);
  if (!el) throw new Error(`no zone for ${seat}`);
  el.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return el;
};

/** Fires a pointer at a point of the seat's own upright frame (the top region is turned half a turn). */
const touch = (
  seat: "p1" | "p2",
  type: "pointerdown" | "pointermove" | "pointerup",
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

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(51, "RP", {
    slug: "frog-flies",
    name: "Frog Flies",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "frog-flies", mode, level, seed: 4 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  for (let left = frames; left > 0; left -= 20) {
    app?.frames(Math.min(20, left));
    await settle();
  }
};

const num = (id: string, key: string): number => Number(q(id)?.dataset[key]);
const Y = 300;

describe("frog flies view: maths", () => {
  it("fits the whole meadow into a seat region and maps pixels to meadow x", () => {
    expect(frame.vh).toBeGreaterThanOrEqual(160);
    expect(frame.vw * frame.scale).toBeCloseTo(390, 5);
    expect(meadowX(frame, px(30))).toBeCloseTo(30, 5);
    expect(meadowX(frame, -400)).toBe(0);
    expect(meadowX(frame, 9000)).toBe(100);
    expect(clampSlide(2)).toBe(12);
    expect(clampSlide(99)).toBe(88);
    expect(cooldownShare(24)).toBe(1);
    expect(cooldownShare(0)).toBe(0);
  });

  it("words the match", () => {
    expect(wordsFor("p1", "p1", false, "playing", false, false).text).toBe("Red wins!");
    expect(wordsFor("p1", "p2", false, "playing", false, false).text).toBe("Red wins!");
    expect(wordsFor("draw", "p1", false, "playing", false, false).text).toBe("A drawn match");
    expect(wordsFor(null, "p2", true, "playing", false, false).text).toBe("Bot hops here");
    expect(wordsFor(null, "p1", false, "countdown", false, false).text).toBe("Get ready");
    expect(wordsFor(null, "p1", false, "playing", true, false).tone).toBe("warn");
  });
});

describe("frog flies view: vs Friend", () => {
  it("draws the whole meadow in each seat, the top copy turned, your frog at the bottom", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='ff-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(num(`ff-frog-me-${seat}`, "x")).toBe(50);
      expect(num(`ff-frog-rival-${seat}`, "x")).toBe(50);
      expect(q(`ff-fly-${seat}`)).not.toBeNull();
      expect(q(`ff-points-you-${seat}`)?.dataset.points).toBe("0");
      expect(q(`ff-label-${seat}`)?.textContent).toBe("Drag to slide, tap to shoot");
    }
    expect(app?.host.querySelectorAll("[data-testid='ff-meadow']").length).toBe(2);
  });

  it("slides the dragged seat's frog toward the finger and mirrors it in the rival's meadow", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, { x: px(26), y: Y });
    touch("p1", "pointermove", 1, { x: px(20), y: Y });
    await settle();
    expect(num("ff-target-p1", "x")).toBeCloseTo(20, 0);
    await run(20);
    const x = num("ff-frog-me-p1", "x");
    expect(x).toBeLessThan(50);
    expect(x).toBeGreaterThan(20);
    expect(num("ff-frog-rival-p2", "x")).toBeCloseTo(100 - x, 1);
    expect(num("ff-frog-me-p2", "x")).toBe(50);
    touch("p1", "pointerup", 1, { x: px(20), y: Y });
    await run(120);
    expect(num("ff-frog-me-p1", "x")).toBeCloseTo(20, 0);
  });

  it("reads each seat's finger in its own frame", async () => {
    await play("friend");
    touch("p2", "pointerdown", 3, { x: px(80), y: Y });
    await run(120);
    expect(num("ff-frog-me-p2", "x")).toBeCloseTo(80, 0);
    expect(num("ff-frog-rival-p1", "x")).toBeCloseTo(20, 0);
    expect(num("ff-frog-me-p1", "x")).toBe(50);
  });

  it("fires the tongue from where the frog sits on a quick tap, and shows the rival's ring", async () => {
    await play("friend");
    touch("p1", "pointerdown", 1, { x: px(15), y: Y });
    touch("p1", "pointerup", 1, { x: px(15), y: Y });
    await run(6);
    expect(num("ff-frog-me-p1", "len")).toBeGreaterThan(0);
    expect(num("ff-frog-me-p1", "x")).toBe(50);
    expect(q("ff-frog-me-p1-tongue")).not.toBeNull();
    expect(q("ff-frog-rival-p2-tongue")).not.toBeNull();
    expect(q("ff-landing-p2")).not.toBeNull();
    expect(app?.audioPlayed).toContain("tap");
    await run(180);
    // the tongue is home again and the shot scored for someone: a catch, a blow or the rival's strain
    expect(num("ff-frog-me-p1", "len")).toBe(0);
    const total = num("ff-points-you-p1", "points") + num("ff-points-rival-p1", "points");
    expect(total).toBe(1);
    expect(num("ff-points-rival-p2", "points")).toBe(num("ff-points-you-p1", "points"));
  });

  it("shoots with a second finger while the first keeps sliding", async () => {
    await play("friend");
    touch("p2", "pointerdown", 1, { x: px(60), y: Y });
    touch("p2", "pointerdown", 2, { x: px(10), y: 100 });
    await run(6);
    expect(num("ff-frog-me-p2", "len")).toBeGreaterThan(0);
    expect(q("zone-p2")?.dataset.pointers).toBe("2");
  });
});

describe("frog flies view: vs Bot", () => {
  it("leaves the top seat to the bot, which slides and shoots through the same actions", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("ff-label-p2")?.textContent).toBe("Bot hops here");
    let moved = false;
    let shot = false;
    for (let i = 0; i < 12; i += 1) {
      await run(40);
      if (num("ff-frog-me-p2", "x") !== 50) moved = true;
      if (num("ff-frog-me-p2", "len") > 0) shot = true;
    }
    expect(moved).toBe(true);
    expect(shot).toBe(true);
  });
});

describe("frog flies view: reduced motion", () => {
  it("stops the wing buzz", async () => {
    await play("friend", null, { reduced: true });
    expect(q("ff-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector(".ff__wings")).toBeNull();
  });

  it("buzzes the wings otherwise", async () => {
    await play("friend");
    expect(app?.host.querySelector(".ff__wings")).not.toBeNull();
  });
});
