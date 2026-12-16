import type { Seat } from "@web-games/two-player-core";
import {
  mirrorZone,
  REVEAL_TICKS,
  type SpotView,
  type Zone,
} from "@web-games/two-player-core/games/38-spot-kicks";

export interface PitchLayout {
  readonly width: number;
  readonly height: number;
  readonly goal: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** The penalty spot, where the ball waits. */
  readonly spot: { readonly x: number; readonly y: number };
  readonly historyY: number;
}

export const pitchLayout = (size: { width: number; height: number }): PitchLayout => {
  const goalW = Math.min(size.width - 48, 300);
  const goalH = Math.max(64, Math.min(110, size.height * 0.27));
  const goalY = 54;
  const spotY = Math.min(size.height - 92, goalY + goalH + 118);
  return {
    width: size.width,
    height: size.height,
    goal: { x: (size.width - goalW) / 2, y: goalY, w: goalW, h: goalH },
    spot: { x: size.width / 2, y: spotY },
    historyY: size.height - 22,
  };
};

const ORDER: readonly Zone[] = ["L", "C", "R"];

/** Centre of a zone's third of the goal mouth. */
export const zonePoint = (layout: PitchLayout, zone: Zone): { x: number; y: number } => {
  const { goal } = layout;
  const index = ORDER.indexOf(zone);
  return { x: goal.x + (goal.w / 3) * (index + 0.5), y: goal.y + goal.h * 0.55 };
};

export interface RevealPlan {
  /** The kick's zone and the dive's zone as this seat sees the goal; null when there was none. */
  readonly shot: Zone | null;
  readonly dive: Zone | null;
}

/**
 * The reveal in this seat's own frame. The record keeps the kick in the kicker's frame and the dive
 * in the keeper's, so the keeper's picture is the mirror of the kicker's.
 */
export const revealFor = (view: SpotView): RevealPlan | null => {
  const current = view.current;
  if (!current) return null;
  if (view.role === "kicker") return { shot: current.kick, dive: current.diveInKickerFrame };
  return { shot: current.kick === null ? null : mirrorZone(current.kick), dive: current.dive };
};

export interface Flight {
  /** 0 to 1: how far the ball has travelled from the spot. */
  readonly ball: number;
  /** 0 to 1: how far the keeper has dived. */
  readonly dive: number;
}

/** Run-up and dive progress. With reduced motion the picture jumps to where it ends. */
export const flightOf = (view: SpotView, reducedMotion: boolean): Flight => {
  if (view.phase === "result" || reducedMotion) return { ball: 1, dive: 1 };
  if (view.phase !== "reveal") return { ball: 0, dive: 0 };
  const t = view.elapsed / REVEAL_TICKS;
  return { ball: Math.min(1, t / 0.6), dive: Math.min(1, t / 0.5) };
};

/** One name for a seat's role this kick, for the label and the hint. */
export const roleName = (seat: Seat, view: SpotView): string =>
  view.kicker === seat ? "Kicker" : "Keeper";

/** Steps since the ball reached the goal: the reveal lands it at 60% of its run. */
export const sinceLanding = (view: SpotView): number => {
  const landing = Math.round(REVEAL_TICKS * 0.6);
  if (view.phase === "result") return REVEAL_TICKS - landing + view.elapsed;
  if (view.phase === "reveal") return Math.max(0, view.elapsed - landing);
  return 0;
};
