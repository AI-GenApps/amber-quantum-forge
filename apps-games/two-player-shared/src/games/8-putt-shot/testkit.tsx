import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { GameModule } from "../../catalog";
import { frameOf, type Pt, sidePlace, topPlace } from "./frame";

export type Seat = "p1" | "p2";
export const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** The seat region the tests use: the shell's own fallback size, where one picture point is one pixel. */
export const SEAT = { width: 390, height: 380 } as const;

export interface RigSpec {
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  /** The test-id prefix of the game's seat root: `putt`, `mini` or `kick`. */
  readonly prefix: string;
  readonly game: GameModule;
  /** Which way the course is drawn: tells the tests where a ball is in the picture. */
  readonly plane: "side" | "top";
}

/** Test helpers shared by the three putt views: open a match, find parts, touch like a player. */
export const createRig = (spec: RigSpec) => {
  let app: Harness | null = null;
  const host = (): Harness => {
    if (!app) throw new Error("open a match first");
    return app;
  };
  const q = (id: string): HTMLElement | null =>
    app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
  const inSeat = (seat: Seat, id: string): HTMLElement | null =>
    app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;
  const root = (seat: Seat): HTMLElement | null => q(`${spec.prefix}-${seat}`);

  /** The seat whose turn it is, read from the views. */
  const mover = (): Seat | null =>
    root("p1")?.dataset.turn === "yours"
      ? "p1"
      : root("p2")?.dataset.turn === "yours"
        ? "p2"
        : null;
  const stage = (): string | undefined => root("p1")?.dataset.stage;
  const used = (seat: Seat): number => Number(inSeat(seat, `panel-${seat}`)?.dataset.used);
  const seatOf = (id: string): Seat => (id.endsWith("p2") ? "p2" : "p1");

  /** A pointer event for a point in the seat's own frame; the top seat's region is turned half a turn. */
  const pointer = (seat: Seat, type: string, id: number, at: Pt): void => {
    const zone = q(`zone-${seat}`);
    if (!zone) throw new Error(`no zone for ${seat}`);
    zone.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: SEAT.width,
        bottom: SEAT.height,
        width: SEAT.width,
        height: SEAT.height,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const x = seat === "p2" ? SEAT.width - at.x : at.x;
    const y = seat === "p2" ? SEAT.height - at.y : at.y;
    zone.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: x,
        clientY: y,
      }),
    );
  };

  /** Where a seat's own ball is, in the seat's pixels (the seat is the test size, so scale is one). */
  const ballAt = (seat: Seat): Pt => {
    const ball = inSeat(seat, `ball-${seat}`);
    if (!ball) throw new Error(`no ball for ${seat}`);
    const place = spec.plane === "side" ? sidePlace({ width: 160 }) : topPlace({ width: 100 });
    const picture = place.at(Number(ball.dataset.x), Number(ball.dataset.y));
    return frameOf(null, SEAT).toSeat(picture);
  };

  /** Presses on the ball, drags by `by` and lifts. */
  const pull = (seat: Seat, by: Pt, id = 1): void => {
    const from = ballAt(seat);
    pointer(seat, "pointerdown", id, from);
    pointer(seat, "pointermove", id, { x: from.x + by.x, y: from.y + by.y });
    pointer(seat, "pointerup", id, { x: from.x + by.x, y: from.y + by.y });
  };

  const open = async (
    mode: "friend" | "bot",
    level: 1 | 2 | 3 | null = null,
    reduced = false,
    seed = 4,
  ): Promise<Harness> => {
    const entry = makeEntry(spec.id, "AS", {
      slug: spec.slug,
      name: spec.name,
      load: async () => ({ game: spec.game }),
    });
    app = await mountApp({
      games: [entry],
      ...(reduced ? { systemReducedMotion: () => true } : {}),
    });
    app.services.router.push("play", { slug: spec.slug, mode, level, seed });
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

  /** Runs display frames until `done` holds (or the limit), letting Preact flush now and then. */
  const until = async (done: () => boolean, limit = 900, chunk = 15): Promise<boolean> => {
    for (let i = 0; i < limit && !done(); i += chunk) {
      host().frames(chunk);
      await settle();
    }
    return done();
  };

  return {
    host,
    q,
    inSeat,
    root,
    mover,
    stage,
    used,
    seatOf,
    pointer,
    ballAt,
    pull,
    open,
    until,
    close: (): void => {
      app = null;
      document.body.replaceChildren();
    },
  };
};
