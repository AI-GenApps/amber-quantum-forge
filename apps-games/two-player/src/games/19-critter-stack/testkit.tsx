import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import type { GameModule } from "../../catalog";

export type SeatId = "p1" | "p2";

export const REGION = { width: 390, height: 380 };

/**
 * A mounted stack game for a view test: opens a match, gives each touch zone the rectangle the
 * shell would measure (happy-dom has no layout) and offers small helpers to read the picture.
 */
export const createStackRig = (config: {
  id: number;
  slug: string;
  name: string;
  game: GameModule;
}) => {
  let app: Harness | null = null;
  const q = (id: string): HTMLElement | null =>
    app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
  const inSeat = (seat: SeatId, id: string): HTMLElement | null =>
    app?.host.querySelector<HTMLElement>(`[data-seat='${seat}'] [data-testid='${id}']`) ?? null;
  const zone = (seat: SeatId): HTMLElement => {
    const element = q(`zone-${seat}`);
    if (!element) throw new Error(`no zone for ${seat}`);
    element.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
    return element;
  };
  const rig = {
    q,
    inSeat,
    host: (): Harness => {
      if (!app) throw new Error("rig is not open");
      return app;
    },
    /** Opens the match and runs past the countdown, so the round is playing. */
    async open(
      mode: "friend" | "bot",
      level: 1 | 2 | 3 | null = null,
      extra: { systemReducedMotion?: () => boolean } = {},
    ): Promise<Harness> {
      const entry = makeEntry(config.id, "RP", {
        slug: config.slug,
        name: config.name,
        load: async () => ({ game: config.game }),
      });
      app = await mountApp({ sandbox: [entry], ...extra });
      app.services.router.push("play", { slug: config.slug, mode, level, seed: 5 });
      await settle();
      await settle();
      app.frames(200);
      await settle();
      return app;
    },
    pointer(
      seat: SeatId,
      type: "pointerdown" | "pointermove" | "pointerup",
      id: number,
      x: number,
      y: number,
    ) {
      zone(seat).dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: id,
          clientX: x,
          clientY: y,
        }),
      );
    },
    async run(frames: number): Promise<void> {
      rig.host().frames(frames);
      await settle();
    },
    hoverX: (seat: SeatId): number => Number(inSeat(seat, "hover")?.dataset.x ?? Number.NaN),
    turns: (seat: SeatId): number => Number(inSeat(seat, "hover")?.dataset.turns ?? Number.NaN),
    pieces: (seat: SeatId): number => Number(inSeat(seat, "tower")?.dataset.count ?? Number.NaN),
    active: (seat: SeatId): string => inSeat(seat, `stack-${seat}`)?.dataset.active ?? "",
    close(): void {
      app = null;
      document.body.replaceChildren();
    },
  };
  return rig;
};
