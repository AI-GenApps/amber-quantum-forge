import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, click as rawClick, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { statusText } from "./ChessSeat";
import {
  chessLayout,
  displayOf,
  squareAtDisplay,
  squareAtPoint,
  squareName,
  tileOrigin,
} from "./geometry";
import { game } from "./index";

const entry: GameEntry = {
  id: 74,
  slug: "chess",
  name: "Chess",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 2,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

/** Display frames and input run inside act(): Preact flushes state and effects on exit, so no assertion races a post-paint timer. */
const runFrames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
const click = (el: Element | null | undefined): void => {
  void act(() => {
    rawClick(el);
  });
};

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const count = (selector: string): number => app?.host.querySelectorAll(selector).length ?? 0;
const layout = chessLayout({ width: 390, height: 380 });
type Seat = "p1" | "p2";

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: Parameters<typeof mountApp>[0] = {},
) => {
  app = await mountApp({ games: [entry], ...options });
  app.services.router.push("play", { slug: "chess", mode, level, seed: 11 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  runFrames(200);
  await settle();
  return app;
};

const nameToSquare = (name: string): number =>
  (Number(name[1]) - 1) * 8 + "abcdefgh".indexOf(name[0] as string);

/** Red plays White in the first match, so the top seat sees the board turned to Black's side. */
const bottomWhite = (seat: Seat): boolean => seat === "p1";

/** The screen point of a square's centre, as the zone of `seat` would receive it. */
const screenPoint = (seat: Seat, name: string): [number, number] => {
  const at = tileOrigin(layout, displayOf(nameToSquare(name), bottomWhite(seat)));
  const x = at.x + layout.square / 2;
  const y = at.y + layout.square / 2;
  return seat === "p1" ? [x, y] : [layout.width - x, layout.height - y];
};

/** happy-dom has no layout: give the seat's zone the real seat size so its touches mirror. */
const fire = (seat: Seat, type: string, point: [number, number], id = 1): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
  void act(() => {
    zone.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: point[0],
        clientY: point[1],
      }),
    );
  });
};
const touch = async (seat: Seat, name: string): Promise<void> => {
  fire(seat, "pointerdown", screenPoint(seat, name));
  fire(seat, "pointerup", screenPoint(seat, name));
  await settle();
};
const tapMove = async (seat: Seat, from: string, to: string): Promise<void> => {
  await touch(seat, from);
  await touch(seat, to);
};
const pressKey = async (seat: Seat, name: string): Promise<void> => {
  click(q(`chs-key-${seat}-${name}`));
  await settle();
};
const keyMove = async (seat: Seat, from: string, to: string): Promise<void> => {
  await pressKey(seat, from);
  await pressKey(seat, to);
};
const plies = (): string | undefined => q("chs-p1")?.dataset.plies;
const pieceAt = (seat: Seat, name: string): string | undefined =>
  q(`chs-piece-${seat}-${name}`)?.dataset.kind;

describe("74 Chess view: geometry", () => {
  it("puts each seat's own pieces at the foot of its copy and round-trips squares", () => {
    expect(displayOf(nameToSquare("a1"), true)).toEqual({ x: 0, y: 7 });
    expect(displayOf(nameToSquare("a1"), false)).toEqual({ x: 7, y: 0 });
    for (let sq = 0; sq < 64; sq += 1) {
      for (const white of [true, false]) {
        const d = displayOf(sq, white);
        expect(squareAtDisplay(d.x, d.y, white)).toBe(sq);
        const o = tileOrigin(layout, d);
        expect(squareAtPoint(layout, { x: o.x + 3, y: o.y + 3 }, white)).toBe(sq);
      }
    }
    expect(squareAtPoint(layout, { x: 1, y: 1 }, true)).toBeNull();
    expect(squareName(nameToSquare("e4"))).toBe("e4");
  });
});

