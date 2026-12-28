import { core as fourInARowCore } from "@web-games/two-player-core/games/103-four-in-a-row";
import { afterEach, describe, expect, it } from "vitest";
import { click, type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { COLUMNS, cellCentre, columnAt, fourLayout, ROWS } from "./layout";

const entry: GameEntry = {
  id: 103,
  slug: "four-in-a-row",
  name: "Four in a Row",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 1,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const layout = fourLayout({ width: 390, height: 380 });

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null) => {
  app = await mountApp({ games: [entry] });
  app.services.router.push("play", { slug: "four-in-a-row", mode, level, seed: 5 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

/** happy-dom has no layout: give the top seat's zone the real seat size so its touches mirror. */
const sizeZone = (seat: "p1" | "p2"): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
};

const fire = (seat: "p1" | "p2", type: string, x: number, y: number, id = 1): void => {
  sizeZone(seat);
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};
/** A press, slide and release over the seat's grid, in the seat's own frame. */
const drop = (seat: "p1" | "p2", from: number, to: number, y = layout.ghostTop + 10): void => {
  const x = (column: number): number => layout.left + (column + 0.5) * layout.cell;
  // The real zone is the size of the seat; the test box is empty, so p2 sends mirrored points.
  const place = (column: number) =>
    seat === "p1" ? [x(column), y] : [layout.width - x(column), layout.height - y];
  fire(seat, "pointerdown", ...(place(from) as [number, number]));
  fire(seat, "pointermove", ...(place(to) as [number, number]));
  fire(seat, "pointerup", ...(place(to) as [number, number]));
};

describe("four in a row view: layout", () => {
  it("matches the core's 7 by 6 grid and maps columns back from the finger", () => {
    const state = fourInARowCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    expect(state.board.width).toBe(COLUMNS);
    expect(state.board.height).toBe(ROWS);
    for (let column = 0; column < COLUMNS; column += 1) {
      const c = cellCentre(layout, column, 0);
      expect(columnAt(layout, { x: c.x, y: layout.ghostTop + 4 })).toBe(column);
    }
    expect(columnAt(layout, { x: layout.left - 5, y: layout.ghostTop + 4 })).toBeNull();
    expect(columnAt(layout, { x: layout.left + 10, y: 0 })).toBeNull();
    expect(
      columnAt(layout, {
        x: layout.left + 10,
        y: layout.boardTop + ROWS * layout.cell + layout.cell,
      }),
    ).toBeNull();
  });
});

describe("four in a row view: vs Friend", () => {
  it("shows the grid in both seats, the top seat turned, and starts on seat 1", async () => {
    await play("friend");
    expect(q("fiar-board-p1")).not.toBeNull();
    expect(q("fiar-board-p2")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='fiar-p2']"),
    ).not.toBeNull();
    expect(q("fiar-p1")?.dataset.enabled).toBe("true");
    expect(q("fiar-p2")?.dataset.enabled).toBe("false");
  });

  it("drops a disc where the finger lifts after sliding, then hands the turn to seat 2", async () => {
    await play("friend");
    drop("p1", 1, 4);
    await settle();
    expect(q("fiar-board-p1-disc-4-5")?.dataset.seat).toBe("p1");
    expect(q("fiar-board-p2-disc-4-5")?.dataset.seat).toBe("p1");
    expect(q("fiar-p1")?.dataset.moves).toBe("1");
    expect(q("fiar-p2")?.dataset.enabled).toBe("true");
    expect(q("fiar-p1")?.dataset.enabled).toBe("false");
  });

  it("takes the mirrored touches of the top seat and stacks discs in a column", async () => {
    await play("friend");
    drop("p1", 2, 2);
    await settle();
    drop("p2", 2, 2);
    await settle();
    expect(q("fiar-board-p1-disc-2-5")?.dataset.seat).toBe("p1");
    expect(q("fiar-board-p1-disc-2-4")?.dataset.seat).toBe("p2");
  });

  it("cancels the drop when the finger slides out of the grid band", async () => {
    await play("friend");
    drop("p1", 3, 3, 4);
    await settle();
    expect(q("fiar-p1")?.dataset.moves).toBe("0");
    expect(q("fiar-board-p1-ghost")).toBeNull();
  });

  it("shows a ghost disc while the finger is down and ignores a second finger", async () => {
    await play("friend");
    const y = layout.ghostTop + 10;
    fire("p1", "pointerdown", cellCentre(layout, 5, 0).x, y, 1);
    await settle();
    expect(q("fiar-board-p1-ghost")?.dataset.column).toBe("5");
    fire("p1", "pointerdown", cellCentre(layout, 0, 0).x, y, 2);
    fire("p1", "pointerup", cellCentre(layout, 0, 0).x, y, 2);
    await settle();
    expect(q("fiar-p1")?.dataset.moves).toBe("0");
    fire("p1", "pointerup", cellCentre(layout, 5, 0).x, y, 1);
    await settle();
    expect(q("fiar-p1")?.dataset.moves).toBe("1");
  });

  it("offers keyboard buttons for every open column", async () => {
    await play("friend");
    click(q("fiar-col-p1-6"));
    await settle();
    expect(q("fiar-board-p1-disc-6-5")?.dataset.seat).toBe("p1");
    expect((q("fiar-col-p1-6") as HTMLButtonElement).disabled).toBe(true);
  });

  it("pulses the four winning discs and ends the round", async () => {
    await play("friend");
    for (let turn = 0; turn < 3; turn += 1) {
      drop("p1", 0, 0);
      await settle();
      drop("p2", 1, 1);
      await settle();
    }
    drop("p1", 0, 0);
    await settle();
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(app?.host.querySelectorAll("[data-testid='fiar-board-p1'] .fiar-win")).toHaveLength(4);
    expect(q("fiar-status-p1")?.textContent).toContain("Four in a row!");
    expect(q("fiar-p1")?.dataset.enabled).toBe("false");
  });

  it("plays the sound and haptic for a disc", async () => {
    await play("friend");
    drop("p1", 3, 3);
    await settle();
    expect(app?.audioPlayed).toContain("tap");
  });
});

describe("four in a row view: vs Bot", () => {
  it("lets the bot answer through the core after the player's disc", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    drop("p1", 3, 3);
    await settle();
    expect(q("fiar-p1")?.dataset.moves).toBe("1");
    expect(q("fiar-p2")?.textContent).toContain("Thinking");
    app?.frames(120);
    await settle();
    expect(q("fiar-p1")?.dataset.moves).toBe("2");
    expect(q("fiar-p1")?.dataset.enabled).toBe("true");
  });

  it("draws every disc of the bot's seat without touch input", async () => {
    await play("bot", 3);
    drop("p2", 3, 3);
    await settle();
    expect(q("fiar-p1")?.dataset.moves).toBe("0");
  });
});

describe("four in a row view: reduced motion", () => {
  it("drops discs without the fall animation", async () => {
    app = await mountApp({ games: [entry], systemReducedMotion: () => true });
    app.services.router.push("play", {
      slug: "four-in-a-row",
      mode: "friend",
      level: null,
      seed: 5,
    });
    await settle();
    await settle();
    app.frames(200);
    await settle();
    drop("p1", 3, 3);
    await settle();
    expect(app.host.querySelector(".fiar-fall")).toBeNull();
  });
});
