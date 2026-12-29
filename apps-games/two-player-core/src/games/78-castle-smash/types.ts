import type { PerSeat, Seat } from "../../match/seats";

export type SoldierType = "grunt" | "runner" | "heavy";

/** Held finger: down starts a charge, up fires it. */
export type CastleAction =
  | { readonly type: "cancel" }
  | { readonly type: "charge"; readonly on: boolean };

/** One entry of the seeded spawn schedule, the same for both lanes. */
export interface Spawn {
  readonly type: SoldierType;
  /** Sideways wobble in lane units, for drawing only. */
  readonly wobble: number;
}

export interface Soldier {
  readonly id: number;
  readonly type: SoldierType;
  /** Distance from the wall it attacks (0) to the wall it came from (LANE_LENGTH). */
  readonly dist: number;
  readonly hp: number;
  readonly wobble: number;
}

export interface Ball {
  /** Distance from the wall where the ball lands. */
  readonly landing: number;
  /** Steps until it lands. */
  readonly eta: number;
}

export interface Cannon {
  /** The finger is down. */
  readonly held: boolean;
  /** Steps charged so far; counts only once the reload is over. */
  readonly charge: number;
  /** Steps of reload left. */
  readonly reload: number;
  readonly ball: Ball | null;
  /** Shots fired this round. */
  readonly shots: number;
  /** Where the last ball landed, for the dust ring. */
  readonly lastLanding: number | null;
}

export interface CastleState {
  readonly tick: number;
  readonly schedule: readonly Spawn[];
  /** Index of the next soldier to send. */
  readonly nextSpawn: number;
  /** `lanes[seat]` holds the army marching at that seat's wall; that seat's cannon shoots it. */
  readonly lanes: PerSeat<readonly Soldier[]>;
  readonly cannons: PerSeat<Cannon>;
  readonly points: PerSeat<number>;
  /** Order in which seats last had an input accepted; the lower one wins an exact tie. */
  readonly seq: number;
  readonly lastSeq: PerSeat<number>;
  readonly suddenDeath: boolean;
  readonly winner: Seat | null;
}

export interface CannonView {
  readonly held: boolean;
  readonly charge: number;
  /** 0 to 1 while charging, from the charge so far. */
  readonly power: number;
  /** Where a release now would land, as a distance from the wall. */
  readonly range: number;
  readonly reload: number;
  readonly ball: Ball | null;
  readonly shots: number;
  readonly lastLanding: number | null;
}

export interface CastleView {
  readonly you: Seat;
  readonly tick: number;
  readonly points: PerSeat<number>;
  readonly goal: number;
  /** The soldiers marching at your wall. */
  readonly incoming: readonly Soldier[];
  readonly cannon: CannonView;
  /** Only whether the rival's cannon is reloading, never its charge. */
  readonly rivalReload: number;
  /** Steps left before the 120 s guard. */
  readonly timeLeft: number;
  readonly suddenDeath: boolean;
  readonly winner: Seat | null;
}
