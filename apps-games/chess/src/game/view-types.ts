import type {
  ClockState,
  Color,
  GameResultToken,
  GameStatus,
  Move,
  PersonaId,
  Position,
  Square,
  TimeControl,
} from "@web-games/chess-core";
import type { FeedbackEvent } from "../feedback/feedback";
import type { GameMode } from "../save/types";
import type { ChessState } from "../state/chess-state";
import type { Signal } from "../state/signal";
import type { AiRunner } from "./ai-runner";
import type { CapturedPiece } from "./capture-history";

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
  readonly timeControl: TimeControl | null;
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
  readonly time: TimeControl | null;
  readonly faceToFace: boolean;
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
  resign(): void;
  pause(): void;
  resume(): void;
  checkpoint(): void;
  offerDraw(): "accepted" | "declined";
  start(): Promise<void>;
  dispose(): void;
}
