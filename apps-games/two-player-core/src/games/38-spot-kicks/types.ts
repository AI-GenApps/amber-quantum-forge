import type { PerSeat, Seat } from "../../match/seats";

/** A goal zone: left, centre or right, in the frame of whoever names it. */
export type Zone = "L" | "C" | "R";
export type KickResult = "goal" | "saved" | "miss";
export type SpotPhase = "commit" | "reveal" | "result";

/** One finished kick. Public once it has been revealed. */
export interface KickRecord {
  /** 0-based kick number. */
  readonly n: number;
  readonly kicker: Seat;
  /** The kicker's zone as the kicker sees the goal; null if the kicker never locked. */
  readonly kick: Zone | null;
  /** The keeper's dive as the keeper sees the goal; null if the keeper never locked. */
  readonly dive: Zone | null;
  /** The keeper's dive in the kicker's frame (left and right swapped); null for no dive. */
  readonly diveInKickerFrame: Zone | null;
  readonly result: KickResult;
}

export interface SpotState {
  readonly tick: number;
  readonly firstSeat: Seat;
  readonly phase: SpotPhase;
  /** Steps since the phase began. */
  readonly phaseTick: number;
  /** 0-based number of the kick being played. */
  readonly n: number;
  /** True while the open kick is the one replay after a void commit span. */
  readonly replay: boolean;
  /** Locks for the open kick, each in the sender's own frame. Hidden from the rival. */
  readonly kickLock: Zone | null;
  readonly diveLock: Zone | null;
  readonly history: readonly KickRecord[];
  readonly goals: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
}

export type SpotAction =
  | { readonly type: "kick"; readonly zone: Zone }
  | { readonly type: "dive"; readonly zone: Zone };

export interface SpotView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: SpotPhase;
  /** Steps since the commit span opened (or since the phase began, after it). */
  readonly elapsed: number;
  /** 0-based kick number; with `replay` it names the commit span. */
  readonly kickIndex: number;
  readonly replay: boolean;
  readonly kicker: Seat;
  readonly role: "kicker" | "keeper";
  /** Whether each seat has locked; the zone itself stays hidden until the reveal. */
  readonly locked: PerSeat<boolean>;
  /** The seat's own lock, in its own frame. */
  readonly mine: Zone | null;
  /** The kick being revealed (reveal and result phases), else null. */
  readonly current: KickRecord | null;
  /** Every finished kick, newest last. Public. */
  readonly history: readonly KickRecord[];
  readonly goals: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
}
