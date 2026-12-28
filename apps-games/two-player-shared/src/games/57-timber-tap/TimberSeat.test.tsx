import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import { chipSpot, felled, labelFor, SCENE, segmentTop, showsCrown, sideAt } from "./scene";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
type Side = "left" | "right";
const REGION = { width: 390, height: 380 };
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const quick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

/** Taps a pad in the seat's own frame (the top seat's screen is turned half a turn). */
const tapPad = (seat: Seat, side: Side, id = 1, up = true): void => {
  const own = side === "left" ? 60 : REGION.width - 60;
  const x = seat === "p1" ? own : REGION.width - own;
  const y = seat === "p1" ? 300 : REGION.height - 300;
  for (const type of up ? ["pointerdown", "pointerup"] : ["pointerdown"]) {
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

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(57, "RT", {
    slug: "timber-tap",
    name: "Timber Tap",
    minTouchPoints: 4,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "timber-tap", mode, level, seed: 4 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const data = (seat: Seat, key: string): string => q(`timber-${seat}`)?.dataset[key] ?? "";
const chopped = (seat: Seat): number => Number(data(seat, "chopped"));
const branches = (seat: Seat): string[] => data(seat, "branches").split(",");

/** The side that is safe to chop from, given the branch that will drop to head height next. */
const safeSide = (seat: Seat): Side => (branches(seat)[1] === "left" ? "right" : "left");
const hitSide = (seat: Seat): Side | null => {
  const next = branches(seat)[1];
  return next === "left" || next === "right" ? next : null;
};

/** Chops with the pad that does not meet a branch, past the 4 step cap each time. */
const chopClean = async (seat: Seat, until: () => boolean, limit = 40): Promise<void> => {
  for (let i = 0; i < limit && !until(); i += 1) {
    tapPad(seat, safeSide(seat));
    app?.frames(4);
    await quick();
  }
};

describe("timber tap view: scene maths", () => {
  it("splits a seat region into a left and a right pad", () => {
    expect(sideAt(10, 390)).toBe("left");
    expect(sideAt(194, 390)).toBe("left");
    expect(sideAt(196, 390)).toBe("right");
  });

  it("stacks segments upward and finds the trunk foot", () => {
    expect(segmentTop(1)).toBe(segmentTop(0) - 52);
    expect(segmentTop(5)).toBeGreaterThan(0);
    const spot = chipSpot({ width: SCENE.width, height: SCENE.height });
    expect(spot.x).toBe(SCENE.width / 2);
  });

  it("knows a felled tree and when the crown is in view", () => {
    const view = { you: "p1", chopped: { p1: 25, p2: 0 }, segments: [] } as const;
    expect(felled(view)).toBe(true);
    expect(showsCrown(view)).toBe(false);
    const near = {
      you: "p1",
      chopped: { p1: 22, p2: 0 },
      segments: ["none", "left", "none"],
    } as const;
    expect(felled(near)).toBe(false);
    expect(showsCrown(near)).toBe(true);
    expect(showsCrown({ ...near, chopped: { p1: 3, p2: 0 } })).toBe(false);
  });

  it("words the line under the tree", () => {
    const view = {
      you: "p1",
      tick: 0,
      segments: ["none"],
      side: "left",
      chopped: { p1: 0, p2: 0 },
      stun: 0,
      ready: true,
      winner: null,
    } as const;
    expect(labelFor(view, "playing", false).text).toBe("Tap left or right");
    expect(labelFor(view, "countdown", false).text).toBe("Get ready");
    expect(labelFor(view, "playing", true).text).toBe("Bot chops here");
    expect(labelFor({ ...view, stun: 30 }, "playing", false).tone).toBe("warn");
    expect(labelFor({ ...view, winner: "p1" }, "round-end", false).tone).toBe("won");
    expect(labelFor({ ...view, winner: "p2" }, "round-end", false).tone).toBe("lost");
  });
});

describe("timber tap view: vs Friend", () => {
  it("shows a tree in both seats, the top copy turned, with two pads each", async () => {
    await play("friend");
    expect(q("timber-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='timber-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("timber-pad-left-p1")).not.toBeNull();
    expect(q("timber-pad-right-p2")).not.toBeNull();
    expect(branches("p1")).toEqual(branches("p2"));
    expect(branches("p1")[0]).toBe("none");
    expect(q("timber-label-p1")?.textContent).toBe("Tap left or right");
  });

  it("chops and moves the woodcutter to the pad tapped, per seat", async () => {
    await play("friend");
    const before = branches("p1");
    tapPad("p1", safeSide("p1"));
    await settle();
    expect(chopped("p1")).toBe(1);
    expect(chopped("p2")).toBe(0);
    expect(q("timber-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(branches("p1")).toEqual(before.slice(1).concat(branches("p1").slice(-1)));
    expect(app?.audioPlayed).toContain("tap");
    expect(q("timber-chips")).not.toBeNull();
    tapPad("p2", "right");
    await settle();
    expect(data("p2", "side")).toBe("right");
    expect(q("timber-cutter-p2")?.dataset.side).toBe("right");
    expect(chopped("p2")).toBe(1);
  });

  it("holds the 15 chops a second cap across two fingers of one seat", async () => {
    await play("friend");
    tapPad("p1", safeSide("p1"), 1, false);
    tapPad("p1", safeSide("p1"), 2, false);
    await settle();
    expect(chopped("p1")).toBe(1);
    for (const id of [1, 2]) {
      q("zone-p1")?.dispatchEvent(
        new PointerEvent("pointerup", { bubbles: true, pointerId: id, clientX: 60, clientY: 300 }),
      );
    }
    app?.frames(4);
    tapPad("p1", safeSide("p1"), 3);
    await settle();
    expect(chopped("p1")).toBe(2);
  });

  it("stuns the woodcutter on a branch and ignores taps until it wears off", async () => {
    await play("friend");
    for (let i = 0; i < 40 && hitSide("p1") === null; i += 1) {
      tapPad("p1", safeSide("p1"));
      app?.frames(4);
      await quick();
    }
    const side = hitSide("p1");
    expect(side).not.toBeNull();
    if (side === null) return;
    const before = chopped("p1");
    tapPad("p1", side);
    await settle();
    expect(chopped("p1")).toBe(before + 1);
    expect(Number(data("p1", "stun"))).toBeGreaterThan(0);
    expect(q("timber-cutter-p1-dizzy")).not.toBeNull();
    expect(q("timber-label-p1")?.textContent).toBe("Ouch! Dizzy");
    expect(app?.buzzed).toContain("impact:heavy");
    app?.frames(4);
    tapPad("p1", "left");
    await settle();
    expect(chopped("p1")).toBe(before + 1);
    app?.frames(64);
    await settle();
    expect(data("p1", "stun")).toBe("0");
    expect(q("timber-cutter-p1-dizzy")).toBeNull();
    tapPad("p1", safeSide("p1"));
    await settle();
    expect(chopped("p1")).toBe(before + 2);
  });

  it("fells the tree, ends the round and shows the result in both seats", async () => {
    await play("friend");
    await chopClean("p1", () => q("match")?.dataset.phase !== "playing", 60);
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(chopped("p1")).toBe(25);
    expect(q("timber-p1")?.dataset.state).toBe("won");
    expect(q("timber-p2")?.dataset.state).toBe("lost");
    expect(q("timber-felled")).not.toBeNull();
    expect(q("timber-label-p1")?.textContent).toBe("Timber! Tree down");
    expect(q("timber-label-p2")?.textContent).toBe("Red felled theirs first");
    tapPad("p2", "left");
    await settle();
    expect(chopped("p2")).toBe(0);
  });
});

describe("timber tap view: vs Bot", () => {
  it("leaves the top seat to the bot, which chops through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("timber-label-p2")?.textContent).toBe("Bot chops here");
    for (let i = 0; i < 12; i += 1) {
      app?.frames(10);
      await settle();
    }
    expect(chopped("p2")).toBeGreaterThan(3);
    expect(q("timber-rival-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(chopped("p2")),
    );
  });

  it("lets the bot fell its tree when the human does not chop", async () => {
    await play("bot", 3);
    for (let i = 0; i < 60 && q("match")?.dataset.phase === "playing"; i += 1) {
      app?.frames(10);
      await quick();
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("timber-p2")?.dataset.state).toBe("won");
    expect(q("timber-p1")?.dataset.state).toBe("lost");
  });

  it("keeps the human pads live against the bot", async () => {
    await play("bot", 1);
    tapPad("p1", safeSide("p1"));
    await settle();
    expect(chopped("p1")).toBe(1);
  });
});

describe("timber tap view: reduced motion", () => {
  it("chops without the drop, swing or chips", async () => {
    await play("friend", null, { reduced: true });
    tapPad("p1", safeSide("p1"));
    await settle();
    expect(chopped("p1")).toBe(1);
    expect(data("p1", "reduced")).toBe("true");
    expect(q("timber-chips")).toBeNull();
    expect(q("timber-tree-p1")?.getAttribute("class")).toContain("tt-drop");
  });
});
