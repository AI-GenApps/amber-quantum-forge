import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import { equaliser, latestWord, noteY, padTone, stageFrame } from "./stage";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] =>
  Array.from(app?.host.querySelectorAll<HTMLElement>(selector) ?? []);

const press = (seat: Seat, id: number, clientX: number): void => {
  const zone = q(`zone-${seat}`);
  const init = { bubbles: true, cancelable: true, pointerId: id, clientX, clientY: 9 };
  zone?.dispatchEvent(new PointerEvent("pointerdown", init));
  zone?.dispatchEvent(new PointerEvent("pointerup", init));
};
// happy-dom has no layout, so the seat box is 0 wide and the top seat's point is mirrored to -x.
// The seat frame is the 390 wide fallback: x 50 is the seat's own left pad, x 340 its right pad.
const tap = (seat: Seat, lane: 0 | 1, id = 1): void => {
  const x = lane === 0 ? 50 : 340;
  press(seat, id, seat === "p1" ? x : -x);
};

const points = (seat: Seat): number =>
  Number(q(`beat-points-${seat}`)?.querySelector(".duo-hud__value")?.textContent);
const tickOf = (seat: Seat): number => Number(q(`beat-${seat}`)?.dataset.tick);
const notes = (seat: Seat): HTMLElement[] => all(`[data-testid^='beat-note-${seat}-']`);

/** Boots the game and stops on the first step after the countdown. */
const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(109, "RT", {
    slug: "beat-match",
    name: "Beat Match",
    minTouchPoints: 4,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "beat-match", mode, level, seed: 5 });
  await settle();
  await settle();
  for (let i = 0; i < 400 && q("match")?.dataset.phase !== "playing"; i += 1) {
    app.frames(1);
    if (i % 20 === 0) await settle();
  }
  await settle();
  return app;
};

/** Runs steps until the nearest note of the seat is `eta` steps from its beat. */
const runUntilNote = async (seat: Seat, eta: number): Promise<void> => {
  for (let i = 0; i < 600; i += 1) {
    const eta0 = Math.min(...notes(seat).map((n) => Number(n.dataset.eta)));
    if (eta0 <= eta) return;
    app?.frames(eta0 - eta > 12 ? 8 : 1);
    await settle();
  }
  throw new Error("no note arrived");
};

describe("Beat Match view: stage maths", () => {
  it("keeps both pads at least 120 points square and inside the seat", () => {
    for (const size of [
      { width: 390, height: 394 },
      { width: 360, height: 300 },
      { width: 430, height: 420 },
    ]) {
      const stage = stageFrame(size);
      expect(stage.padSize).toBeGreaterThanOrEqual(120);
      expect(stage.laneX[1] - stage.laneX[0]).toBeGreaterThanOrEqual(stage.padSize);
      expect(stage.padTop + stage.padSize).toBeLessThanOrEqual(stage.height);
    }
  });

  it("brings a note from the far edge to the pad centre on the beat", () => {
    const stage = stageFrame({ width: 390, height: 394 });
    expect(noteY(stage, 96)).toBe(stage.startY);
    expect(noteY(stage, 0)).toBeCloseTo(stage.hitY, 5);
    expect(noteY(stage, 48)).toBeGreaterThan(stage.startY);
    expect(noteY(stage, 48)).toBeLessThan(stage.hitY);
  });

  it("tones a pad by its lock and its fresh judgement only", () => {
    const flash = (judgement: "perfect" | "good" | "miss", tick: number) => ({ judgement, tick });
    expect(padTone(0, null, 10)).toBe("idle");
    expect(padTone(5, flash("perfect", 10), 10)).toBe("locked");
    expect(padTone(0, flash("perfect", 10), 12)).toBe("perfect");
    expect(padTone(0, flash("good", 10), 12)).toBe("good");
    expect(padTone(0, flash("miss", 10), 12)).toBe("bad");
    expect(padTone(0, flash("perfect", 10), 100)).toBe("idle");
  });

  it("shows the newest judgement as a word, and stills the equaliser when motion is reduced", () => {
    const lane = { lockedFor: 0, flash: null };
    const base = {
      you: "p1" as const,
      tick: 50,
      endTick: 500,
      notes: [],
      streak: 0,
      points: { p1: 0, p2: 0 },
      result: null,
    };
    expect(latestWord({ ...base, lanes: [lane, lane] })).toBeNull();
    const word = latestWord({
      ...base,
      lanes: [{ lockedFor: 0, flash: { judgement: "good", tick: 45 } }, lane],
    });
    expect(word?.text).toBe("Good");
    expect(equaliser(30, 10, true)).toEqual(equaliser(30, 99, true));
    expect(equaliser(30, 10, false)).not.toEqual(equaliser(30, 40, false));
  });
});

