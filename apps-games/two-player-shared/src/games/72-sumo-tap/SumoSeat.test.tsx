import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import { labelFor, powerShare, RING, wrestlerY } from "./ring";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const tap = (seat: "p1" | "p2", id = 1): void => {
  for (const type of ["pointerdown", "pointerup"]) {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: 9,
        clientY: 9,
      }),
    );
  }
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(72, "RT", {
    slug: "sumo-tap",
    name: "Sumo Tap",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "sumo-tap", mode, level, seed: 3 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

/** Taps `count` times, two steps apart so every tap passes the 30 taps/s cap. */
const mash = async (seat: "p1" | "p2", count: number): Promise<void> => {
  for (let i = 0; i < count; i += 1) {
    tap(seat);
    app?.frames(2);
  }
  await settle();
};

const lead = (seat: "p1" | "p2"): number => Number(q(`sumo-${seat}`)?.dataset.lead);

describe("sumo tap view: ring maths", () => {
  it("puts the pair on the centre mark at lead 0 and the loser outside at the edge", () => {
    const even = wrestlerY({ lead: 0, edge: 400 });
    expect(even.slide).toBe(0);
    expect(even.mine).toBeGreaterThan(RING.y);
    expect(even.rival).toBeLessThan(RING.y);
    const won = wrestlerY({ lead: 400, edge: 400 });
    expect(won.rival).toBeLessThan(RING.y - RING.r);
    const lost = wrestlerY({ lead: -400, edge: 400 });
    expect(lost.mine).toBeGreaterThan(RING.y + RING.r);
    expect(wrestlerY({ lead: 9999, edge: 400 }).slide).toBe(1);
  });

  it("scales power bars to the 15 tap window and words the result", () => {
    expect(powerShare(0)).toBe(0);
    expect(powerShare(15)).toBe(1);
    expect(powerShare(40)).toBe(1);
    const view = {
      you: "p1",
      tick: 0,
      lead: 0,
      edge: 400,
      power: { p1: 0, p2: 0 },
      taps: { p1: 0, p2: 0 },
      ready: true,
      winner: null,
    } as const;
    expect(labelFor(view, "playing", false).text).toBe("Tap anywhere!");
    expect(labelFor(view, "playing", true).text).toBe("Bot taps here");
    expect(labelFor({ ...view, winner: "p1" }, "round-end", false).tone).toBe("won");
    expect(labelFor({ ...view, winner: "p2" }, "round-end", false).tone).toBe("lost");
  });
});

describe("sumo tap view: vs Friend", () => {
  it("shows the ring in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("sumo-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='sumo-p2']"),
    ).not.toBeNull();
    expect(q("sumo-wrestler-me-p2")).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("sumo-label-p1")?.textContent).toBe("Tap anywhere!");
  });

  it("pushes the rival back in each seat's own frame", async () => {
    await play("friend");
    await mash("p1", 6);
    expect(q("sumo-taps-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("6");
    expect(q("sumo-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("6");
    expect(lead("p1")).toBeGreaterThan(0);
    expect(lead("p2")).toBe(-lead("p1"));
    expect(Number(q("sumo-power-mine-p1")?.dataset.power)).toBeGreaterThan(0);
    expect(q("sumo-power-rival-p2")?.dataset.power).toBe(q("sumo-power-mine-p1")?.dataset.power);
    const ahead = lead("p1");
    await mash("p2", 14);
    expect(lead("p1")).toBeLessThan(ahead);
    expect(lead("p2")).toBe(-lead("p1"));
  });

  it("counts two fingers of one seat and drops taps over the cap", async () => {
    await play("friend");
    tap("p1", 1);
    tap("p1", 2);
    await settle();
    expect(q("sumo-taps-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    app?.frames(2);
    tap("p1", 3);
    await settle();
    expect(q("sumo-taps-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("2");
  });

  it("ends the bout when a wrestler is pushed out and shows the result", async () => {
    await play("friend");
    for (let i = 0; i < 80 && q("match")?.dataset.phase === "playing"; i += 1) {
      tap("p1");
      app?.frames(2);
      await settle();
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("sumo-p1")?.dataset.state).toBe("won");
    expect(q("sumo-p2")?.dataset.state).toBe("lost");
    expect(q("sumo-wrestler-rival-p1")?.dataset.out).toBe("true");
    expect(q("sumo-wrestler-me-p2")?.dataset.out).toBe("true");
    expect(q("sumo-label-p1")?.textContent).toBe("Shoved them out!");
    expect(q("sumo-puff")).not.toBeNull();
    const before = q("sumo-taps-p1")?.querySelector(".duo-hud__value")?.textContent;
    tap("p1", 5);
    await settle();
    expect(q("sumo-taps-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(before);
  });

  it("plays the tap sound for accepted taps only", async () => {
    await play("friend");
    tap("p1");
    tap("p1", 2);
    await settle();
    expect(app?.audioPlayed.filter((id) => id === "tap")).toHaveLength(1);
  });
});

describe("sumo tap view: vs Bot", () => {
  it("leaves the top seat to the bot, which taps through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("sumo-label-p2")?.textContent).toBe("Bot taps here");
    for (let i = 0; i < 20; i += 1) {
      app?.frames(6);
      await settle();
    }
    expect(
      Number(q("sumo-taps-p2")?.querySelector(".duo-hud__value")?.textContent),
    ).toBeGreaterThan(0);
    expect(lead("p2")).toBeGreaterThan(0);
    expect(lead("p1")).toBeLessThan(0);
  });

  it("lets a steady human out-tap the easy bot", async () => {
    await play("bot", 1);
    for (let i = 0; i < 400 && q("match")?.dataset.phase === "playing"; i += 1) {
      tap("p1");
      app?.frames(2);
      await settle();
    }
    expect(q("sumo-p1")?.dataset.state).toBe("won");
  });
});

describe("sumo tap view: reduced motion", () => {
  it("counts taps without the tap-disc pulse", async () => {
    await play("friend", null, { reduced: true });
    tap("p1");
    await settle();
    expect(q("sumo-taps-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(q("sumo-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector("[data-testid='sumo-disc-p1'].sm-disc--still")).not.toBeNull();
  });
});
