import {
  type FlipView,
  HOP_TICKS,
  MAT_W,
  RECOVER_TICKS,
} from "@web-games/two-player-core/games/66-flip-wrestle";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  captionFor,
  drawnLean,
  frameFor,
  hopLift,
  hopProgress,
  hopTumble,
  pipsOf,
  recoveredBy,
  sinceLanding,
  tooTilted,
  toPixel,
  windStrength,
} from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const BOX = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const inSeat = (seat: Seat, id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;

const tap = (seat: Seat, id = 1): void => {
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: 100,
      clientY: 100,
    }),
  );
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent("pointerup", {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: 100,
      clientY: 100,
    }),
  );
};
const fig = (seat: Seat, who: "own" | "rival") => {
  const el = inSeat(seat, `fw-fig-${who}-${seat}`);
  return {
    x: Number(el?.dataset.x),
    lean: Number(el?.dataset.lean),
    hop: Number(el?.dataset.hop),
    recover: Number(el?.dataset.recover),
    down: el?.dataset.down ?? "",
  };
};
const caption = (seat: Seat): string | undefined | null =>
  inSeat(seat, `fw-caption-${seat}`)?.textContent;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(66, "RP", {
    slug: "flip-wrestle",
    name: "Flip Wrestle",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "flip-wrestle", mode, level, seed: 5 });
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

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

describe("Flip Wrestle view: maths", () => {
  it("fits the mat to the width and puts the ground line below the middle", () => {
    const frame = frameFor(BOX);
    expect(frame.scale).toBeCloseTo(390 / 140, 5);
    expect(frame.top).toBeLessThan(0);
    const ground = toPixel(frame, 0, 0);
    expect(ground.x).toBeCloseTo(10 * frame.scale, 5);
    expect(ground.y).toBeGreaterThan(190);
    expect(toPixel(frame, 0, 10).y).toBeLessThan(ground.y);
    expect(frameFor({ width: 0, height: 0 }).scale).toBeGreaterThan(0);
  });

  it("turns the hop into a lift and one forward tumble that ends upright", () => {
    expect(hopProgress(0)).toBe(0);
    expect(hopProgress(HOP_TICKS)).toBe(0);
    expect(hopProgress(1)).toBeCloseTo(1 - 1 / HOP_TICKS, 5);
    expect(hopLift(0)).toBe(0);
    expect(hopLift(Math.ceil(HOP_TICKS / 2))).toBeGreaterThan(11);
    expect(hopLift(Math.ceil(HOP_TICKS / 2), 5)).toBeLessThanOrEqual(5);
    expect(hopTumble(0)).toBe(0);
    expect(hopTumble(1)).toBeGreaterThan(350);
    expect(hopTumble(1)).toBeLessThanOrEqual(360);
  });

  it("measures the landing recovery, the dust and the lean", () => {
    expect(recoveredBy(0)).toBe(1);
    expect(recoveredBy(RECOVER_TICKS)).toBe(0);
    expect(recoveredBy(RECOVER_TICKS / 2)).toBeCloseTo(0.5, 5);
    expect(sinceLanding(0, RECOVER_TICKS)).toBe(0);
    expect(sinceLanding(0, 2)).toBeNull();
    expect(sinceLanding(5, RECOVER_TICKS)).toBeNull();
    expect(drawnLean(130)).toBe(100);
    expect(drawnLean(-130)).toBe(-100);
    expect(tooTilted(60)).toBe(true);
    expect(tooTilted(-61)).toBe(true);
    expect(tooTilted(59)).toBe(false);
    expect(pipsOf(2)).toEqual([true, true, false]);
    expect([windStrength("none"), windStrength("light"), windStrength("strong")]).toEqual([
      0, 1, 2,
    ]);
  });

  it("words the line under the mat for each way a round ends and for play", () => {
    const wrestler = { x: 40, lean: 0, hop: 0, recover: 0, down: null, free: true };
    const view = (patch: Partial<FlipView>): FlipView =>
      ({
        you: "p1",
        tick: 0,
        me: wrestler,
        rival: { ...wrestler, x: 80 },
        wind: { level: "none", dir: 1 },
        windRate: 0,
        mat: { left: 0, right: MAT_W },
        result: null,
        ...patch,
      }) as FlipView;
    const rivalDown = (down: "fall" | "head" | "drop") =>
      view({ result: "p1", rival: { ...wrestler, down, free: false } });
    expect(captionFor(rivalDown("fall"), "p1", "round-end", false).text).toBe("They tipped over");
    expect(captionFor(rivalDown("head"), "p1", "round-end", false).text).toBe(
      "They landed on their head",
    );
    expect(captionFor(rivalDown("drop"), "p1", "round-end", false)).toEqual({
      text: "Pushed off the mat",
      tone: "go",
    });
    const meDown = (down: "fall" | "head" | "drop") =>
      view({ result: "p2", me: { ...wrestler, down, free: false } });
    expect(captionFor(meDown("fall"), "p1", "round-end", false).text).toBe("You tipped over");
    expect(captionFor(meDown("head"), "p1", "round-end", false).text).toBe(
      "You landed on your head",
    );
    expect(captionFor(meDown("drop"), "p1", "round-end", false).tone).toBe("warn");
    expect(captionFor(view({ result: "draw" }), "p1", "round-end", false).text).toBe(
      "Both fell: no point",
    );
    expect(captionFor(view({}), "p1", "countdown", false).text).toBe("Get ready");
    expect(captionFor(view({}), "p1", "playing", true).text).toBe("Bot hops here");
    expect(captionFor(view({}), "p1", "playing", false).text).toBe("Tap anywhere to hop");
    expect(captionFor(view({ me: { ...wrestler, hop: 9 } }), "p1", "playing", false).text).toBe(
      "Hop!",
    );
    expect(captionFor(view({ me: { ...wrestler, recover: 9 } }), "p1", "playing", false).text).toBe(
      "Landing",
    );
    expect(captionFor(view({ me: { ...wrestler, lean: 62 } }), "p1", "playing", false).tone).toBe(
      "warn",
    );
  });
});

