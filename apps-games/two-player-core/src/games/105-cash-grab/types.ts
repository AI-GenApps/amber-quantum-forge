import type { PerSeat, Seat } from "../../match/seats";

export type LootKind = "coin" | "note";

/** One finger of a seat on the table: a pointer id, its place and the piece it is on (if any). */
export interface Finger {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly loot: number | null;
}

export interface Loot {
  readonly id: number;
  readonly kind: LootKind;
  readonly x: number;
  readonly y: number;
  /** The seat whose finger landed first. A note with one finger is claimed but not lifted yet. */
  readonly holder: Seat | null;
  /** True while the piece follows its fingers (a coin with one, a note with two). */
  readonly lifted: boolean;
  /** True once a seat has let go of it without banking it. */
  readonly dropped: boolean;
  readonly droppedAt: number | null;
}

/** What happened in the last step, for sound and effects. Positions are in the state frame. */
export type CashEvent =
  | {
      readonly type: "bank";
      readonly seat: Seat;
      readonly kind: LootKind;
      readonly value: number;
      readonly x: number;
      readonly y: number;
    }
  | { readonly type: "spawn"; readonly id: number }
  | { readonly type: "grab"; readonly seat: Seat; readonly id: number }
  | { readonly type: "drop"; readonly seat: Seat; readonly id: number };

export interface CashState {
  readonly tick: number;
  readonly loot: readonly Loot[];
  readonly fingers: PerSeat<readonly Finger[]>;
  readonly banks: PerSeat<number>;
  readonly nextSpawn: number;
  readonly nextId: number;
  /** The 30 s are up: the table is swept and the banks are final. */
  readonly over: boolean;
  /** Grabs and drops from inputs since the last step; the next step folds them into `events`. */
  readonly applied: readonly CashEvent[];
  readonly events: readonly CashEvent[];
}

/** Each finger of a seat reports in the seat's own frame (own safe at the bottom). */
export type CashAction =
  | { readonly type: "down"; readonly id: number; readonly x: number; readonly y: number }
  | { readonly type: "move"; readonly id: number; readonly x: number; readonly y: number }
  | { readonly type: "up"; readonly id: number };

export interface LootView {
  readonly id: number;
  readonly kind: LootKind;
  readonly x: number;
  readonly y: number;
  readonly holder: "you" | "rival" | null;
  readonly lifted: boolean;
  readonly dropped: boolean;
  readonly droppedAt: number | null;
}

/** One seat's data in its own frame: its safe at the bottom, x growing to its right. */
export interface CashView {
  readonly you: Seat;
  readonly tick: number;
  readonly ticksLeft: number;
  readonly over: boolean;
  readonly banks: PerSeat<number>;
  readonly loot: readonly LootView[];
  /** This seat's own fingers only. */
  readonly fingers: readonly Finger[];
  /** Last step's events, with positions in this seat's frame. */
  readonly events: readonly CashEvent[];
}
