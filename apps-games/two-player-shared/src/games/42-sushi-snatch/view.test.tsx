import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { pickDish, reach, ringLayout, ringPoint } from "./layout";

const entry: GameEntry = {
  id: 42,
  slug: "sushi-snatch",
  name: "Sushi Snatch",
  archetype: "RT",
  minTouchPoints: 2,
  hasBot: true,
  batch: 4,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

const BOX = { width: 390, height: 380 };
let app: Harness | null = null;

beforeEach(() => {
  // jsdom has no layout: give every touch zone the size the shell would give a seat.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
    left: 0,
    top: 0,
    right: 390,
    bottom: 380,
    x: 0,
    y: 0,
    ...BOX,
    toJSON: () => ({}),
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] =>
  Array.from(app?.host.querySelectorAll<HTMLElement>(selector) ?? []);

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean; seed?: number } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", {
    slug: "sushi-snatch",
    mode,
    level,
    seed: options.seed ?? 5,
  });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

/** Touches a seat's zone at a point in the seat's own upright frame. */
const touch = (seat: "p1" | "p2", at: { x: number; y: number }, id = 1): void => {
  const x = seat === "p1" ? at.x : BOX.width - at.x;
  const y = seat === "p1" ? at.y : BOX.height - at.y;
  for (const type of ["pointerdown", "pointerup"]) {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: x,
        clientY: y,
      }),
    );
  }
};

const dishAt = (seat: "p1" | "p2", pick: (el: HTMLElement) => boolean) => {
  const el = all(`[data-testid^='dish-${seat}-']`).find(pick);
  return el ? { x: Number(el.dataset.x), y: Number(el.dataset.y), kind: el.dataset.kind } : null;
};