describe("74 Chess view: vs Friend", () => {
  it("keeps the shell's seat measure clean: no inner element answers to data-seat", async () => {
    await play("friend");
    for (const seat of ["p1", "p2"]) {
      const first = app?.host.querySelector(`[data-seat='${seat}']`);
      expect(first?.classList.contains("duo-seat")).toBe(true);
    }
    expect(app?.host.querySelectorAll(".duo-zone [data-seat]").length).toBe(0);
  });

  it("draws the board in both seats, each with its own pieces at the bottom", async () => {
    await play("friend");
    expect(app?.host.querySelector("[data-seat='p2'] .duo-face--p2 .chs-board")).not.toBeNull();
    expect(app?.host.querySelector("[data-seat='p1'] .duo-face--p1 .chs-board")).not.toBeNull();
    expect(count("[data-testid^='chs-piece-p1-']")).toBe(32);
    expect(count("[data-testid^='chs-piece-p2-']")).toBe(32);
    expect(q("chs-piece-p1-e1")?.dataset.owner).toBe("p1");
    expect(q("chs-piece-p1-e8")?.dataset.owner).toBe("p2");
    const mine = q("chs-sq-p1-a1");
    const theirs = q("chs-sq-p2-a1");
    expect(Number(mine?.getAttribute("y"))).toBeGreaterThan(Number(theirs?.getAttribute("y")));
    expect(Number(mine?.getAttribute("x"))).toBeLessThan(Number(theirs?.getAttribute("x")));
    expect(q("chs-p1")?.dataset.enabled).toBe("true");
    expect(q("chs-p2")?.dataset.enabled).toBe("false");
    expect(q("chs-status-p1")?.textContent).toContain("Your move");
    expect(q("chs-status-p2")?.textContent).toContain("Red's turn");
  });

  it("shows dots and rings for a tapped piece and plays a tapped destination", async () => {
    await play("friend");
    await touch("p1", "e2");
    expect(q("chs-p1")?.dataset.selected).toBe("e2");
    expect(q("chs-hint-p1-e3")?.getAttribute("class")).toContain("chs-hint--move");
    expect(q("chs-hint-p1-e4")).not.toBeNull();
    expect(q("chs-hint-p1-e5")).toBeNull();
    await touch("p1", "e4");
    expect(plies()).toBe("2");
    expect(pieceAt("p1", "e4")).toBe("pawn");
    expect(pieceAt("p2", "e4")).toBe("pawn");
    expect(pieceAt("p1", "e2")).toBeUndefined();
    expect(q("chs-last-p2-e2")).not.toBeNull();
    expect(q("chs-p2")?.dataset.enabled).toBe("true");
    expect(q("chs-p1")?.dataset.enabled).toBe("false");
    expect(app?.audioPlayed).toContain("tap");
  });

  it("changes the pick on another own piece and drops it on an empty tap", async () => {
    await play("friend");
    await touch("p1", "e2");
    await touch("p1", "g1");
    expect(q("chs-p1")?.dataset.selected).toBe("g1");
    expect(q("chs-hint-p1-f3")).not.toBeNull();
    await touch("p1", "d5");
    expect(q("chs-p1")?.dataset.selected).toBeUndefined();
    expect(plies()).toBe("1");
  });

  it("does not pick up a rival piece and ignores the waiting seat", async () => {
    await play("friend");
    await touch("p1", "e7");
    expect(q("chs-p1")?.dataset.selected).toBeUndefined();
    await touch("p2", "e7");
    expect(q("chs-p2")?.dataset.selected).toBeUndefined();
    expect(count("[data-testid^='chs-key-p2-']")).toBe(0);
  });

  it("lets the player drag a piece onto a destination", async () => {
    await play("friend");
    fire("p1", "pointerdown", screenPoint("p1", "g1"));
    await settle();
    expect(q("chs-p1")?.dataset.selected).toBe("g1");
    fire("p1", "pointermove", screenPoint("p1", "f3"));
    await settle();
    expect(q("chs-held-p1")).not.toBeNull();
    fire("p1", "pointerup", screenPoint("p1", "f3"));
    await settle();
    expect(q("chs-held-p1")).toBeNull();
    expect(pieceAt("p1", "f3")).toBe("knight");
    expect(plies()).toBe("2");
  });

  it("keeps the piece picked up when it is dropped on a square it cannot reach", async () => {
    await play("friend");
    fire("p1", "pointerdown", screenPoint("p1", "g1"));
    await settle();
    fire("p1", "pointermove", screenPoint("p1", "g5"));
    fire("p1", "pointerup", screenPoint("p1", "g5"));
    await settle();
    expect(plies()).toBe("1");
    expect(q("chs-p1")?.dataset.selected).toBe("g1");
  });

  it("takes the mirrored touches of the top seat, whose own pieces sit at its foot", async () => {
    await play("friend");
    await tapMove("p1", "e2", "e4");
    await tapMove("p2", "e7", "e5");
    expect(pieceAt("p1", "e5")).toBe("pawn");
    expect(q("chs-piece-p1-e5")?.dataset.owner).toBe("p2");
    expect(plies()).toBe("3");
  });

  it("collects captures in the tray and rings capture squares", async () => {
    await play("friend");
    await keyMove("p1", "e2", "e4");
    await keyMove("p2", "d7", "d5");
    await pressKey("p1", "e4");
    expect(q("chs-hint-p1-d5")?.getAttribute("class")).toContain("chs-hint--capture");
    await pressKey("p1", "d5");
    expect(q("chs-tray-p1")?.dataset.count).toBe("1");
    expect(q("chs-tray-p2")?.dataset.count).toBe("0");
    expect(count("[data-testid='chs-tray-p1'] [data-kind='pawn']")).toBe(1);
    expect(app?.audioPlayed).toContain("hit");
  });

  it("pulses the king's square in check and ends the round on checkmate", async () => {
    await play("friend");
    await keyMove("p1", "e2", "e4");
    await keyMove("p2", "f7", "f6");
    await keyMove("p1", "d1", "h5");
    expect(q("chs-check-p1")).not.toBeNull();
    expect(q("chs-status-p2")?.textContent).toContain("Check!");
    expect(q("chs-check-p2")?.getAttribute("class")).toContain("chs-check--pulse");
  });

  it("ends the game with fool's mate and names the winner in each seat", async () => {
    await play("friend");
    await keyMove("p1", "f2", "f3");
    await keyMove("p2", "e7", "e5");
    await keyMove("p1", "g2", "g4");
    await keyMove("p2", "d8", "h4");
    expect(q("match")?.dataset.phase).not.toBe("playing");
    expect(q("chs-status-p2")?.textContent).toContain("Checkmate, Blue wins");
    expect(q("chs-status-p1")?.textContent).toContain("Checkmate, Blue wins");
    expect(q("chs-p1")?.dataset.enabled).toBe("false");
    expect(q("chs-p2")?.dataset.enabled).toBe("false");
  });
});

