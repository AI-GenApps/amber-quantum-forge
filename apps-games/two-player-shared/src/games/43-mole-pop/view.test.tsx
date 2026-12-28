import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { fieldLayout, holeAt, holeCentre, molePose } from "./field";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };
const layout = fieldLayout(REGION);

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

/** Taps the middle of a hole, in the seat's own frame (the top seat's screen is turned half a turn). */
const tapHole = (seat: Seat, hole: number, id = 1): void => {
  const c = holeCentre(layout, hole);
  const x = seat === "p1" ? c.x : REGION.width - c.x;
  const y = seat === "p1" ? c.y : REGION.height - c.y;
  for (const type of ["pointerdown", "pointerup"]) {
    sizeZone(seat).dispatchEvent(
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

const holeWith = (seat: Seat, kind: "mine" | "rival"): number | null => {
  for (let hole = 0; hole < 9; hole += 1) {
    const el = q(`mole-hole-${seat}-${hole}`);
    if (el?.dataset.mole === kind && el.dataset.hit === "false" && Number(el.dataset.rise) > 0.9) {
      return hole;
    }
  }
  return null;
};

/** Runs frames in small chunks, letting the view draw, until a mole of the given kind is fully up. */
const untilMole = async (seat: Seat, kind: "mine" | "rival"): Promise<number> => {
  for (let i = 0; i < 400; i += 1) {
    app?.frames(4);
    await settle();
    const hole = holeWith(seat, kind);
    if (hole !== null) return hole;
  }
  throw new Error(`no ${kind} mole appeared`);
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(43, "RT", {
    slug: "mole-pop",
    name: "Mole Pop",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "mole-pop", mode, level, seed: 7 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

describe("Mole Pop view: field maths", () => {
  it("makes every hole cell at least 56 px and finds the hole under a point", () => {
    expect(layout.cell).toBeGreaterThanOrEqual(100);
    expect(fieldLayout({ width: 320, height: 260 }).cell).toBeGreaterThanOrEqual(56);
    for (let hole = 0; hole < 9; hole += 1) {
      expect(holeAt(layout, holeCentre(layout, hole))).toBe(hole);
    }
    expect(holeAt(layout, { x: 2, y: 2 })).toBeNull();
  });

  it("raises a mole, holds it, then drops it; a hit mole drops at once", () => {
    const mole = { id: 0, hole: 0, kind: "mine", bornAt: 0, life: 72, hitAt: null } as const;
    expect(molePose(mole, 0).rise).toBe(0);
    expect(molePose(mole, 30).rise).toBe(1);
    expect(molePose(mole, 71).rise).toBeLessThan(0.5);
    const hit = { ...mole, hitAt: 30 };
    expect(molePose(hit, 30)).toMatchObject({ rise: 1, hit: true });
    expect(molePose(hit, 48).rise).toBe(0);
  });
});

describe("Mole Pop view: vs Friend", () => {
  it("draws nine holes in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='mole-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(app?.host.querySelectorAll(`[data-testid^='mole-hole-${seat}-']`)).toHaveLength(9);
    }
    expect(q("mole-label-p1")?.textContent).toBe("Pop your colour");
  });

  it("scores a point for tapping a mole of your colour, in the seat that tapped", async () => {
    await play("friend");
    const hole = await untilMole("p1", "mine");
    tapHole("p1", hole);
    await settle();
    expect(q("mole-score-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(q("mole-score-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("0");
    expect(q("mole-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(q(`mole-hole-p1-${hole}`)?.dataset.hit).toBe("true");
    expect(app?.audioPlayed).toContain("score");
  });

  it("takes a point away for a rival-coloured mole, never below zero", async () => {
    await play("friend");
    const hole = await untilMole("p2", "rival");
    tapHole("p2", hole);
    await settle();
    expect(q("mole-score-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("0");
    expect(app?.audioPlayed).toContain("miss");
  });

  it("reads two fingers of one seat and lets both seats play at once", async () => {
    await play("friend");
    const first = await untilMole("p1", "mine");
    tapHole("p1", first, 1);
    tapHole("p2", first, 2);
    await settle();
    const other = holeWith("p1", "mine");
    if (other !== null) tapHole("p1", other, 3);
    await settle();
    expect(
      Number(q("mole-score-p1")?.querySelector(".duo-hud__value")?.textContent?.split("/")[0]),
    ).toBeGreaterThanOrEqual(1);
    expect(q("zone-p1")?.dataset.pointers).toBe("0");
  });

  it("ignores a tap on an empty hole", async () => {
    await play("friend");
    app?.frames(2);
    tapHole("p1", 4);
    await settle();
    expect(q("mole-score-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("0");
  });
});

describe("Mole Pop view: vs Bot", () => {
  it("leaves the top seat to the bot, which pops moles through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("mole-label-p2")?.textContent).toBe("Bot plays here");
    app?.frames(600);
    await settle();
    expect(
      Number(q("mole-score-p2")?.querySelector(".duo-hud__value")?.textContent?.split("/")[0]),
    ).toBeGreaterThan(0);
    expect(q("mole-rival-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(
      q("mole-score-p2")?.querySelector(".duo-hud__value")?.textContent?.split("/")[0],
    );
  });

  it("lets the player score against the bot", async () => {
    await play("bot", 1);
    const hole = await untilMole("p1", "mine");
    tapHole("p1", hole);
    await settle();
    expect(q("mole-score-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
  });
});

describe("Mole Pop view: reduced motion", () => {
  it("still plays, without the dust puff and the star ring", async () => {
    await play("friend", null, true);
    const hole = await untilMole("p1", "mine");
    expect(app?.host.querySelector(".mole-puff")).toBeNull();
    tapHole("p1", hole);
    await settle();
    expect(q("mole-score-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
  });
});
