import type { Difficulty, RaceState, RivalId } from "@city-racer/core";
import { ordinal, RACERS } from "./racers";

const HZ = 60;
/** A new place is announced once it has held this long, and stays this long. */
const SETTLE = 0.7 * HZ;
const SHOW = 2 * HZ;
const FINAL = 2.5 * HZ;
/** Metres round the player within which traffic is on the small map. */
const NEAR = 220;

export interface RaceHud {
  place: number;
  of: number;
  lap: number;
  laps: number;
  /** Seconds since GO. */
  time: number;
  gap: { name: string; seconds: number } | undefined;
  /** A short word in the middle: a new place or the last lap. */
  message: string | undefined;
  behind: RivalId | undefined;
  rivals: { id: RivalId; x: number; z: number }[];
  traffic: { x: number; z: number }[];
}

export interface Results {
  place: number;
  time: number;
  bestLap: number | undefined;
  rows: {
    id: RivalId | "player";
    name: string;
    place: number;
    time: number | undefined;
    estimated: boolean;
  }[];
  /** The level to offer after a win. */
  next: Difficulty | undefined;
}

const placeOf = (state: RaceState) => state.standings.find((s) => s.id === "player")?.place ?? 1;

/** What a race says on screen, which has to be followed step by step. */
export class RaceWatch {
  private ticks = 0;
  private shown = 0;
  private wanted = 0;
  private held = 0;
  private message: { text: string; ticks: number } | undefined;
  private finalSaid = false;

  /** `counting` is whether the countdown was running before this step. */
  step(state: RaceState, counting: boolean, laps: number): void {
    if (this.message && --this.message.ticks <= 0) this.message = undefined;
    if (counting) {
      this.shown = placeOf(state);
      return;
    }
    if (state.finished) {
      this.message = undefined;
      return;
    }
    this.ticks++;
    const place = placeOf(state);
    this.held = place === this.wanted ? this.held + 1 : 0;
    this.wanted = place;
    if (place !== this.shown && this.held >= SETTLE) {
      this.shown = place;
      this.message = { text: `${ordinal(place)} place`, ticks: SHOW };
    }
    if (!this.finalSaid && laps > 1 && state.lap.lap === laps) {
      this.finalSaid = true;
      this.message = { text: "Final lap", ticks: FINAL };
    }
  }

  hud(state: RaceState, laps: number): RaceHud {
    const { x, z } = state.car.position;
    const gap = state.gap;
    return {
      place: placeOf(state),
      of: state.standings.length,
      lap: Math.min(state.lap.lap, laps),
      laps,
      time: this.ticks / HZ,
      gap: gap && { name: RACERS[gap.id].name, seconds: gap.seconds },
      message: this.message?.text,
      behind: state.behind,
      rivals: state.rivals.map((r) => ({ id: r.id, x: r.car.position.x, z: r.car.position.z })),
      traffic: state.traffic.filter((v) => (v.x - x) ** 2 + (v.z - z) ** 2 < NEAR * NEAR),
    };
  }
}

export function results(state: RaceState, difficulty: Difficulty): Results {
  const rows = state.standings.map((s) => ({
    id: s.id,
    name: RACERS[s.id].name,
    place: s.place,
    time: s.finished,
    estimated: s.estimated,
  }));
  const mine = rows.find((r) => r.id === "player");
  const won = mine?.place === 1;
  return {
    place: mine?.place ?? rows.length,
    time: mine?.time ?? 0,
    bestLap: state.lap.best?.time,
    rows,
    next: won
      ? ({ easy: "medium", medium: "hard", hard: undefined } as const)[difficulty]
      : undefined,
  };
}
