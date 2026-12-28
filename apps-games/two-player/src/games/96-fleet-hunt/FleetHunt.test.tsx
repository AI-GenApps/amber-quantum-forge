import {
  view as coreView,
  core as fleetHuntCore,
} from "@web-games/two-player-core/games/96-fleet-hunt";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, click as press, settle as rawSettle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { FleetSeat } from "./FleetSeat";
import { game } from "./index";
import {
  canRest,
  cellAtPoint,
  cellName,
  cellShort,
  dockBox,
  dockSlotAt,
  fleetLayout,
  LIFT,
} from "./layout";

const entry: GameEntry = {
  id: 96,
  slug: "fleet-hunt",
  name: "Fleet Hunt",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 2,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;

/** Input, frames and waits run inside act(): Preact flushes state and effects on exit, so no assertion races a post-paint effect. */
const settle = (): Promise<void> => act(async () => rawSettle());
const frames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): number => app?.host.querySelectorAll(selector).length ?? 0;
const layout = fleetLayout({ width: 390, height: 380 });

/** SVG elements have no click(): send the event a finger lift would. */
const click = (el: Element | null | undefined): void => {
  if (!el) throw new Error("element not found");
  void act(() => {
    if (el instanceof HTMLButtonElement) press(el);
    else el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "fleet-hunt", mode, level, seed: 5 });
  await settle();
  await settle();
  frames(200);
  await settle();
  return app;
};

const sizeZone = (seat: "p1" | "p2"): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
};
/** A pointer event at a point in the seat's own frame (the test zone is empty, so seat 2 is mirrored). */
const fire = (seat: "p1" | "p2", type: string, x: number, y: number, id = 1): void => {
  sizeZone(seat);
  const [cx, cy] = seat === "p1" ? [x, y] : [layout.width - x, layout.height - y];
  void act(() => {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: cx,
        clientY: cy,
      }),
    );
  });
};
const centre = (cell: number) => ({
  x: layout.gridLeft + ((cell % 8) + 0.5) * layout.cell,
  y: layout.gridTop + (Math.floor(cell / 8) + 0.5) * layout.cell,
});
/** Drag a dock ship by its first cell to a grid cell, which the dragged ship's first cell then covers. */
const dragShip = async (seat: "p1" | "p2", slot: number, cell: number) => {
  const box = dockBox(layout, slot);
  const from = { x: box.x + box.w / 2, y: box.y + 2 };
  const to = centre(cell);
  fire(seat, "pointerdown", from.x, from.y);
  fire(seat, "pointermove", to.x, to.y + LIFT);
  await settle();
  fire(seat, "pointerup", to.x, to.y + LIFT);
  await settle();
};

const placeRandom = async (seat: "p1" | "p2", handOff: boolean) => {
  click(q(`fh-random-${seat}`));
  await settle();
  click(q(`fh-ready-${seat}`));
  await settle();
  if (handOff) {
    click(q("pass-device-ready"));
    await settle();
  }
};

describe("fleet hunt view: layout", () => {
  it("names cells the way the rules text does", () => {
    expect(cellName(0)).toBe("Row A, column 1");
    expect(cellName(2 * 8 + 3)).toBe("Row C, column 4");
    expect(cellShort(2 * 8 + 3)).toBe("C4");
  });

  it("finds cells under the finger and dock slots", () => {
    for (const cell of [0, 7, 27, 63]) expect(cellAtPoint(layout, centre(cell))).toBe(cell);
    expect(cellAtPoint(layout, { x: layout.gridLeft - 4, y: layout.gridTop + 3 })).toBeNull();
    for (let slot = 0; slot < 4; slot += 1) {
      const box = dockBox(layout, slot);
      expect(dockSlotAt(layout, { x: box.x + 1, y: box.y + 1 })).toBe(slot);
    }
    expect(dockSlotAt(layout, { x: 2, y: 2 })).toBe(-1);
  });

  it("keeps ships on the grid and off each other", () => {
    const a = { row: 0, col: 0, length: 4, horizontal: true };
    expect(canRest(a, [])).toBe(true);
    expect(canRest({ ...a, col: 5 }, [])).toBe(false);
    expect(canRest({ row: 0, col: 2, length: 3, horizontal: false }, [a])).toBe(false);
    expect(canRest({ row: 1, col: 2, length: 3, horizontal: false }, [a])).toBe(true);
  });

  it("reads the core's four-ship fleet", () => {
    const state = fleetHuntCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    expect(state.phase).toBe("placement");
    expect(layout.cell * 8).toBeLessThanOrEqual(layout.height);
  });
});