describe("Beat Match view: vs Friend", () => {
  it("draws a stage, two pads and a dancer in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='beat-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`beat-pad-${seat}-0`)).not.toBeNull();
      expect(q(`beat-pad-${seat}-1`)).not.toBeNull();
      expect(q(`beat-dancer-${seat}`)).not.toBeNull();
      expect(q(`beat-label-${seat}`)?.textContent).toBe("Tap the pads on the beat");
    }
    expect(q("zone-p2")?.dataset.disabled).toBeUndefined();
  });

  it("scores a perfect tap on the arriving note for the seat that tapped, and not for the other", async () => {
    await play("friend");
    await runUntilNote("p1", 0);
    const lane = Number(notes("p1")[0]?.dataset.lane) as 0 | 1;
    expect(points("p1")).toBe(0);
    tap("p1", lane);
    app?.frames(2);
    await settle();
    expect(points("p1")).toBe(2);
    expect(q(`beat-word-p1`)?.textContent).toBe("Perfect");
    expect(q(`beat-pad-p1-${lane}`)?.dataset.tone).toBe("perfect");
    expect(points("p2")).toBe(0);
    expect(app?.audioPlayed).toContain("score");
  });

  it("locks a pad after a tap with no note and takes a point from nobody below zero", async () => {
    await play("friend");
    tap("p2", 0);
    app?.frames(2);
    await settle();
    expect(q("beat-pad-p2-0")?.dataset.tone).toBe("locked");
    expect(q("beat-pad-p2-1")?.dataset.tone).toBe("idle");
    expect(points("p2")).toBe(0);
    expect(app?.audioPlayed).toContain("miss");
  });

  it("takes two fingers at once for a double note, one on each pad", async () => {
    await play("friend");
    tap("p1", 0, 1);
    tap("p1", 1, 2);
    app?.frames(2);
    await settle();
    expect(q("beat-pad-p1-0")?.dataset.tone).toBe("locked");
    expect(q("beat-pad-p1-1")?.dataset.tone).toBe("locked");
  });

  it("moves the song on by the core's clock in both seats", async () => {
    await play("friend");
    const before = tickOf("p1");
    app?.frames(30);
    await settle();
    expect(tickOf("p1")).toBeGreaterThan(before + 20);
    expect(tickOf("p2")).toBe(tickOf("p1"));
  });
});

describe("Beat Match view: vs Bot", () => {
  it("leaves the top seat to the bot, which taps its own pads through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("beat-label-p2")?.textContent).toBe("Bot plays here");
    for (let i = 0; i < 60 && points("p2") === 0; i += 1) {
      app?.frames(12);
      await settle();
    }
    expect(points("p2")).toBeGreaterThan(0);
    expect(points("p1")).toBe(0);
  });

  it("lets the player tap against the bot", async () => {
    await play("bot", 1);
    await runUntilNote("p1", 0);
    tap("p1", Number(notes("p1")[0]?.dataset.lane) as 0 | 1);
    app?.frames(2);
    await settle();
    expect(points("p1")).toBeGreaterThan(0);
  });
});

describe("Beat Match view: reduced motion", () => {
  it("still plays, with a still dancer and equaliser", async () => {
    await play("friend", null, true);
    expect(q("beat-p1")?.dataset.reduced).toBe("true");
    const bars = () => all("[data-testid='beat-eq-p1'] rect").map((r) => r.getAttribute("y"));
    const before = bars();
    app?.frames(10);
    await settle();
    expect(bars()).toEqual(before);
    await runUntilNote("p1", 0);
    tap("p1", Number(notes("p1")[0]?.dataset.lane) as 0 | 1);
    app?.frames(2);
    await settle();
    expect(points("p1")).toBeGreaterThan(0);
  });
});
