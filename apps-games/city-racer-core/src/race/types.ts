import type { CarState } from "@city-drive/core";

export type RaceMode = "race" | "trial";
export type Difficulty = "easy" | "medium" | "hard";

/** The three rivals, always in this order. */
export const RIVALS = ["vesper", "juno", "marlow"] as const;
export type RivalId = (typeof RIVALS)[number];

export const TRAFFIC_KINDS = ["taxi", "saloon", "van", "truck", "bus"] as const;
export type TrafficKind = (typeof TRAFFIC_KINDS)[number];

export interface RaceSetup {
  mode: RaceMode;
  difficulty: Difficulty;
  /** Same setup, seed and inputs give the same race. */
  seed: number;
  laps: number;
}

export interface RivalState {
  id: RivalId;
  car: CarState;
  braking: boolean;
  drifting: boolean;
  /** Speed (m/s) a wall took off it this step. */
  hit: number;
  /** Just put back on the road: drawn see-through and touches nothing. */
  ghost: boolean;
  /** True for the step in which it was put back, so the picture jumps there. */
  respawned: boolean;
}

/** A city vehicle, standing on the road at y = 0. Its place in the list never changes. */
export interface TrafficState {
  kind: TrafficKind;
  /** Index into the kind's paint colours. */
  paint: number;
  x: number;
  z: number;
  /** Unit direction of the nose. */
  fx: number;
  fz: number;
  /** Metres per second. */
  speed: number;
  braking: boolean;
  /** Both indicators flash after a knock. */
  hazard: boolean;
}

export interface Standing {
  id: RivalId | "player";
  place: number;
  /** Metres raced since the start line; negative on the grid. */
  distance: number;
  /** Seconds, once it has finished. */
  finished: number | undefined;
  /** True when the time was worked out instead of driven. */
  estimated: boolean;
}

/** A knock between two vehicles in the last step. */
export interface ContactEvent {
  x: number;
  z: number;
  /** Closing speed, m/s. */
  speed: number;
  /** True when the player's car was one of the two. */
  player: boolean;
}