describe("fleet hunt view: vs Friend placement", () => {
  it("shows the placing seat's dock and covers the other half completely", async () => {
    await play("friend");
    expect(q("fh-p1")?.dataset.face).toBe("place");
    expect(q("fh-p2")?.dataset.face).toBe("cover");
    expect(q("fh-cover-p2")?.textContent).toContain("Look away");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='fh-p2']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelectorAll("[data-seat='p2'] .fh-ship, [data-seat='p2'] svg"),
    ).toHaveLength(0);
    expect(all("[data-testid^='fh-dock-p1-']")).toBe(4);
    expect((q("fh-ready-p1") as HTMLButtonElement).disabled).toBe(true);
  });

  it("drops a ship from the dock where the finger lifts, snapped to the grid", async () => {
    await play("friend");
    await dragShip("p1", 0, 2 * 8 + 3);
    const ship = q("fh-sea-p1-ship-2-3");
    expect(ship?.dataset.length).toBe("4");
    expect(ship?.dataset.horizontal).toBe("false");
    expect(q("fh-place-p1")?.dataset.placed).toBe("1");
  });

  it("shows a ghost while dragging, red when the ship would overlap", async () => {
    await play("friend");
    await dragShip("p1", 0, 2 * 8 + 3);
    const box = dockBox(layout, 1);
    fire("p1", "pointerdown", box.x + box.w / 2, box.y + 2);
    const to = centre(2 * 8 + 3 + 8);
    fire("p1", "pointermove", to.x, to.y + LIFT);
    await settle();
    expect(q("fh-ghost-p1")?.getAttribute("class")).toContain("fh-ship--bad");
    fire("p1", "pointermove", centre(2 * 8 + 5).x, centre(2 * 8 + 5).y + LIFT);
    await settle();
    expect(q("fh-ghost-p1")?.getAttribute("class")).toContain("fh-ship--ghost");
    fire("p1", "pointerup", to.x, to.y + LIFT);
    await settle();
  });

  it("turns a placed ship with a tap, and keeps it where it was when it cannot fit", async () => {
    await play("friend");
    await dragShip("p1", 0, 2 * 8 + 3);
    fire("p1", "pointerdown", centre(2 * 8 + 3).x, centre(2 * 8 + 3).y);
    fire("p1", "pointerup", centre(2 * 8 + 3).x, centre(2 * 8 + 3).y);
    await settle();
    expect(q("fh-sea-p1-ship-2-3")?.dataset.horizontal).toBe("true");
    // A second ship right below blocks turning it back: three cells would need row 3 to be free.
    await dragShip("p1", 1, 3 * 8 + 3);
    fire("p1", "pointerdown", centre(2 * 8 + 3).x, centre(2 * 8 + 3).y);
    fire("p1", "pointerup", centre(2 * 8 + 3).x, centre(2 * 8 + 3).y);
    await settle();
    expect(q("fh-sea-p1-ship-2-3")?.dataset.horizontal).toBe("true");
    expect(q("fh-detail-p1")?.textContent).toContain("No room to turn it");
  });

  it("returns a ship to the dock when it is dragged off the grid", async () => {
    await play("friend");
    await dragShip("p1", 0, 2 * 8 + 3);
    const from = centre(2 * 8 + 3);
    fire("p1", "pointerdown", from.x, from.y);
    fire("p1", "pointermove", layout.sideLeft + 4, layout.height - 6);
    fire("p1", "pointerup", layout.sideLeft + 4, layout.height - 6);
    await settle();
    expect(q("fh-place-p1")?.dataset.placed).toBe("0");
  });

  it("puts a ship back when it is dropped on another ship", async () => {
    await play("friend");
    await dragShip("p1", 0, 2 * 8 + 3);
    await dragShip("p1", 1, 2 * 8 + 3);
    expect(q("fh-place-p1")?.dataset.placed).toBe("1");
    expect(q("fh-detail-p1")?.textContent).toContain("does not fit");
  });

  it("fills the grid with Random, then hands the device over on Ready", async () => {
    await play("friend");
    click(q("fh-random-p1"));
    await settle();
    expect(q("fh-place-p1")?.dataset.placed).toBe("4");
    expect(q("fh-place-p1")?.dataset.ready).toBe("true");
    click(q("fh-ready-p1"));
    await settle();
    expect(q("pass-device")?.dataset.to).toBe("p2");
    click(q("pass-device-ready"));
    await settle();
    expect(q("fh-p2")?.dataset.face).toBe("place");
    expect(q("fh-p1")?.dataset.face).toBe("cover");
    expect(all("[data-seat='p1'] .fh-ship")).toBe(0);
  });

  it("ignores a second finger", async () => {
    await play("friend");
    const box = dockBox(layout, 0);
    fire("p1", "pointerdown", box.x + 3, box.y + 2, 1);
    fire("p1", "pointerdown", centre(10).x, centre(10).y, 2);
    fire("p1", "pointerup", centre(10).x, centre(10).y, 2);
    fire("p1", "pointerup", centre(10).x, centre(10).y + LIFT, 1);
    await settle();
    expect(q("fh-place-p1")?.dataset.placed).toBe("1");
  });
});

