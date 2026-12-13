import type {
  ClockState,
  Color,
  GameResultToken,
  GameStatus,
  Move,
  PersonaId,
  Position,
  Square,
  TimeSetting,
} from "@web-games/chess-core";
import type { FeedbackEvent } from "../feedback/feedback";
import type { GameMode, PlayerNames, StartMode } from "../save/types";
import type { ChessState } from "../state/chess-state";
import type { Signal } from "../state/signal";
import type { AiRunner } from "./ai-runner";
import type { CapturedPiece } from "./capture-history";
import type { Crowns } from "./crowns";

export type FinishReason =
  | "checkmate"
  | "stalemate"
  | "threefold"
  | "fifty-move"
  | "insufficient-material"
  | "resign"
  | "agreed"
  | "timeout"
  | "timeout-draw";

export interface FinishedView {
  readonly token: GameResultToken;
  readonly reason: FinishReason;
  readonly rated: boolean;
  readonly ratingDelta: number | null;
  readonly rating: number | null;
  readonly moves: number;
  /** The clock setting the game ran with: none, one control or one per side. */
  readonly timeControl: TimeSetting;
  /** Hints taken in the game (vs the computer). */
  readonly hintsUsed?: number | undefined;
  /** Takebacks in the game: one undo is one takeback. */
  readonly undosUsed?: number | undefined;
  /** vs the computer: the evaluation bar was on at some point (casual, no crown). */
  readonly assisted?: boolean | undefined;
  /** Crowns earned; set only for a win against the computer, otherwise null. */
  readonly crowns?: Crowns | null | undefined;
  /** The crowns beat the best stored for this bot. */
  readonly newBest?: boolean | undefined;
}

export interface SquarePair {
  readonly from: Square;
  readonly to: Square;
}

export interface GameView {
  readonly position: Position;
  readonly captures: readonly CapturedPiece[];
  readonly sans: readonly string[];
  readonly turn: Color;
  readonly status: GameStatus;
  readonly lastMove: SquarePair | null;
  readonly checkSquare: Square | null;
  readonly legal: readonly Move[];
  readonly thinking: boolean;
  readonly interactive: boolean;
  readonly hintsLeft: number;
  readonly hint: SquarePair | null;
  readonly canUndo: boolean;
  readonly rated: boolean;
  readonly finished: FinishedView | null;
  readonly slide: (SquarePair & { readonly key: number }) | null;
  /** Castling: where the rook went; `slide` then carries the king's own squares. */
  readonly rookSlide?: (SquarePair & { readonly key: number }) | null | undefined;
  readonly note: string | null;
  readonly resetKey: number;
  readonly clock: ClockState | null;
  readonly paused: boolean;
}

export interface GameSetup {
  readonly mode: GameMode;
  readonly opponent: PersonaId | null;
  readonly playerColor: Color;
  readonly seed: number;
  readonly startedOn: string;
  readonly time: TimeSetting;
  /** Pass and Play seating: the board stays put and each player has their own bar. Never set for the computer. */
  readonly faceToFace: boolean;
  /** Pass and Play: White first. Absent for games against the computer. */
  readonly names?: PlayerNames | null | undefined;
  /** The position the game started from (standard, handicap or Chess960). */
  readonly startFen?: string | undefined;
  readonly startMode?: StartMode | undefined;
}

export interface ControllerDeps {
  readonly state: ChessState;
  readonly runner: AiRunner;
  readonly announce: (text: string) => void;
  readonly emit: (event: FeedbackEvent) => void;
  readonly now: () => number;
  readonly every: (run: () => void, ms: number) => () => void;
}

export interface GameController {
  readonly view: Signal<GameView>;
  readonly setup: GameSetup;
  play(move: Move): boolean;
  undo(): boolean;
  requestHint(): boolean;
  /** Pass and Play: `side` is who resigns (a face to face player's own bar); defaults to the side to move. */
  resign(side?: Color): void;
  pause(): void;
  resume(): void;
  checkpoint(): void;
  offerDraw(): "accepted" | "declined";
  start(): Promise<void>;
  dispose(): void;
}
