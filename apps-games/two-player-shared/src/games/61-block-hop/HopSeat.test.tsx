import type { PadView } from "@web-games/two-player-core/games/61-block-hop";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { Block } from "./HopArt";
import { game } from "./index";
import { freshTrack, HOP_TICKS, heroPose, landPose, STUN_TICKS, trackTower } from "./tower";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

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
  const entry = makeEntry(61, "RT", {
    slug: "block-hop",
    name: "Block Hop",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "block-hop", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const data = (seat: Seat, key: string): string | undefined => q(`hop-${seat}`)?.dataset[key];

/** Runs one step at a time until the slider is over the middle of the tower (or far from it). */
const untilBlock = async (seat: Seat, near: boolean): Promise<void> => {
  for (let i = 0; i < 400; i += 1) {
    const x = Math.abs(Number(data(seat, "blockX")));
    if (data(seat, "ready") === "true" && (near ? x <= 3 : x >= 110)) return;
    app?.frames(1);
    await settle();
  }
  throw new Error("the block never reached the wanted spot");
};

const pad = (patch: Partial<PadView> = {}): PadView => ({
  x: 0,
  dir: 1,
  w: 120,
  topX: 0,
  height: 0,
  landed: 0,
  drops: 0,
  bounces: 0,
  points: 0,
  busyUntil: 0,
  last: null,
  speed: 140,
  ready: true,
  ...patch,
});

describe("block hop view: tower tracking", () => {
  it("remembers the blocks under the top one and is idempotent", () => {
    const landed = pad({ topX: 4, height: 1, last: { kind: "perfect", at: 100 }, w: 120 });
    const once = trackTower(freshTrack(), landed, 100);
    expect(once.blocks).toEqual([{ x: 4, w: 120 }]);
    expect(trackTower(once, landed, 100)).toBe(once);
    const again = pad({ topX: 20, w: 100, height: 2, last: { kind: "trim", at: 200 }, x: 40 });
    const twice = trackTower(once, again, 200);
    expect(twice.blocks.map((b) => b.w)).toEqual([100, 120]);
    expect(twice.chip).toEqual({ x: 4 + 60 + 18, w: 36 });
  });

  it("collapses the tower on a miss and starts a fresh one in a new round", () => {
    const one = trackTower(
      freshTrack(),
      pad({ height: 1, last: { kind: "trim", at: 50 }, topX: 3 }),
      50,
    );
    const miss = trackTower(one, pad({ x: 100, last: { kind: "miss", at: 90 } }), 90);
    expect(miss.blocks).toEqual([]);
    expect(miss.fallen).toHaveLength(1);
    expect(miss.chip?.x).toBe(100);
    const fresh = trackTower(miss, pad(), 0);
    expect(fresh.fallen).toEqual([]);
    expect(fresh.kind).toBeNull();
  });

  it("poses the hero: hop arc, dizzy after a miss, still when motion is reduced", () => {
    const landed = pad({ last: { kind: "perfect", at: 10 }, topX: 0, height: 1 });
    const track = trackTower(freshTrack(), landed, 10);
    expect(heroPose(track, landed, 10 + HOP_TICKS / 2).lift).toBeGreaterThan(0);
    expect(heroPose(track, landed, 10 + HOP_TICKS).lift).toBe(0);
    expect(heroPose(track, landed, 10 + HOP_TICKS / 2, true).lift).toBe(0);
    const missed = pad({ last: { kind: "miss", at: 10 }, x: 90 });
    const down = trackTower(freshTrack(), missed, 10);
    expect(heroPose(down, missed, 12).dizzy).toBe(true);
    expect(heroPose(down, missed, 10 + STUN_TICKS).dizzy).toBe(false);
    expect(landPose(landed, 10, "perfect").fall).toBeGreaterThan(0);
    expect(landPose(landed, 10, "perfect", true)).toEqual({ shift: 0, fall: 0 });
  });
});

describe("block hop view: blocks", () => {
  it("never gives a rect a negative width, even for a sliver of overhang", () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(
      <svg role="img" aria-label="blocks">
        <Block piece={{ x: 0, w: 2 }} y={0} shade={1} stripe="#FF6B57" ghost />
        <Block piece={{ x: 0, w: 7.5 }} y={30} shade={2} stripe="#FF6B57" ghost />
      </svg>,
      host,
    );
    const widths = [...host.querySelectorAll("rect")].map((r) => Number(r.getAttribute("width")));
    expect(widths).toHaveLength(8);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(0);
  });
});

describe("block hop view: vs Friend", () => {
  it("shows a tower and slider in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("hop-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='hop-p2']"),
    ).not.toBeNull();
    expect(q("hop-slider")).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("hop-label-p1")?.textContent).toBe("Tap to drop the block");
    expect(data("p1", "blockX")).toBe(data("p2", "blockX"));
  });

  it("lands a centred drop for 3 points and mirrors it into the rival's view", async () => {
    await play("friend");
    await untilBlock("p1", true);
    tap("p1");
    await settle();
    expect(data("p1", "last")).toBe("perfect");
    expect(data("p1", "points")).toBe("3");
    expect(data("p1", "height")).toBe("1");
    expect(q("hop-points-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("3");
    expect(q("hop-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("3");
    expect(q("hop-flash-p1")?.textContent).toBe("PERFECT +3");
    expect(q("hop-top")).not.toBeNull();
    expect(data("p2", "drops")).toBe("0");
    expect(app?.audioPlayed).toContain("score");
  });

  it("ignores a second finger and further taps during the hop beat", async () => {
    await play("friend");
    tap("p1", 1);
    tap("p1", 2);
    tap("p1", 3);
    await settle();
    expect(data("p1", "drops")).toBe("1");
    expect(data("p1", "ready")).toBe("false");
    app?.frames(5);
    tap("p1");
    await settle();
    expect(data("p1", "drops")).toBe("1");
  });

  it("topples the tower on a wild drop and stuns the hopper", async () => {
    await play("friend");
    await untilBlock("p2", false);
    tap("p2");
    await settle();
    expect(data("p2", "last")).toBe("miss");
    expect(data("p2", "height")).toBe("0");
    expect(q("hop-hero")?.dataset.dizzy).toBe("true");
    expect(q("hop-label-p2")?.textContent).toBe("Dizzy!");
    expect(q("hop-chip")).not.toBeNull();
  });
});

describe("block hop view: vs Bot", () => {
  it("leaves the top seat to the bot, which drops through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("hop-label-p2")?.textContent).toBe("Bot drops here");
    for (let i = 0; i < 80 && Number(data("p2", "drops")) === 0; i += 1) {
      app?.frames(6);
      await settle();
    }
    expect(Number(data("p2", "drops"))).toBeGreaterThan(0);
    expect(q("hop-p1")?.dataset.drops).toBe("0");
    tap("p2");
    await settle();
    expect(Number(data("p2", "drops"))).toBeGreaterThan(0);
  });
});

describe("block hop view: reduced motion", () => {
  it("lands without the burst, the falling chip or the hop", async () => {
    await play("friend", null, true);
    await untilBlock("p1", true);
    tap("p1");
    await settle();
    expect(data("p1", "reduced")).toBe("true");
    expect(data("p1", "last")).toBe("perfect");
    expect(q("hop-burst")).toBeNull();
    expect(q("hop-chip")).toBeNull();
    expect(q("hop-flash-p1")?.textContent).toBe("PERFECT +3");
  });
});