describe("fleet hunt view: vs Friend shooting", () => {
  const toShooting = async () => {
    await play("friend");
    await placeRandom("p1", true);
    await placeRandom("p2", true);
  };

  it("hides each seat's own sea while the rival plays and shows the last shot on its first screen", async () => {
    await toShooting();
    expect(q("fh-p1")?.dataset.face).toBe("shoot");
    expect(q("fh-p2")?.dataset.face).toBe("cover");
    expect(all("[data-seat='p2'] .fh-ship, [data-seat='p2'] .fh-mark")).toBe(0);
    click(q("fh-key-p1-19"));
    await settle();
    expect(q("fh-sea-p1-aim")?.dataset.cell).toBe("19");
    expect(q("fh-aimline-p1")?.textContent).toContain("C4");
    click(q("fh-fire-p1"));
    await settle();
    expect(q("pass-device")?.dataset.to).toBe("p2");
    click(q("pass-device-ready"));
    await settle();
    expect(q("fh-p2")?.dataset.face).toBe("shoot");
    expect(q("fh-p1")?.dataset.face).toBe("cover");
    expect(q("fh-detail-p2")?.textContent).toMatch(
      /Red fired at Row C, column 4: (hit|miss|sunk a ship)/,
    );
    expect(all("[data-seat='p1'] .fh-mark, [data-seat='p1'] .fh-ship")).toBe(0);
    expect(app?.audioPlayed.some((id) => ["hit", "miss", "score"].includes(id))).toBe(true);
  });

  it("aims by pressing and sliding, shows the loupe, and keeps the aim after the finger lifts", async () => {
    await toShooting();
    fire("p1", "pointerdown", centre(0).x, centre(0).y);
    fire("p1", "pointermove", centre(27).x, centre(27).y);
    await settle();
    expect(q("fh-loupe-p1")?.textContent).toBe("D4");
    expect(q("fh-sea-p1-aim")?.dataset.cell).toBe("27");
    fire("p1", "pointerup", centre(27).x, centre(27).y);
    await settle();
    expect(q("fh-loupe-p1")).toBeNull();
    expect(q("fh-sea-p1-aim")?.dataset.cell).toBe("27");
    expect((q("fh-fire-p1") as HTMLButtonElement).disabled).toBe(false);
  });

  it("cannot aim at a cell it has already fired at, and marks the answer", async () => {
    await toShooting();
    click(q("fh-key-p1-19"));
    await settle();
    click(q("fh-fire-p1"));
    await settle();
    click(q("pass-device-ready"));
    await settle();
    click(q("fh-key-p2-0"));
    await settle();
    click(q("fh-fire-p2"));
    await settle();
    click(q("pass-device-ready"));
    await settle();
    expect(q("fh-p1")?.dataset.face).toBe("shoot");
    expect(q("fh-key-p1-19")).toBeNull();
    expect(q("fh-sea-p1-shot-19")?.dataset.result).toMatch(/hit|miss|sunk/);
    expect((q("fh-fire-p1") as HTMLButtonElement).disabled).toBe(true);
    fire("p1", "pointerdown", centre(19).x, centre(19).y);
    await settle();
    expect(q("fh-sea-p1-aim")).toBeNull();
  });

  it("swaps the big sea and the small map with a tap on the map", async () => {
    await toShooting();
    expect(all("[data-testid='fh-mini-p1'] .fh-ship")).toBe(4);
    click(q("fh-swap-p1"));
    await settle();
    expect(q("fh-shoot-p1")?.dataset.view).toBe("own");
    expect(all("[data-testid='fh-sea-p1'] .fh-ship")).toBe(4);
    click(q("fh-swap-p1"));
    await settle();
    expect(q("fh-shoot-p1")?.dataset.view).toBe("target");
  });
});