/** Runs frames until a dish in the seat's half that matches shows up. */
const waitForDish = async (seat: "p1" | "p2", kinds: string[]) => {
  for (let i = 0; i < 400; i += 1) {
    const found = dishAt(
      seat,
      (el) => el.dataset.mine === "true" && kinds.includes(el.dataset.kind ?? ""),
    );
    if (found) return found;
    app?.frames(6);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error(`no ${kinds.join("/")} dish reached ${seat}`);
};

describe("sushi snatch view: layout", () => {
  const layout = ringLayout({ width: 390, height: 380 });
  it("puts the ring centre below the score bar", () => {
    expect(layout.cy).toBe(26);
    expect(layout.cx).toBe(195);
    expect(layout.radius).toBeLessThanOrEqual(390 * 0.4);
  });

  it("turns the top seat's frame half a turn from the world angle", () => {
    const low = ringPoint(layout, "p1", 90);
    const same = ringPoint(layout, "p2", 270);
    expect(same.x).toBeCloseTo(low.x);
    expect(same.y).toBeCloseTo(low.y);
    expect(low.y).toBeGreaterThan(layout.cy);
  });

  it("picks the nearest dish of the seat's own half within the finger radius", () => {
    const at = ringPoint(layout, "p1", 90);
    const make = (id: number, mine: boolean, angle: number) => ({
      id,
      kind: "slice" as const,
      value: 1,
      angle,
      half: mine ? ("p1" as const) : ("p2" as const),
      mine,
      age: 0,
      left: 10,
    });
    const view = {
      you: "p1" as const,
      tick: 0,
      rotation: 0,
      dishes: [make(1, true, 90), make(2, false, 270), make(3, true, 120)],
      scores: { p1: 0, p2: 0 },
      locks: { p1: 0, p2: 0 },
      flashes: { p1: null, p2: null },
    };
    expect(pickDish(layout, view, { x: at.x + 5, y: at.y })).toBe(1);
    expect(pickDish(layout, view, { x: at.x + 300, y: at.y })).toBeNull();
    const room = ringLayout({ width: 844, height: 298 }, true);
    expect(room.cy - room.radius).toBeGreaterThan(8);
    expect(room.cy + room.radius).toBeLessThan(256);
    for (const you of ["p1", "p2"] as const) {
      const angle = you === "p1" ? 90 : 270;
      const dishes = [make(1, true, angle), make(2, false, angle + 180)];
      expect(pickDish(room, { ...view, you, dishes }, ringPoint(room, you, angle))).toBe(1);
      expect(
        pickDish(room, { ...view, you, dishes }, ringPoint(room, you, angle + 180)),
      ).toBeNull();
    }
    expect(reach(0)).toBe(0);
    expect(reach(6)).toBe(1);
    expect(reach(20)).toBe(0);
  });
});

describe("sushi snatch view: vs Friend", () => {
  it("draws the turntable in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("sushi-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='sushi-p2']"),
    ).not.toBeNull();
    expect(q("sushi-label-p1")?.textContent).toBe("Tap your food");
  });

  it("scores a tapped dish for the seat that tapped it", async () => {
    await play("friend");
    const target = await waitForDish("p1", ["slice", "rice"]);
    touch("p1", target);
    await settle();
    const gained = target.kind === "rice" ? 3 : 1;
    expect(q("sushi-score-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(String(gained));
    expect(q("sushi-score-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("0");
    expect(q("sushi-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe(String(gained));
    expect(app?.audioPlayed).toContain("score");
  });

  it("lets the top seat eat from its own half through the mirrored touch", async () => {
    await play("friend");
    const target = await waitForDish("p2", ["slice", "rice"]);
    touch("p2", target);
    await settle();
    expect(Number(q("sushi-p2")?.dataset.score)).toBeGreaterThan(0);
    expect(q("sushi-p1")?.dataset.score).toBe("0");
  });

  it("locks a seat out after a tap on empty ring and ignores its next tap", async () => {
    await play("friend");
    touch("p1", { x: 8, y: 370 });
    await settle();
    expect(q("sushi-p1")?.dataset.locked).toBe("true");
    expect(q("sushi-label-p1")?.textContent).toBe("Oops, wait");
    expect(q("sushi-p2")?.dataset.locked).toBe("false");
    expect(app?.audioPlayed).toContain("miss");
    app?.frames(30);
    await settle();
    expect(q("sushi-p1")?.dataset.locked).toBe("false");
    const target = await waitForDish("p1", ["slice", "rice"]);
    touch("p1", { x: 8, y: 370 });
    touch("p1", target, 2);
    await settle();
    expect(q("sushi-p1")?.dataset.score).toBe("0");
  });

  it("takes a second finger of the same seat as a second tap", async () => {
    await play("friend");
    const first = await waitForDish("p1", ["slice", "rice"]);
    touch("p1", first, 1);
    await settle();
    const second = await waitForDish("p1", ["slice", "rice"]);
    touch("p1", second, 2);
    await settle();
    expect(Number(q("sushi-p1")?.dataset.score)).toBeGreaterThanOrEqual(2);
  });

  it("charges a point back for a decoy pot", async () => {
    await play("friend");
    const food = await waitForDish("p1", ["slice", "rice"]);
    touch("p1", food);
    await settle();
    const before = Number(q("sushi-p1")?.dataset.score);
    const pot = await waitForDish("p1", ["decoy"]);
    touch("p1", pot);
    await settle();
    expect(Number(q("sushi-p1")?.dataset.score)).toBe(Math.max(0, before - 1));
    expect(q("flash-p1-p1")?.textContent).toBe("-1");
  });
});

describe("sushi snatch view: vs Bot", () => {
  it("leaves the top seat to the bot, which eats through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("sushi-label-p2")?.textContent).toBe("Bot eats here");
    for (let i = 0; i < 200 && q("sushi-p2")?.dataset.score === "0"; i += 1) {
      app?.frames(15);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(Number(q("sushi-p2")?.dataset.score)).toBeGreaterThan(0);
  });

  it("still takes the human's taps in the bottom seat", async () => {
    await play("bot", 1);
    const target = await waitForDish("p1", ["slice", "rice"]);
    touch("p1", target);
    await settle();
    expect(Number(q("sushi-p1")?.dataset.score)).toBeGreaterThan(0);
  });
});

describe("sushi snatch view: reduced motion", () => {
  it("shows the eaten value without moving the chopsticks or the number", async () => {
    await play("friend", null, { reduced: true });
    const target = await waitForDish("p1", ["slice", "rice"]);
    touch("p1", target);
    await settle();
    const flash = q("flash-p1-p1");
    expect(flash?.textContent).toMatch(/^\+[13]$/);
    app?.frames(10);
    await settle();
    expect(q("flash-p1-p1")?.getAttribute("y")).toBe(flash?.getAttribute("y"));
  });
});
