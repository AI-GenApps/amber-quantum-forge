import type { Move, State } from "@web-games/tide-tiles-core";
import type { FeedbackEvent } from "../feedback/events";
import type { TileModel, Tiles } from "./tiles";

export type Mode = "classic" | "daily";

/** A short celebration at a merge cell; purged by the session once it has played. */
export interface Burst {
  readonly id: number;
  readonly cell: number;
  readonly tier: number;
  readonly big: boolean;
}

export interface RunResult {
  readonly mode: Mode;
  readonly date: string | null;
  readonly score: number;
  readonly tier: number;
  readonly swipes: number;
  readonly newBest: boolean;
}

export interface TideFx {
  readonly kind: "rise" | "recede";
  readonly token: number;
}

export interface GameView {
  readonly mode: Mode;
  readonly date: string | null;
  readonly state: State;
  readonly tiles: readonly TileModel[];
  readonly bursts: readonly Burst[];
  readonly tideFx: TideFx | null;
  /** Counts applied swipes and undos; it changes on every board change. */
  readonly token: number;
  readonly over: boolean;
  /** A tier-10 tile was just built: the win sheet is due. */
  readonly winPrompt: boolean;
  readonly undosLeft: number;
  readonly canUndo: boolean;
  readonly best: number;
  readonly result: RunResult | null;
  /** The direction of the last swipe, for the board's accessible description. */
  readonly lastMove: Move | null;
}

export interface Snapshot {
  readonly state: State;
  readonly tiles: Tiles;
}

export interface SessionDeps {
  readonly services: {
    readonly save: import("../save/store").Slot<import("../save/types").Save>;
    readonly meta: import("../save/store").Slot<import("../save/types").Meta>;
    today(): string;
    randomSeed(): number;
  };
  /** True when motion is reduced: no slide wait, no bursts. */
  reduced(): boolean;
  after(ms: number, run: () => void): () => void;
  emit(event: FeedbackEvent): void;
  say(text: string): void;
  /** Told when a run ended and was booked; the online layer submits the daily result and syncs. */
  readonly onRunEnded?: (daily: { date: string; moves: string } | null) => void;
}
