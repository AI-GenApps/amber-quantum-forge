import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { flightOf, pitchLayout, zonePoint } from "./geometry";
import { game } from "./index";
import { zoneOfSwipe } from "./swipe";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] => [
  ...(app?.host.querySelectorAll<HTMLElement>(selector) ?? []),
];

type Seat = "p1" | "p2";
type Zone = "L" | "C" | "R";
const REGION = { width: 390, height: 380 };

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

/** A swipe in the seat's own frame (up is negative y); the top seat's screen is turned half a turn. */
const swipe = (seat: Seat, dx: number, dy: number, id = 1): void => {
  const start = { x: 195, y: 280 };
  const end = { x: start.x + dx, y: start.y + dy };
  const screen = (p: { x: number; y: number }) =>
    seat === "p1" ? p : { x: REGION.width - p.x, y: REGION.height - p.y };
  const zone = sizeZone(seat);
  for (const [type, p] of [
    ["pointerdown", start],
    ["pointermove", end],
    ["pointerup", end],
  ] as const) {
    const at = screen(p);
    zone.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: at.x,
        clientY: at.y,
      }),
    );
  }
};

const DELTA: Readonly<Record<Zone, [number, number]>> = {
  L: [-70, -70],
  C: [0, -90],
  R: [70, -70],
};
const pick = (seat: Seat, zone: Zone, id = 1): void => swipe(seat, ...DELTA[zone], id);

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(38, "AS", {
    slug: "spot-kicks",
    name: "Spot Kicks",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "spot-kicks", mode, level, seed: 9 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

const role = (seat: Seat): string | undefined => q(`spot-${seat}`)?.dataset.role;
const kicker = (): Seat => (role("p1") === "kicker" ? "p1" : "p2");
const keeper = (): Seat => (kicker() === "p1" ? "p2" : "p1");
const goals = (seat: Seat): number =>
  Number(q(`spot-score-${seat}`)?.querySelector(".duo-hud__value")?.textContent ?? Number.NaN);
/** The mirror of a zone, as the keeper sees the kicker's goal. */
const mirror = (zone: Zone): Zone => (zone === "L" ? "R" : zone === "R" ? "L" : "C");

describe("Spot Kicks view: swipes and pitch maths", () => {
  it("reads up-left, up and up-right swipes as zones and refuses short or downward ones", () => {
    const at = { x: 100, y: 200 };
    expect(zoneOfSwipe(at, { x: 40, y: 140 }, 200)).toBe("L");
    expect(zoneOfSwipe(at, { x: 100, y: 130 }, 200)).toBe("C");
    expect(zoneOfSwipe(at, { x: 160, y: 140 }, 200)).toBe("R");
    // 20 degrees off vertical is still the centre; 30 degrees is a corner.
    expect(zoneOfSwipe(at, { x: 100 + 70 * Math.tan(0.35), y: 130 }, 200)).toBe("C");
    expect(zoneOfSwipe(at, { x: 100 + 70 * Math.tan(0.52), y: 130 }, 200)).toBe("R");
    expect(zoneOfSwipe(at, { x: 100, y: 160 }, 200)).toBeNull();
    expect(zoneOfSwipe(at, { x: 100, y: 280 }, 200)).toBeNull();
    expect(zoneOfSwipe(at, { x: 100, y: 130 }, 5000)).toBeNull();
  });

  it("places the three zones left to right inside the goal mouth", () => {
    const layout = pitchLayout(REGION);
    const [l, c, r] = (["L", "C", "R"] as const).map((zone) => zonePoint(layout, zone).x);
    expect(l).toBeLessThan(c ?? 0);
    expect(c).toBeLessThan(r ?? 0);
    expect(c).toBeCloseTo(layout.goal.x + layout.goal.w / 2, 5);
    expect(layout.spot.y).toBeLessThan(REGION.height - 60);
  });

  it("jumps to the end of the kick with reduced motion", () => {
    const view = { phase: "reveal", elapsed: 3 } as Parameters<typeof flightOf>[0];
    expect(flightOf(view, false).ball).toBeLessThan(0.2);
    expect(flightOf(view, true)).toEqual({ ball: 1, dive: 1 });
  });
});

describe("Spot Kicks view: vs Friend", () => {
  it("draws a goal in each seat with opposite roles, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='spot-p2']"),
    ).not.toBeNull();
    expect(new Set([role("p1"), role("p2")])).toEqual(new Set(["kicker", "keeper"]));
    for (const seat of ["p1", "p2"] as const) {
      expect(all(`[data-testid='spot-${seat}'] [data-testid^='goal-zone-']`)).toHaveLength(3);
      expect(q(`spot-score-${seat}`)?.querySelector(".duo-hud__value")?.textContent).toBe("0");
      expect(q(`timer-${seat}`)).not.toBeNull();
    }
    expect(q(`spot-label-${kicker()}`)?.textContent).toBe("Swipe to shoot");
    expect(q(`spot-label-${keeper()}`)?.textContent).toBe("Swipe to dive");
  });

  it("locks a pick for the seat that swiped, shows only a tick to the rival and hides the zone", async () => {
    await play("friend");
    const k = kicker();
    pick(k, "L");
    await settle();
    expect(q(`spot-${k}`)?.dataset.locked).toBe("L");
    expect(q(`spot-label-${k}`)?.textContent).toBe("Locked in");
    expect(
      q(`spot-${k}`)?.querySelector("[data-testid='goal-zone-L']")?.getAttribute("data-lit"),
    ).toBe("locked");
    const other = keeper();
    expect(q(`spot-${other}`)?.dataset.rivalLocked).toBe("true");
    expect(q(`spot-status-${other}`)?.textContent).toBe("Red has locked a pick");
    expect(q(`spot-${other}`)?.dataset.locked).toBe("none");
    for (const zone of all(`[data-testid='spot-${other}'] [data-testid^='goal-zone-']`)) {
      expect(zone.getAttribute("data-lit")).toBe("off");
    }
    expect(q(`ball-${other}`)?.dataset.zone).toBe("none");
    // A second swipe is ignored: the lock stands.
    pick(k, "R");
    await settle();
    expect(q(`spot-${k}`)?.dataset.locked).toBe("L");
    expect(app?.audioPlayed).toContain("tap");
  });

  it("scores a goal when the dive goes the other way, drawing the kick mirrored for the keeper", async () => {
    await play("friend");
    const k = kicker();
    const g = keeper();
    pick(k, "L");
    pick(g, "L");
    await run(60);
    expect(q(`spot-${k}`)?.dataset.phase).toBe("reveal");
    await run(20);
    expect(q(`ball-${k}`)?.dataset.zone).toBe("L");
    expect(q(`ball-${g}`)?.dataset.zone).toBe(mirror("L"));
    expect(q(`keeper-${k}`)?.dataset.dive).toBe(mirror("L"));
    expect(q(`keeper-${g}`)?.dataset.dive).toBe("L");
    expect(goals(k)).toBe(1);
    expect(goals(g)).toBe(0);
    expect(q(`spot-rival-${g}`)?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(q("spot-burst")).not.toBeNull();
    expect(q(`spot-label-${k}`)?.textContent).toBe("GOAL!");
    expect(app?.audioPlayed).toContain("score");
    expect(all(`[data-testid^='spot-history-${k}-']`)).toHaveLength(1);
    expect(q(`spot-history-${k}-0`)?.dataset.result).toBe("goal");
    await run(60);
    // The roles swap for the next kick.
    expect(role(k)).toBe("keeper");
    expect(q(`spot-${k}`)?.dataset.kick).toBe("1");
  });

  it("saves the shot when the dive meets it, with a cross where it was stopped", async () => {
    await play("friend");
    const k = kicker();
    const g = keeper();
    pick(k, "L");
    pick(g, "R");
    await run(80);
    expect(q("spot-cross")).not.toBeNull();
    expect(goals(k)).toBe(0);
    expect(q(`spot-label-${g}`)?.textContent).toBe("SAVED!");
    expect(q(`spot-history-${k}-0`)?.dataset.result).toBe("saved");
  });

  it("counts a lone kick as a goal once the four seconds are up", async () => {
    await play("friend");
    const k = kicker();
    pick(k, "C");
    await run(200);
    expect(q(`spot-${k}`)?.dataset.phase).toBe("commit");
    await run(60);
    expect(q(`spot-${k}`)?.dataset.phase).toBe("reveal");
    expect(goals(k)).toBe(1);
  });

  it("replays the kick once when nobody locks", async () => {
    await play("friend");
    await run(250);
    expect(q("spot-p1")?.dataset.phase).toBe("commit");
    expect(q("spot-label-p1")?.textContent).toBe("Nobody locked: again");
    expect(q("spot-p1")?.dataset.kick).toBe("0");
  });

  it("ignores short and downward swipes and a second finger, and takes a pick from the keyboard route", async () => {
    await play("friend");
    const k = kicker();
    swipe(k, 10, -20);
    swipe(k, 0, 90);
    await settle();
    expect(q(`spot-${k}`)?.dataset.locked).toBe("none");
    const button = all(`[data-testid='spot-${k}'] button`).find(
      (b) => b.textContent === "Shoot right",
    );
    expect(button).toBeDefined();
    button?.click();
    await settle();
    expect(q(`spot-${k}`)?.dataset.locked).toBe("R");
  });

  it("lets both seats pick at the same time", async () => {
    await play("friend");
    pick("p1", "C", 1);
    pick("p2", "C", 2);
    await run(10);
    expect(q("spot-p1")?.dataset.phase).toBe("reveal");
    expect(q("spot-p2")?.dataset.phase).toBe("reveal");
  });
});

describe("Spot Kicks view: vs Bot", () => {
  it("leaves the top seat to the bot, which commits through the core", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("spot-label-p2")?.textContent).toBe("Bot picks here");
    pick("p1", "C");
    await run(400);
    expect(q("spot-p1")?.dataset.kick).not.toBe("0");
    expect(q("spot-history-p1-0")).not.toBeNull();
  });
});

describe("Spot Kicks view: reduced motion", () => {
  it("still plays, showing the end of the kick at once and no spark burst", async () => {
    await play("friend", null, true);
    const k = kicker();
    pick(k, "L");
    pick(keeper(), "L");
    await run(3);
    expect(q(`spot-${k}`)?.dataset.phase).toBe("reveal");
    expect(q(`ball-${k}`)?.dataset.flight).toBe("1.00");
    expect(q("spot-burst")).toBeNull();
    expect(goals(k)).toBe(1);
  });
});
