import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { frameFor, MOUTH_CENTRE, toPixel, toTable, viewBoxOf } from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const REGION = { width: 390, height: 380 };
const FRAME = frameFor(REGION);
type Seat = "p1" | "p2";

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

/** A pixel in the seat's own upright frame; the top seat's screen position is its half turn. */
const touch = (
  seat: Seat,
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  px: number,
  py: number,
): void => {
  const clientX = seat === "p1" ? px : REGION.width - px;
  const clientY = seat === "p1" ? py : REGION.height - py;
  sizeZone(seat).dispatchEvent(
    new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX, clientY }),
  );
};

interface Piece {
  id: number;
  kind: string;
  x: number;
  y: number;
  holder: string;
  lifted: boolean;
}

const pieces = (seat: Seat): Piece[] =>
  [...(app?.host.querySelectorAll<HTMLElement>(`[data-testid^='loot-${seat}-']`) ?? [])]
    .filter((el) => el.dataset.kind !== undefined)
    .map((el) => ({
      id: Number(el.getAttribute("data-testid")?.split("-")[2]),
      kind: el.dataset.kind ?? "",
      x: Number(el.dataset.x),
      y: Number(el.dataset.y),
      holder: el.dataset.holder ?? "",
      lifted: el.dataset.lifted === "true",
    }));

const pixelOf = (piece: { x: number; y: number }): { x: number; y: number } =>
  toPixel(FRAME, piece);

