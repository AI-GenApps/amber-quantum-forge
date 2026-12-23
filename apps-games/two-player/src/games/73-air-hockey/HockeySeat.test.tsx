import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const REGION = { width: 390, height: 380 };

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: "p1" | "p2"): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

const touch = (
  seat: "p1" | "p2",
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  x: number,
  y: number,
): void => {
  sizeZone(seat).dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};

const paddleAt = (testId: string): { x: number; y: number } => {
  const match = /translate\(([-\d.e]+) ([-\d.e]+)\)/.exec(
    q(testId)?.getAttribute("transform") ?? "",
  );
  if (!match) throw new Error(`no transform on ${testId}`);
  return { x: Number(match[1]), y: Number(match[2]) };
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null): Promise<Harness> => {
  const entry = makeEntry(73, "RP", {
    slug: "air-hockey",
    name: "Air Hockey",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry] });
  app.services.router.push("play", { slug: "air-hockey", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

describe("Air Hockey view", () => {
  it("draws the rink in both seats, the top seat turned half a turn (friend)", async () => {
    await play("friend");
    expect(q("hockey-p1")).not.toBeNull();
    expect(q("hockey-p2")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='hockey-p2']"),
    ).not.toBeNull();
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    // Each seat sees its own paddle low on the rink and the rival's high up.
    expect(paddleAt("paddle-own-p1").y).toBeGreaterThan(95);
    expect(paddleAt("paddle-own-p2").y).toBeGreaterThan(95);
    expect(paddleAt("paddle-rival-p1").y).toBeLessThan(95);
    expect(q("puck")).not.toBeNull();
  });

  it("moves each seat's paddle with its own finger, two fingers at once", async () => {
    const harness = await play("friend");
    const homeP1 = paddleAt("paddle-own-p1");
    const homeP2 = paddleAt("paddle-own-p2");
    expect(q("hint-p1")?.textContent).toBe("Drag your paddle");
    touch("p1", "pointerdown", 1, 80, 300);
    touch("p2", "pointerdown", 2, 90, 300);
    harness.frames(40);
    await settle();
    const p1 = paddleAt("paddle-own-p1");
    const p2 = paddleAt("paddle-own-p2");
    expect(p1.x).toBeLessThan(homeP1.x - 10);
    expect(p2.x).toBeGreaterThan(homeP2.x + 10);
    expect(q("paddle-own-p1")?.getAttribute("data-held")).toBe("true");
    // Seat 1 sees seat 2's paddle where seat 2 put it, turned into seat 1's frame.
    expect(paddleAt("paddle-rival-p1").x).toBeLessThan(50);
    touch("p1", "pointerup", 1, 80, 300);
    await settle();
    expect(q("paddle-own-p1")?.getAttribute("data-held")).toBe("false");
    // The hint does not come back over the live rink once the player has dragged.
    expect(q("hint-p1")?.textContent).toBe("");
  });

  it("ignores a second finger in the same half", async () => {
    const harness = await play("friend");
    touch("p1", "pointerdown", 1, 80, 300);
    touch("p1", "pointerdown", 2, 350, 300);
    touch("p1", "pointermove", 2, 360, 310);
    harness.frames(60);
    await settle();
    expect(paddleAt("paddle-own-p1").x).toBeLessThan(50);
  });

  it("plays against the bot: the bot seat takes no touches and the bot's paddle moves", async () => {
    const harness = await play("bot", 3);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("hint-p2")?.textContent).toBe("Bot");
    const before = paddleAt("paddle-rival-p1");
    touch("p1", "pointerdown", 1, 60, 220);
    harness.frames(240);
    await settle();
    const after = paddleAt("paddle-rival-p1");
    expect(paddleAt("paddle-own-p1").x).toBeLessThan(50);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(0);
  });

  it("keeps the trail out of the drawing when motion is reduced", async () => {
    app = await mountApp({
      sandbox: [makeEntry(73, "RP", { slug: "air-hockey", load: async () => ({ game }) })],
      systemReducedMotion: () => true,
    });
    app.services.router.push("play", { slug: "air-hockey", mode: "friend", level: null, seed: 5 });
    await settle();
    await settle();
    expect(q("hockey-p1")?.getAttribute("data-reduced")).toBe("true");
  });
});
