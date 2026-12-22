import { hitScore, MAX_ANGLE } from "@web-games/two-player-core/games/59-hammer-strike";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  angleForScore,
  band,
  fitStage,
  MALLET_RAISED,
  MALLET_STRUCK,
  malletAngle,
  polar,
  RADIUS,
  STAGE,
  slicePath,
  sliceScore,
} from "./dial";
import { Bell } from "./HammerArt";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const touch = (seat: Seat, id = 1, type: "pointerdown" | "pointerup" = "pointerdown"): void => {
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
const strike = (seat: Seat, id = 1): void => {
  touch(seat, id, "pointerdown");
  touch(seat, id, "pointerup");
};

const needle = (seat: Seat): number =>
  Number(
    q(`hammer-${seat}`)?.querySelector("[data-testid='hammer-needle']")?.getAttribute("data-angle"),
  );
const text = (id: string): string | null => q(id)?.textContent ?? null;

/** Boots the game and stops on the first step after the countdown. */
const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(59, "RT", {
    slug: "hammer-strike",
    name: "Hammer Strike",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "hammer-strike", mode, level, seed: 11 });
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

describe("Hammer Strike view: dial maths", () => {
  it("reads the same score off the scale as the core gives for a needle angle", () => {
    for (const score of [0, 10, 40, 70, 90, 100]) {
      expect(hitScore(angleForScore(score))).toBe(score);
    }
    expect(angleForScore(100)).toBe(0);
    expect(angleForScore(0)).toBe(MAX_ANGLE);
  });

  it("puts the needle tip straight above the pivot at 0 degrees and to the right at +60", () => {
    const up = polar(0, RADIUS);
    expect(up.x).toBeCloseTo(STAGE.width / 2);
    expect(up.y).toBeLessThan(polar(60, RADIUS).y);
    expect(polar(60, RADIUS).x).toBeGreaterThan(up.x);
    expect(polar(-60, RADIUS).x).toBeLessThan(up.x);
  });

  it("warms the bands toward the centre line and draws 20 closed wedges", () => {
    expect(sliceScore(9)).toBeGreaterThan(sliceScore(0));
    expect(sliceScore(9)).toBe(sliceScore(10));
    expect(band(100)).toBe(5);
    expect(band(0)).toBe(1);
    expect(slicePath(3).endsWith("Z")).toBe(true);
  });

  it("swings the mallet from raised to the pivot box, at once when motion is reduced", () => {
    expect(malletAngle(null, false)).toBe(MALLET_RAISED);
    expect(malletAngle(0, false)).toBe(MALLET_RAISED);
    expect(malletAngle(99, false)).toBe(MALLET_STRUCK);
    expect(malletAngle(0, true)).toBe(MALLET_STRUCK);
    expect(malletAngle(4, false)).toBeLessThan(MALLET_RAISED);
    expect(malletAngle(4, false)).toBeGreaterThan(MALLET_STRUCK);
  });

  it("scales the stage to fit a seat and centres it", () => {
    const wide = fitStage({ width: 800, height: 350 });
    expect(wide.scale).toBe(1);
    expect(wide.left).toBe(200);
    const small = fitStage({ width: 200, height: 1000 });
    expect(small.scale).toBe(0.5);
    expect(small.top).toBeGreaterThan(0);
    expect(fitStage({ width: 0, height: 0 }).scale).toBeGreaterThan(0);
  });

  it("rings the bell only on request", () => {
    const host = document.createElement("div");
    render(
      <svg role="img" aria-label="bell">
        <Bell ringing={true} still={false} />
      </svg>,
      host,
    );
    expect(host.querySelector(".ham-bell--ring")).not.toBeNull();
    render(
      <svg role="img" aria-label="bell">
        <Bell ringing={true} still={true} />
      </svg>,
      host,
    );
    expect(host.querySelector(".ham-bell--ring")).toBeNull();
  });
});

describe("Hammer Strike view: vs Friend", () => {
  it("draws a scale and a needle in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='hammer-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`hammer-${seat}`)?.querySelectorAll(".ham-slice")).toHaveLength(20);
      expect(text(`hammer-swing-${seat}`)).toBe("Swing 1 of 3");
      expect(text(`hammer-label-${seat}`)).toBe("Tap to strike");
    }
    expect(Math.abs(needle("p1"))).toBeLessThanOrEqual(MAX_ANGLE);
    // The two needles start at different phases, so one seat cannot read the other's.
    expect(needle("p1")).not.toBeCloseTo(needle("p2"), 0);
    const before = needle("p1");
    app?.frames(10);
    await settle();
    expect(needle("p1")).not.toBe(before);
  });

  it("stops the needle where the seat tapped, shows its hit, and keeps the rival's hidden", async () => {
    await play("friend");
    strike("p1");
    app?.frames(1);
    await settle();
    const frozen = needle("p1");
    const hit = Number(text("hammer-hit-p1"));
    expect(hit).toBe(hitScore(frozen));
    app?.frames(8);
    await settle();
    expect(needle("p1")).toBe(frozen);
    expect(q("hammer-needle-p1")).toBeNull();
    expect(q("hammer-rival-hit-p1")).toBeNull();
    expect(q("hammer-rival-hit-p2")).toBeNull();
    expect(text("hammer-label-p1")).toBe("Struck! Waiting");
    expect(Number(q("hammer-mallet-p1")?.getAttribute("data-angle"))).toBeLessThan(MALLET_RAISED);
    expect(app?.audioPlayed).toContain(hit === 100 ? "score" : "hit");
    // The other seat's needle keeps moving.
    const p2 = needle("p2");
    app?.frames(5);
    await settle();
    expect(needle("p2")).not.toBe(p2);
  });

  it("ignores a second tap in the same swing, and a second finger", async () => {
    await play("friend");
    strike("p1", 1);
    app?.frames(1);
    await settle();
    const hit = text("hammer-hit-p1");
    touch("p1", 2, "pointerdown");
    touch("p1", 3, "pointerdown");
    app?.frames(3);
    await settle();
    expect(text("hammer-hit-p1")).toBe(hit);
    expect(app?.audioPlayed.filter((id) => id === "hit" || id === "score")).toHaveLength(1);
  });

  it("shows both hits once both seats struck, adds the totals, then starts swing 2", async () => {
    await play("friend");
    strike("p1");
    strike("p2", 2);
    app?.frames(2);
    await settle();
    const own = Number(text("hammer-hit-p1"));
    const rival = Number(text("hammer-rival-hit-p1"));
    expect(Number(text("hammer-rival-hit-p2"))).toBe(own);
    expect(Number(text("hammer-hit-p2"))).toBe(rival);
    expect(q("hammer-total-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(String(own));
    expect(q("hammer-rival-total-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(rival),
    );
    expect(q("hammer-p1")?.dataset.phase).toBe("result");
    app?.frames(90);
    await settle();
    expect(q("hammer-p1")?.dataset.swing).toBe("2");
    expect(text("hammer-swing-p1")).toBe("Swing 2 of 3");
    expect(q("hammer-hit-p1")).toBeNull();
    expect(Number(q("hammer-mallet-p1")?.getAttribute("data-angle"))).toBe(MALLET_RAISED);
  });

  it("fires an unstruck needle by itself after four seconds", async () => {
    await play("friend");
    app?.frames(250);
    await settle();
    expect(
      q("hammer-p1")?.dataset.phase === "result" || q("hammer-p1")?.dataset.swing === "2",
    ).toBe(true);
  });
});

describe("Hammer Strike view: vs Bot", () => {
  it("leaves the top seat to the bot, which strikes through the core without showing its hit", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(text("hammer-label-p2")).toBe("Bot strikes here");
    app?.frames(110);
    await settle();
    // The bot struck (and the swing waits for the player): its hit shows to itself only.
    expect(q("hammer-hit-p2")).not.toBeNull();
    expect(q("hammer-rival-hit-p1")).toBeNull();
    strike("p1");
    app?.frames(2);
    await settle();
    expect(q("hammer-rival-hit-p1")?.textContent).toBe(q("hammer-hit-p2")?.textContent);
  });

  it("lets the player strike against the bot", async () => {
    await play("bot", 1);
    strike("p1");
    app?.frames(1);
    await settle();
    expect(Number(text("hammer-hit-p1"))).toBeGreaterThanOrEqual(0);
  });
});

describe("Hammer Strike view: reduced motion", () => {
  it("still plays and drops the mallet at once", async () => {
    await play("friend", null, true);
    expect(q("hammer-p1")?.dataset.reduced).toBe("true");
    strike("p1");
    app?.frames(1);
    await settle();
    expect(Number(q("hammer-mallet-p1")?.getAttribute("data-angle"))).toBe(MALLET_STRUCK);
    expect(text("hammer-hit-p1")).not.toBeNull();
  });
});