describe("Flip Wrestle view: vs Friend", () => {
  it("draws the mat side on in both seats, each wrestler on the left facing right", async () => {
    await play("friend");
    expect(q("fw-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='fw-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    for (const seat of ["p1", "p2"] as const) {
      expect(fig(seat, "own").x).toBeCloseTo(40, 1);
      expect(fig(seat, "rival").x).toBeCloseTo(80, 1);
      expect(inSeat(seat, "mat")?.dataset.left).toBe("0.0");
      expect(inSeat(seat, "mat")?.dataset.right).toBe("120.0");
      expect(inSeat(seat, "hop-ring")?.dataset.ready).toBe("true");
      expect(caption(seat)).toBe("Tap anywhere to hop");
      expect(inSeat(seat, `fw-pips-mine-${seat}`)?.children).toHaveLength(3);
    }
    // the wind blows along the mat: each seat sees it in its own frame, so the arrows oppose
    const a = inSeat("p1", "fw-wind-p1");
    const b = inSeat("p2", "fw-wind-p2");
    expect(a?.dataset.level).toBe(b?.dataset.level);
    expect(Number(a?.dataset.dir)).toBe(0 - Number(b?.dataset.dir));
  });

  it("hops toward the rival on a tap, shows it in both pictures and ignores taps in the air", async () => {
    await play("friend");
    const start = fig("p1", "own");
    tap("p1");
    await run(6);
    const air = fig("p1", "own");
    expect(air.hop).toBeGreaterThan(0);
    expect(air.hop).toBeLessThan(HOP_TICKS);
    expect(inSeat("p1", "hop-ring")?.dataset.ready).toBe("false");
    expect(caption("p1")).toBe("Hop!");
    // the rival's picture shows the same hop on its copy of this wrestler
    expect(fig("p2", "rival").hop).toBe(air.hop);
    tap("p1", 2);
    await run(1);
    expect(fig("p1", "own").hop).toBe(air.hop - 1);
    await run(HOP_TICKS);
    const landed = fig("p1", "own");
    expect(landed.x).toBeGreaterThan(start.x + 10);
    expect(landed.hop).toBe(0);
    expect(landed.recover).toBeGreaterThan(0);
    expect(app?.audioPlayed).toContain("tap");
    expect(fig("p2", "rival").x).toBeCloseTo(120 - landed.x, 0);
    // after the recovery a tap hops again
    await run(RECOVER_TICKS + 2);
    expect(inSeat("p1", "hop-ring")?.dataset.ready).toBe("true");
    expect(fig("p1", "own").recover).toBe(0);
  });

  it("lets both seats hop in the same step, the top seat through its turned zone", async () => {
    await play("friend");
    tap("p1");
    tap("p2", 2);
    await run(6);
    expect(fig("p1", "own").hop).toBeGreaterThan(0);
    expect(fig("p2", "own").hop).toBeGreaterThan(0);
    expect(fig("p1", "rival").hop).toBe(fig("p2", "own").hop);
    await run(HOP_TICKS + 4);
    expect(fig("p1", "own").x).toBeGreaterThan(40);
    expect(fig("p2", "own").x).toBeGreaterThan(40);
  });

  it("shows a landing's dust and shoves the rival over until the round ends", async () => {
    await play("friend");
    tap("p1");
    await run(HOP_TICKS + 1);
    expect(inSeat("p1", "puff")).not.toBeNull();
    let rounds = 0;
    for (let i = 0; i < 30 && q("fw-p1")?.dataset.result === ""; i += 1) {
      tap("p1", 10 + i);
      await run(HOP_TICKS + RECOVER_TICKS + 2);
      rounds += 1;
    }
    // an idle rival is shoved over by the hopper
    expect(q("fw-p1")?.dataset.result).toBe("p1");
    expect(q("fw-p2")?.dataset.result).toBe("p1");
    expect(rounds).toBeGreaterThan(1);
    expect(caption("p1")).toMatch(/^(They|Pushed)/);
    expect(caption("p2")).toMatch(/^You/);
    expect(inSeat("p1", "fw-fig-rival-p1")?.dataset.down).not.toBe("");
  });
});

describe("Flip Wrestle view: vs Bot", () => {
  it.each([1, 2, 3] as const)("leaves the top seat to a level %i bot that hops", async (level) => {
    await play("bot", level);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(caption("p2")).toBe("Bot hops here");
    let hopped = false;
    for (let i = 0; i < 80 && !hopped; i += 1) {
      await run(6);
      hopped = fig("p1", "rival").hop > 0 || fig("p1", "rival").x !== 80;
    }
    expect(hopped).toBe(true);
    tap("p2", 9);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });

  it("still lets the human seat hop", async () => {
    await play("bot", 1);
    tap("p1");
    await run(6);
    expect(fig("p1", "own").hop).toBeGreaterThan(0);
  });
});

describe("Flip Wrestle view: reduced motion", () => {
  const tumbling = (seat: Seat): boolean =>
    [
      ...(app?.host.querySelectorAll(
        `[data-seat='${seat}'] [data-testid='fw-fig-own-${seat}'] g`,
      ) ?? []),
    ].some((g) => (g.getAttribute("transform") ?? "").includes("0 -15)"));

  it("hops without the tumble, the dust or the drifting wind streaks", async () => {
    await play("friend", null, true);
    expect(q("fw-p1")?.dataset.reduced).toBe("true");
    tap("p1");
    await run(10);
    expect(fig("p1", "own").hop).toBeGreaterThan(0);
    expect(tumbling("p1")).toBe(false);
    await run(HOP_TICKS);
    expect(inSeat("p1", "puff")).toBeNull();
    const streak = () => inSeat("p1", "wind-streaks")?.querySelector("line")?.getAttribute("x1");
    const before = streak();
    await run(40);
    expect(streak()).toBe(before);
  });

  it("tumbles in the air and puffs dust on landing when motion is allowed", async () => {
    await play("friend");
    tap("p1");
    await run(10);
    expect(tumbling("p1")).toBe(true);
    await run(HOP_TICKS - 8);
    expect(inSeat("p1", "puff")).not.toBeNull();
  });
});