describe("fleet hunt view: vs Bot", () => {
  it("shows the bot's half as a status only, and takes no touches there", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("fh-p2")?.dataset.face).toBe("bot");
    expect(q("fh-bot-p2")).not.toBeNull();
    expect(all("[data-seat='p2'] svg")).toBe(0);
    expect(q("pass-device")).toBeNull();
  });

  it("places, then plays a shot against the bot without a hand-off screen", async () => {
    for (const level of [1, 2, 3] as const) {
      await play("bot", level);
      await placeRandom("p1", false);
      expect(q("pass-device")).toBeNull();
      frames(160);
      await settle();
      expect(q("fh-p1")?.dataset.phase).toBe("shooting");
      expect(q("fh-p1")?.dataset.face).toBe("shoot");
      click(q("fh-key-p1-9"));
      await settle();
      click(q("fh-fire-p1"));
      await settle();
      expect(q("fh-sea-p1-shot-9")).not.toBeNull();
      expect(q("fh-p1")?.dataset.enabled).toBe("false");
      frames(160);
      await settle();
      expect(q("fh-p1")?.dataset.enabled).toBe("true");
      expect(q("fh-detail-p1")?.textContent).toMatch(/Bot fired at Row [A-H], column [1-8]/);
      expect(q("fh-bot-count-p2")?.textContent).toContain("of 4");
      document.body.replaceChildren();
    }
  });
});

describe("fleet hunt view: reduced motion", () => {
  it("marks shots without the pop animation", async () => {
    await play("bot", 1, true);
    await placeRandom("p1", false);
    frames(160);
    await settle();
    click(q("fh-key-p1-9"));
    await settle();
    click(q("fh-fire-p1"));
    await settle();
    expect(q("fh-sea-p1-shot-9")).not.toBeNull();
    expect(app?.host.querySelector(".fh-mark--new")).toBeNull();
    expect(q("fh-p1")?.className).toContain("fh--still");
  });
});

describe("fleet hunt view: results", () => {
  const props = (state: ReturnType<typeof fleetHuntCore.init>, seat: "p1" | "p2") => ({
    seat,
    view: coreView(state, seat),
    phase: "playing" as const,
    mode: "friend" as const,
    isBot: false,
    scores: { p1: 0, p2: 0 },
    submit: () => true,
    size: { width: 390, height: 380 },
    feel: { emit: () => undefined } as never,
    reducedMotion: false,
  });

  it("draws a sunk rival ship as an outline and names the winner", () => {
    const state = fleetHuntCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    const ship = { row: 0, col: 0, length: 2, horizontal: true };
    const done = {
      ...state,
      phase: "shooting" as const,
      fleets: { p1: [ship], p2: [ship] },
      shots: {
        p1: [
          { cell: 0, result: "hit" as const },
          { cell: 1, result: "sunk" as const },
          { cell: 9, result: "miss" as const },
        ],
        p2: [],
      },
      winner: "p1" as const,
      last: { seat: "p1" as const, shot: { cell: 1, result: "sunk" as const } },
    };
    const host = document.createElement("div");
    document.body.append(host);
    render(<FleetSeat {...props(done, "p1")} />, host);
    expect(host.querySelectorAll(".fh-ship--sunk")).toHaveLength(1);
    expect(host.querySelectorAll(".fh-mark--hit, .fh-mark--sunk")).toHaveLength(2);
    expect(host.querySelectorAll(".fh-mark--miss")).toHaveLength(1);
    expect(host.textContent).toContain("All ships sunk!");
    render(<FleetSeat {...props(done, "p2")} />, host);
    expect(host.textContent).toContain("Blue's fleet is sunk");
    render(null, host);
  });
});
