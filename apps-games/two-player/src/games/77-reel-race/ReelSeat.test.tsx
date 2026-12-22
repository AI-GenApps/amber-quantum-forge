import type { HookView, ReelView } from "@web-games/two-player-core/games/77-reel-race";
import { render } from "preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import { ANCHOR, along, labelOf, lineDegrees, linePath, toStage } from "./pond";
import { ReelSeat } from "./ReelSeat";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  document.body.querySelector<HTMLElement>(`[data-testid='${id}']`);

const tap = (seat: Seat, id = 1): void => {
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
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(77, "RT", {
    slug: "reel-race",
    name: "Reel Race",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "reel-race", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const data = (seat: Seat, key: string): string | undefined => q(`reel-${seat}`)?.dataset[key];

/** Runs short bursts of frames until the seat's line reaches one of the wanted phases. */
const untilPhase = async (seat: Seat, wanted: string[], burst = 3): Promise<string> => {
  for (let i = 0; i < 120; i += 1) {
    const phase = data(seat, "phase") ?? "";
    if (wanted.includes(phase)) return phase;
    app?.frames(burst);
    await settle();
  }
  throw new Error(`${seat} never reached ${wanted.join(" or ")}`);
};

const SEAT_PROPS = {
  seat: "p1" as Seat,
  phase: "playing" as const,
  mode: "friend" as const,
  isBot: false,
  scores: { p1: 0, p2: 0 },
  submit: () => true,
  size: { width: 390, height: 380 },
  feel: { emit: vi.fn(), particles: {} as never, shake: {} as never, setLayout: vi.fn() },
};

const hookView = (patch: Partial<HookView> = {}): HookView => ({
  phase: "aim",
  angle: 0,
  r: 0,
  x: 0,
  y: 0,
  reel: null,
  lockLeft: 0,
  ...patch,
});

const reelView = (hook: HookView, points = 0): ReelView => ({
  you: "p1",
  tick: 100,
  points: { p1: points, p2: 3 },
  ready: hook.phase === "aim" || hook.phase === "reel",
  swing: 0,
  fish: [{ id: 0, x: -60, y: 200, vx: 50, big: false }],
  jelly: [{ x: 80, y: 260, vx: 25 }],
  hook,
  result: null,
});

const mount = (view: ReelView, reducedMotion = false): HTMLElement => {
  const host = document.createElement("div");
  document.body.append(host);
  render(<ReelSeat {...SEAT_PROPS} view={view} reducedMotion={reducedMotion} />, host);
  return host;
};

describe("reel race view: pond maths", () => {
  it("maps the pond frame onto the stage with the rod at the bottom centre", () => {
    expect(toStage(0, 0)).toEqual(ANCHOR);
    expect(toStage(30, 100)).toEqual({ x: ANCHOR.x + 30, y: ANCHOR.y - 100 });
    const ahead = along(0, 50);
    expect(ahead.x).toBeCloseTo(ANCHOR.x);
    expect(ahead.y).toBeCloseTo(ANCHOR.y - 50);
    expect(along(Math.PI / 4, 50).x).toBeGreaterThan(ANCHOR.x);
    expect(lineDegrees(0)).toBeCloseTo(-90);
    expect(linePath(ahead).startsWith(`M${ANCHOR.x} ${ANCHOR.y} Q`)).toBe(true);
  });

  it("words the seat's state", () => {
    const view = reelView(hookView());
    expect(labelOf(view, "p1", "playing", false).text).toBe("Tap to cast");
    expect(labelOf(view, "p1", "playing", true).text).toBe("Bot fishes here");
    expect(labelOf({ ...view, result: "p1" }, "p1", "round-end", false).tone).toBe("won");
    expect(labelOf({ ...view, result: "p2" }, "p1", "round-end", false).tone).toBe("lost");
    expect(labelOf(reelView(hookView({ phase: "locked" })), "p1", "playing", false).text).toBe(
      "Zapped! Wait...",
    );
  });
});

describe("reel race view: drawn states", () => {
  it("shows the aim guide, then the line, the hooked fish and the reel meter", () => {
    const host = mount(reelView(hookView({ angle: 0.4 })));
    expect(host.querySelector("[data-testid='reel-aim']")?.getAttribute("data-angle")).toBe(
      "0.400",
    );
    expect(host.querySelectorAll("[data-testid='reel-fish']")).toHaveLength(1);
    expect(host.querySelectorAll("[data-testid='reel-jelly']")).toHaveLength(1);
    document.body.replaceChildren();
    const reeling = mount(
      reelView(
        hookView({
          phase: "reel",
          angle: 0.2,
          r: 200,
          x: 40,
          y: 196,
          reel: { big: true, pulls: 4, need: 16 },
        }),
      ),
    );
    expect(reeling.querySelector("[data-testid='reel-hooked']")).not.toBeNull();
    expect(reeling.querySelector("[data-testid='reel-aim']")).toBeNull();
    expect(
      reeling.querySelector("[data-testid='reel-meter-p1'] .rr-meter__fill")?.getAttribute("width"),
    ).toBe("31");
    expect(reeling.querySelector("[data-testid='reel-label-p1']")?.textContent).toBe(
      "Mash taps to reel in!",
    );
  });

  it("sparks and words a zap, and buzzes once when the line is zapped", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const zapped = reelView(hookView({ phase: "locked", lockLeft: 30 }));
    render(<ReelSeat {...SEAT_PROPS} view={reelView(hookView())} reducedMotion={false} />, host);
    render(<ReelSeat {...SEAT_PROPS} view={zapped} reducedMotion={false} />, host);
    await settle();
    expect(host.querySelector("[data-testid='reel-zap']")).not.toBeNull();
    expect(host.querySelector("[data-testid='reel-label-p1']")?.textContent).toBe(
      "Zapped! Wait...",
    );
    expect(SEAT_PROPS.feel.emit).toHaveBeenCalledWith("hit", expect.anything());
    document.body.replaceChildren();
    const calm = mount(zapped, true);
    expect(calm.querySelector("[data-testid='reel-zap']")).toBeNull();
    expect(calm.querySelector(".rr-mount")).not.toBeNull();
  });

  it("splashes and counts a landed fish, without the rings when motion is reduced", async () => {
    for (const reduced of [false, true]) {
      document.body.replaceChildren();
      const host = document.createElement("div");
      document.body.append(host);
      render(
        <ReelSeat {...SEAT_PROPS} view={reelView(hookView(), 0)} reducedMotion={reduced} />,
        host,
      );
      render(
        <ReelSeat {...SEAT_PROPS} view={reelView(hookView(), 2)} reducedMotion={reduced} />,
        host,
      );
      await settle();
      expect(host.querySelector("[data-testid='reel-gain-p1']")?.textContent).toBe("+2");
      expect(host.querySelector("[data-testid='reel-splash']") !== null).toBe(!reduced);
    }
  });
});

describe("reel race view: vs Friend", () => {
  it("shows a pond in both seats, the top copy turned, and casts from a tap", async () => {
    await play("friend");
    expect(q("reel-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='reel-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("reel-label-p1")?.textContent).toBe("Tap to cast");
    expect(data("p1", "fish")).toBe(data("p2", "fish"));
    expect(data("p1", "phase")).toBe("aim");
    tap("p1");
    await settle();
    expect(data("p1", "phase")).toBe("flying");
    expect(data("p2", "phase")).toBe("aim");
    expect(app?.audioPlayed).toContain("tap");
  });

  it("casts again and again until a fish is hooked, reels it in and scores", async () => {
    await play("friend");
    let landed = false;
    for (let cast = 0; cast < 14 && !landed; cast += 1) {
      await untilPhase("p1", ["aim"], 6);
      tap("p1");
      await settle();
      const next = await untilPhase("p1", ["reel", "locked", "return"], 2);
      if (next !== "reel") continue;
      const need = Number(data("p1", "need"));
      expect(need === 8 || need === 16).toBe(true);
      // Two fingers in the same step count as one pull.
      tap("p1", 1);
      tap("p1", 2);
      await settle();
      expect(data("p1", "pulls")).toBe("1");
      for (let pull = 1; pull < need; pull += 1) {
        app?.frames(2);
        tap("p1");
        await settle();
      }
      landed = true;
    }
    expect(landed).toBe(true);
    expect(Number(data("p1", "points"))).toBeGreaterThan(0);
    expect(q("reel-points-p1")?.querySelector(".duo-hud__value")?.textContent).toContain(
      String(data("p1", "points")),
    );
    expect(q("reel-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(data("p1", "points")),
    );
    expect(q("reel-gain-p1")?.textContent).toMatch(/^\+[12]$/);
    expect(data("p2", "points")).toBe("0");
  });
});

describe("reel race view: vs Bot", () => {
  it("leaves the top seat to the bot, which casts through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("reel-label-p2")?.textContent).toBe("Bot fishes here");
    for (let i = 0; i < 80 && data("p2", "phase") === "aim"; i += 1) {
      app?.frames(6);
      await settle();
    }
    expect(data("p2", "phase")).not.toBe("aim");
    expect(data("p1", "phase")).toBe("aim");
    tap("p2");
    await settle();
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });
});

describe("reel race view: reduced motion", () => {
  it("plays the same way and marks the seat reduced", async () => {
    await play("friend", null, true);
    expect(data("p1", "reduced")).toBe("true");
    tap("p1");
    await settle();
    expect(data("p1", "phase")).toBe("flying");
  });
});