describe("74 Chess view: promotion", () => {
  const toPromotion = async (): Promise<void> => {
    await play("friend");
    await keyMove("p1", "h2", "h4");
    await keyMove("p2", "g7", "g5");
    await keyMove("p1", "h4", "g5");
    await keyMove("p2", "a7", "a6");
    await keyMove("p1", "g5", "g6");
    await keyMove("p2", "a6", "a5");
    await keyMove("p1", "g6", "g7");
    await keyMove("p2", "a5", "a4");
    await keyMove("p1", "g7", "h8");
  };

  it("opens a chooser of four pieces, cancels on an outside touch, then promotes", async () => {
    await toPromotion();
    expect(q("chs-promo-p1")).not.toBeNull();
    expect(count("[data-testid^='chs-promo-p1-']")).toBe(4);
    expect(plies()).toBe("9");
    // A touch outside the chooser puts the pawn back.
    fire("p1", "pointerdown", screenPoint("p1", "d4"));
    await settle();
    expect(q("chs-promo-p1")).toBeNull();
    expect(plies()).toBe("9");
    expect(pieceAt("p1", "g7")).toBe("pawn");
    await keyMove("p1", "g7", "h8");
    click(q("chs-promo-p1-knight"));
    await settle();
    expect(q("chs-promo-p1")).toBeNull();
    expect(plies()).toBe("10");
    expect(pieceAt("p2", "h8")).toBe("knight");
    expect(q("chs-piece-p2-h8")?.dataset.owner).toBe("p1");
  });
});

describe("74 Chess view: vs Bot", () => {
  it("shuts the bot seat's touches and lets the bot answer through the core", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(count("[data-testid^='chs-key-p2-']")).toBe(0);
    await tapMove("p1", "e2", "e4");
    expect(plies()).toBe("2");
    expect(q("chs-status-p2")?.textContent).toContain("Thinking");
    runFrames(150);
    await settle();
    expect(plies()).toBe("3");
    expect(q("chs-p1")?.dataset.enabled).toBe("true");
  });

  it("plays at the hard level too", async () => {
    await play("bot", 3);
    await keyMove("p1", "d2", "d4");
    runFrames(240);
    await settle();
    expect(plies()).toBe("3");
  });
});

describe("74 Chess view: motion and text", () => {
  it("lands pieces and pulses check without animation when motion is reduced", async () => {
    await play("friend", null, { systemReducedMotion: () => true });
    await keyMove("p1", "e2", "e4");
    await keyMove("p2", "f7", "f6");
    await keyMove("p1", "d1", "h5");
    expect(count(".chs-piece--landed")).toBe(0);
    expect(count(".chs-check--pulse")).toBe(0);
    expect(q("chs-check-p2")).not.toBeNull();
  });

  it("names the draw reasons and the bot's win", () => {
    const base = { seat: "p1", phase: "playing", isBot: false, mode: "bot" } as const;
    const view = (patch: object) =>
      ({ turn: "p1", winner: null, status: { kind: "playing" }, ...patch }) as never;
    expect(statusText({ ...base, view: view({}) })).toBe("Your move");
    expect(statusText({ ...base, seat: "p2", view: view({}) })).toBe("Your turn");
    expect(statusText({ ...base, view: view({ status: { kind: "check" } }) })).toBe(
      "Check! Your move",
    );
    expect(
      statusText({ ...base, view: view({ winner: "draw", status: { kind: "stalemate" } }) }),
    ).toBe("Stalemate, draw");
    expect(
      statusText({
        ...base,
        view: view({ winner: "draw", status: { kind: "draw", reason: "threefold" } }),
      }),
    ).toContain("same position");
    expect(
      statusText({ ...base, view: view({ winner: "p2", status: { kind: "checkmate" } }) }),
    ).toBe("Checkmate, bot wins");
  });
});
