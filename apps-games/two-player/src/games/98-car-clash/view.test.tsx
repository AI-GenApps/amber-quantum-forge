import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  arenaPath,
  captionFor,
  carTransform,
  jumpLabel,
  layoutFor,
  pipsOf,
  plankTransform,
  upY,
  wavePath,
  wheelTurn,
} from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
  Reflect.deleteProperty(navigator, "maxTouchPoints");
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const press = (id: string, pointerId = 1): void => {
  const el = q(id);
  if (!el) throw new Error(`no ${id}`);
  el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId }));
};
const lift = (id: string, pointerId = 1): void => {
  q(id)?.dispatchEvent(
    new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerId }),
  );
};

const num = (id: string, key: string): number => Number(q(id)?.dataset[key]);
const carX = (seat: Seat, who: "own" | "rival"): number => num(`cc-car-${who}-${seat}`, "x");
const carY = (seat: Seat, who: "own" | "rival"): number => num(`cc-car-${who}-${seat}`, "y");
const isOn = (seat: Seat): string | undefined => q(`cc-drive-${seat}`)?.dataset.on;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
  touchPoints?: number,
): Promise<Harness> => {
  if (touchPoints !== undefined) {
    Object.defineProperty(navigator, "maxTouchPoints", { value: touchPoints, configurable: true });
  }
  const entry = makeEntry(98, "RP", {
    slug: "car-clash",
    name: "Car Clash",
    minTouchPoints: 4,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "car-clash", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(190);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

describe("car clash view: arena maths", () => {
  it("splits a seat region into a score row, the arena and room for two big buttons", () => {
    const layout = layoutFor({ width: 390, height: 380 });
    expect(layout.arena).toBeGreaterThan(150);
    expect(layout.controls).toBeGreaterThanOrEqual(120);
    expect(layout.arena + layout.controls + 30).toBe(380);
    const short = layoutFor({ width: 390, height: 300 });
    expect(short.arena).toBeLessThan(layout.arena);
  });

  it("puts a car's own frame on the picture with y turned over", () => {
    expect(upY(0)).toBe(70);
    const car = { x: 30, y: 5.5, a: 0.5, facing: -1 } as Parameters<typeof carTransform>[0];
    expect(carTransform(car)).toBe("translate(30.00 64.50) rotate(-28.6) scale(-1 1)");
    expect(plankTransform(0.1)).toBe("rotate(-5.73 70 58)");
    expect(arenaPath()).toMatch(/^M20 0H120A20 20 0 0 1 140 20.*Z$/);
    expect(wheelTurn(10)).toBeGreaterThan(wheelTurn(5));
    expect(wavePath(76, 1.6, 7, 0).startsWith("M")).toBe(true);
    expect(pipsOf(2)).toEqual([true, true, false, false, false]);
  });

  it("labels the jump button for the ground, the air and a flip already used", () => {
    const car = (patch: object) => patch as Parameters<typeof jumpLabel>[0];
    expect(jumpLabel(car({ grounded: true, canFlip: true }))).toBe("jump");
    expect(jumpLabel(car({ grounded: false, canFlip: true }))).toBe("flip");
    expect(jumpLabel(car({ grounded: false, canFlip: false }))).toBe("wait");
  });

  it("words the line in the arena for the start, a hit, a bot seat and the result", () => {
    const view = (patch: object) =>
      ({
        ended: false,
        frozen: false,
        hits: { own: 0, rival: 0 },
        ...patch,
      }) as unknown as Parameters<typeof captionFor>[0];
    expect(captionFor(view({}), "playing", false, false).text).toMatch(/^Hold drive/);
    expect(captionFor(view({}), "playing", false, true).text).toMatch(/^Tap drive on or off/);
    expect(captionFor(view({}), "countdown", false, false).text).toBe("Get ready");
    expect(captionFor(view({ frozen: true }), "playing", false, false).text).toBe("Head hit!");
    expect(captionFor(view({}), "playing", true, false).text).toBe("Bot drives here");
    expect(
      captionFor(view({ ended: true, hits: { own: 5, rival: 3 } }), "x", false, false).tone,
    ).toBe("go");
    expect(
      captionFor(view({ ended: true, hits: { own: 1, rival: 5 } }), "x", false, false).tone,
    ).toBe("warn");
    expect(captionFor(view({ ended: true }), "x", false, false).text).toMatch(/draw/);
  });
});

describe("car clash view: vs Friend", () => {
  it("draws the arena in both seats with each seat's own car on its left, plank level", async () => {
    await play("friend");
    expect(q("cc-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cc-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    for (const seat of ["p1", "p2"] as const) {
      expect(carX(seat, "own")).toBeCloseTo(30, 0);
      expect(carX(seat, "rival")).toBeCloseTo(110, 0);
      expect(carY(seat, "own")).toBeCloseTo(5.5, 0);
      expect(num(`cc-plank-${seat}`, "angle")).toBeCloseTo(0, 2);
      expect(q(`cc-controls-${seat}`)?.querySelectorAll("button")).toHaveLength(2);
      expect(q(`cc-pips-mine-${seat}`)?.children).toHaveLength(5);
    }
    expect(q("cc-caption-p1")?.textContent).toMatch(/^Tap drive on or off/);
    expect(document.querySelector("[data-testid^='cc-flash']")).toBeNull();
  });

  it("holds Drive to run and stops when it is released (a device with four touch points)", async () => {
    await play("friend", null, false, 4);
    expect(q("cc-drive-p1")?.dataset.mode).toBe("hold");
    const start = carX("p1", "own");
    press("cc-drive-p1");
    await run(20);
    expect(isOn("p1")).toBe("true");
    expect(carX("p1", "own")).toBeGreaterThan(start + 3);
    expect(q("cc-car-own-p1")?.dataset.driving).toBe("true");
    expect(q("cc-car-own-p1-smoke")).not.toBeNull();
    lift("cc-drive-p1");
    await run(2);
    expect(isOn("p1")).toBe("false");
    await run(50);
    const stopped = carX("p1", "own");
    await run(20);
    expect(carX("p1", "own")).toBeCloseTo(stopped, 1);
    // The rival's picture shows the same car on its far side.
    expect(carX("p2", "rival")).toBeCloseTo(140 - stopped, 0);
  });

  it("toggles Drive with a tap when the device has fewer than four touch points", async () => {
    await play("friend", null, false, 2);
    expect(q("cc-drive-p1")?.dataset.mode).toBe("toggle");
    press("cc-drive-p1");
    lift("cc-drive-p1");
    await run(10);
    expect(isOn("p1")).toBe("true");
    const mid = carX("p1", "own");
    await run(20);
    expect(carX("p1", "own")).toBeGreaterThan(mid);
    press("cc-drive-p1");
    lift("cc-drive-p1");
    await run(2);
    expect(isOn("p1")).toBe("false");
  });

  it("holds Drive with one finger and taps Jump with another", async () => {
    await play("friend", null, false, 4);
    press("cc-drive-p1", 1);
    await run(5);
    press("cc-jump-p1", 2);
    await run(6);
    expect(isOn("p1")).toBe("true");
    expect(carY("p1", "own")).toBeGreaterThan(8);
    expect(q("cc-car-own-p1")?.dataset.grounded).toBe("false");
    expect(q("cc-jump-p1")?.dataset.state).toBe("flip");
    expect(app?.audioPlayed.length).toBeGreaterThan(0);
  });

  it("flips on a second tap in the air, and a head touching down scores for the rival", async () => {
    await play("friend");
    press("cc-jump-p1");
    await run(14);
    press("cc-jump-p1");
    await run(10);
    expect(Math.abs(num("cc-car-own-p1", "angle"))).toBeGreaterThan(0.3);
    for (let i = 0; i < 30 && q("cc-p1")?.dataset.frozen !== "true"; i += 1) await run(10);
    expect(q("cc-p1")?.dataset.frozen).toBe("true");
    expect(num("cc-p1", "hitsRival")).toBe(1);
    expect(num("cc-p2", "hitsMine")).toBe(1);
    expect(q("cc-pips-rival-p1")?.querySelectorAll(".cc__pip--on")).toHaveLength(1);
    expect(q("cc-pips-mine-p2")?.querySelectorAll(".cc__pip--on")).toHaveLength(1);
    expect(q("cc-flash-p1")).not.toBeNull();
    expect(q("cc-burst-p1-own")).not.toBeNull();
    expect(q("cc-burst-p2-rival")).not.toBeNull();
    expect(q("cc-caption-p1")?.textContent).toBe("Head hit!");
    await run(70);
    expect(q("cc-p1")?.dataset.frozen).toBe("false");
    expect(q("cc-burst-p1-own")).toBeNull();
    expect(carX("p1", "own")).toBeCloseTo(30, 0);
    expect(num("cc-p1", "hitsRival")).toBe(1);
  });

  it("drives the top seat's own car along its own frame while seat 1 sits still", async () => {
    await play("friend", null, false, 4);
    const rivalStart = carX("p1", "rival");
    press("cc-drive-p2");
    await run(30);
    expect(carX("p2", "own")).toBeGreaterThan(35);
    // In the bottom seat's picture that car is the rival, driving toward it from the right.
    expect(carX("p1", "rival")).toBeLessThan(rivalStart - 5);
    expect(carX("p1", "own")).toBeCloseTo(30, 0);
  });
});

describe("car clash view: vs Bot", () => {
  it.each([1, 2, 3] as const)("leaves the top seat to a level %i bot", async (level) => {
    await play("bot", level);
    expect(q("cc-drive-p2")?.hasAttribute("disabled")).toBe(true);
    expect(q("cc-jump-p2")?.hasAttribute("disabled")).toBe(true);
    expect(q("cc-caption-p2")?.textContent).toBe("Bot drives here");
    const start = carX("p2", "own");
    await run(300);
    expect(carX("p2", "own")).not.toBeCloseTo(start, 0);
  });

  it("still lets the human seat drive and jump", async () => {
    await play("bot", 1, false, 4);
    press("cc-drive-p1", 1);
    press("cc-jump-p1", 2);
    await run(8);
    expect(carY("p1", "own")).toBeGreaterThan(7);
    expect(isOn("p1")).toBe("true");
  });
});

describe("car clash view: reduced motion", () => {
  it("plays the same arena without exhaust smoke, drifting waves or a pop-in burst", async () => {
    await play("friend", null, true, 4);
    expect(q("cc-p1")?.dataset.reduced).toBe("true");
    const wave = () => app?.host.querySelector("[data-testid='cc-p1'] .cc-wave")?.getAttribute("d");
    const first = wave();
    press("cc-drive-p1");
    await run(40);
    expect(carX("p1", "own")).toBeGreaterThan(35);
    expect(q("cc-car-own-p1-smoke")).toBeNull();
    expect(wave()).toBe(first);
  });

  it("drifts the waves when motion is allowed", async () => {
    await play("friend");
    const wave = () => app?.host.querySelector("[data-testid='cc-p1'] .cc-wave")?.getAttribute("d");
    const first = wave();
    await run(40);
    expect(wave()).not.toBe(first);
  });
});
