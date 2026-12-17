import type { PerSeat } from "../../match/seats";

/** The only action: tap a hole, 0 to 8, numbered the same way in both seat frames. */
export interface MoleAction {
  readonly type: "tap";
  readonly hole: number;
}

/** Relative to the seat that looks: "mine" wears the seat's own colour, "rival" the other one. */
export type MoleKind = "mine" | "rival";

/** One mole in one half of the field. Both halves get the same mole (same id, hole, kind). */
export interface Mole {
  readonly id: number;
  readonly hole: number;
  readonly kind: MoleKind;
  /** Step the mole started to rise. */
  readonly bornAt: number;
  /** Steps the mole stays up (set when it is born, from the leader's score at that time). */
  readonly life: number;
  /** Step it was hit, or null while it is still untouched. */
  readonly hitAt: number | null;
}

export interface MoleState {
  readonly tick: number;
  readonly scores: PerSeat<number>;
  /** Moles per half: `moles.p1` is the bottom seat's field, `moles.p2` the top seat's. */
  readonly moles: PerSeat<readonly Mole[]>;
  /** Steps until the next wave. */
  readonly nextWave: number;
  /** Moles born so far; the next mole gets this id. */
  readonly born: number;
  readonly winner: "p1" | "p2" | null;
}

/** What a seat sees: its own half only, with kinds relative to itself, plus both scores. */
export interface MoleView {
  readonly you: "p1" | "p2";
  readonly tick: number;
  readonly scores: PerSeat<number>;
  readonly moles: readonly Mole[];
  readonly winner: "p1" | "p2" | null;
}