/** Runs frames until a free piece of the kind sits in the seat's own half, and returns it. */
const waitForPiece = async (seat: Seat, kind: "coin" | "note"): Promise<Piece> => {
  for (let i = 0; i < 400; i += 1) {
    const found = pieces(seat).find((p) => p.kind === kind && p.holder === "none" && p.y > 330);
    if (found) return found;
    app?.frames(6);
    await settle();
  }
  throw new Error(`no free ${kind} appeared in ${seat}'s half`);
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null): Promise<Harness> => {
  const entry = makeEntry(105, "RT", {
    slug: "cash-grab",
    name: "Cash Grab",
    minTouchPoints: 4,
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry] });
  app.services.router.push("play", { slug: "cash-grab", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

describe("Cash Grab frame maths", () => {
  it("maps region pixels to table points and back", () => {
    const point = { x: 120, y: 200 };
    const back = toPixel(FRAME, toTable(FRAME, point));
    expect(back.x).toBeCloseTo(point.x);
    expect(back.y).toBeCloseTo(point.y);
    expect(viewBoxOf(FRAME).split(" ")).toHaveLength(4);
  });

  it("puts the safe mouth on the bottom edge of the region", () => {
    const mouth = toPixel(FRAME, MOUTH_CENTRE);
    expect(mouth.y).toBeGreaterThan(REGION.height - 50);
    expect(mouth.x).toBeCloseTo(REGION.width / 2);
  });
});

describe("Cash Grab view: vs Friend", () => {
  it("draws the table and a safe in both seats, the top seat turned half a turn", async () => {
    await play("friend");
    expect(q("cash-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cash-p2']"),
    ).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(app?.host.querySelectorAll("[data-testid='cash-safe']")).toHaveLength(2);
    expect(q("cash-own-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("0");
    expect(q("cash-clock-p1")?.textContent).toBe("30");
  });

  it("lifts a coin with one finger and banks it in the safe, adding its value", async () => {
    const harness = await play("friend");
    const coin = await waitForPiece("p1", "coin");
    const at = pixelOf(coin);
    touch("p1", "pointerdown", 1, at.x, at.y);
    harness.frames(1);
    await settle();
    expect(pieces("p1").find((p) => p.id === coin.id)?.holder).toBe("you");
    expect(pieces("p2").find((p) => p.id === coin.id)?.holder).toBe("rival");
    const mouth = toPixel(FRAME, MOUTH_CENTRE);
    touch("p1", "pointermove", 1, mouth.x, mouth.y);
    harness.frames(60);
    await settle();
    expect(q("cash-own-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(q("cash-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(pieces("p1").some((p) => p.id === coin.id)).toBe(false);
    expect(q("cash-gain-p1")?.textContent).toBe("+1");
    expect(harness.audioPlayed).toContain("score");
  });

  it("needs two fingers on a banknote and then banks its value of 3", async () => {
    const harness = await play("friend");
    const note = await waitForPiece("p1", "note");
    const at = pixelOf(note);
    touch("p1", "pointerdown", 1, at.x - 4, at.y);
    harness.frames(1);
    await settle();
    expect(pieces("p1").find((p) => p.id === note.id)?.lifted).toBe(false);
    touch("p1", "pointerdown", 2, at.x + 4, at.y);
    harness.frames(1);
    await settle();
    expect(pieces("p1").find((p) => p.id === note.id)?.lifted).toBe(true);
    const mouth = toPixel(FRAME, MOUTH_CENTRE);
    touch("p1", "pointermove", 1, mouth.x - 4, mouth.y);
    touch("p1", "pointermove", 2, mouth.x + 4, mouth.y);
    harness.frames(90);
    await settle();
    expect(q("cash-own-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("3");
  });

  it("works for the top seat in its own frame", async () => {
    const harness = await play("friend");
    const coin = await waitForPiece("p2", "coin");
    const at = pixelOf(coin);
    touch("p2", "pointerdown", 7, at.x, at.y);
    harness.frames(1);
    await settle();
    expect(pieces("p2").find((p) => p.id === coin.id)?.holder).toBe("you");
    const mouth = toPixel(FRAME, MOUTH_CENTRE);
    touch("p2", "pointermove", 7, mouth.x, mouth.y);
    harness.frames(60);
    await settle();
    expect(q("cash-own-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(q("cash-own-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("0");
  });

  it("drops a piece where it is when the finger lifts", async () => {
    const harness = await play("friend");
    const coin = await waitForPiece("p1", "coin");
    const at = pixelOf(coin);
    touch("p1", "pointerdown", 1, at.x, at.y);
    harness.frames(1);
    touch("p1", "pointerup", 1, at.x, at.y);
    harness.frames(2);
    await settle();
    const after = pieces("p1").find((p) => p.id === coin.id);
    expect(after?.holder).toBe("none");
    expect(q("finger-p1-1")).toBeNull();
  });

  it("ignores a finger that lands in the rival's half and a third finger", async () => {
    const harness = await play("friend");
    touch("p1", "pointerdown", 1, 100, 10);
    harness.frames(1);
    await settle();
    expect(q("finger-p1-1")).toBeNull();
    touch("p1", "pointerup", 1, 100, 10);
    touch("p1", "pointerdown", 2, 100, 300);
    touch("p1", "pointerdown", 3, 200, 300);
    touch("p1", "pointerdown", 4, 300, 300);
    harness.frames(1);
    await settle();
    expect(q("finger-p1-2")).not.toBeNull();
    expect(q("finger-p1-3")).not.toBeNull();
    expect(q("finger-p1-4")).toBeNull();
  });

  it("lets a seat steal a piece the rival carried into its half and let go", async () => {
    const harness = await play("friend");
    const coin = await waitForPiece("p1", "coin");
    const at = pixelOf(coin);
    touch("p1", "pointerdown", 1, at.x, at.y);
    harness.frames(1);
    touch("p1", "pointermove", 1, at.x, 20);
    harness.frames(80);
    touch("p1", "pointerup", 1, at.x, 20);
    harness.frames(2);
    await settle();
    // Seat 2 sees the dropped coin in its own half, in its own frame.
    const dropped = pieces("p2").find((p) => p.id === coin.id);
    expect(dropped?.holder).toBe("none");
    expect(dropped?.y).toBeGreaterThan(330);
    const there = pixelOf(dropped ?? coin);
    touch("p2", "pointerdown", 4, there.x, there.y);
    harness.frames(1);
    await settle();
    expect(pieces("p2").find((p) => p.id === coin.id)?.holder).toBe("you");
    expect(pieces("p1").find((p) => p.id === coin.id)?.holder).toBe("rival");
  });
});

describe("Cash Grab view: vs Bot", () => {
  it("leaves the top seat to the bot, which banks through the core", async () => {
    const harness = await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("hint-p2")?.textContent).toBe("Bot");
    harness.frames(900);
    await settle();
    expect(Number(q("cash-own-p2")?.querySelector(".duo-hud__value")?.textContent)).toBeGreaterThan(
      0,
    );
    expect(
      Number(q("cash-rival-p1")?.querySelector(".duo-hud__value")?.textContent),
    ).toBeGreaterThan(0);
  });

  it("lets the human play beside the bot", async () => {
    const harness = await play("bot", 1);
    const coin = await waitForPiece("p1", "coin");
    const at = pixelOf(coin);
    touch("p1", "pointerdown", 1, at.x, at.y);
    harness.frames(1);
    const mouth = toPixel(FRAME, MOUTH_CENTRE);
    touch("p1", "pointermove", 1, mouth.x, mouth.y);
    harness.frames(60);
    await settle();
    expect(
      Number(q("cash-own-p1")?.querySelector(".duo-hud__value")?.textContent),
    ).toBeGreaterThanOrEqual(1);
  });
});

describe("Cash Grab view: reduced motion", () => {
  it("marks the table still and shows the bank without the rise animation", async () => {
    app = await mountApp({
      sandbox: [makeEntry(105, "RT", { slug: "cash-grab", load: async () => ({ game }) })],
      systemReducedMotion: () => true,
    });
    app.services.router.push("play", { slug: "cash-grab", mode: "friend", level: null, seed: 5 });
    await settle();
    await settle();
    app.frames(200);
    await settle();
    expect(q("cash-p1")?.dataset.reduced).toBe("true");
    const coin = await waitForPiece("p1", "coin");
    const at = pixelOf(coin);
    touch("p1", "pointerdown", 1, at.x, at.y);
    app.frames(1);
    const mouth = toPixel(FRAME, MOUTH_CENTRE);
    touch("p1", "pointermove", 1, mouth.x, mouth.y);
    app.frames(60);
    await settle();
    expect(q("cash-own-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("1");
    expect(app.host.querySelector("[data-testid^='loot-ring-']")).toBeNull();
    expect(app.host.querySelector(".cash__pulse")).toBeNull();
  });
});
