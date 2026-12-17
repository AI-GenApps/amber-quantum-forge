import { type Battle, CHAMPION_INFO, CHARGE_MAX, NO_CHAMPION } from "@web-games/crowd-cannon-core";

/** What the DOM overlay shows; refreshed ten times a second, not every frame. */
export interface HudState {
  readonly crowd: number;
  readonly enemies: number;
  /** Tower HP left, 0..1. */
  readonly tower: number;
  readonly integrity: number;
  readonly maxIntegrity: number;
  /** Charge meter, 0..1. */
  readonly charge: number;
  /** Equipped champion 0..5 (0 = none). */
  readonly champion: number;
  /** A champion is on the field right now. */
  readonly championLive: boolean;
  readonly tint: number;
  readonly hasTint: boolean;
  readonly seconds: number;
}

export const hudOf = (b: Battle): HudState => ({
  crowd: b.gx.length,
  enemies: b.ex.length,
  tower: Math.max(0, b.towerHp / b.towerMax),
  integrity: Math.max(0, b.integrity),
  maxIntegrity: b.stats.maxIntegrity,
  charge: Math.min(1, b.charge / CHARGE_MAX),
  champion: b.stats.champion,
  championLive: b.chKind !== NO_CHAMPION,
  tint: b.tint,
  hasTint: b.level.tint,
  seconds: Math.floor(b.tick / 60),
});

const same = (a: HudState, b: HudState): boolean =>
  a.crowd === b.crowd &&
  a.enemies === b.enemies &&
  Math.round(a.tower * 200) === Math.round(b.tower * 200) &&
  a.integrity === b.integrity &&
  Math.round(a.charge * 100) === Math.round(b.charge * 100) &&
  a.championLive === b.championLive &&
  a.tint === b.tint &&
  a.seconds === b.seconds;

/** Keeps the previous object when nothing visible changed, so the overlay does not re-render. */
export const nextHud = (previous: HudState | null, b: Battle): HudState => {
  const next = hudOf(b);
  return previous !== null && same(previous, next) ? previous : next;
};

export const championName = (champion: number): string =>
  champion === NO_CHAMPION ? "No champion" : (CHAMPION_INFO[champion - 1]?.name ?? "Champion");

/** True once the meter is full and a champion can be called. */
export const championReady = (hud: HudState): boolean =>
  hud.champion !== NO_CHAMPION && hud.charge >= 1 && !hud.championLive;

/** The keyboard hint of the landscape HUD: only the keys that do something in this battle. */
export const keyHint = (hud: Pick<HudState, "champion" | "hasTint">): string => {
  const parts = ["Move: arrows or A / D."];
  if (hud.champion !== NO_CHAMPION) parts.push("Space calls the champion.");
  if (hud.hasTint) parts.push("S swaps the light.");
  parts.push("P pauses.");
  return parts.join(" ");
};
