import type {
  Color,
  GameResultToken,
  GameStatus,
  Move,
  PersonaId,
  Position,
  Square,
} from "@web-games/chess-core";
import type { FeedbackEvent } from "../feedback/feedback";
import type { GameMode } from "../save/types";
import type { ChessState } from "../state/chess-state";
import type { Signal } from "../state/signal";
import type { AiRunner } from "./ai-runner";

export type FinishReason =
  | "checkmate"
  | "stalemate"
  | "threefold"
  | "fifty-move"
  | "insufficient-material"
  | "resign"
  | "agreed";

export interface FinishedView {
  readonly token: GameResultToken;
  readonly reason: FinishReason;
  readonly rated: boolean;
  readonly ratingDelta: number | null;
  readonly rating: number | null;
  readonly moves: number;
}

export interface SquarePair {
  readonly from: Square;
  readonly to: Square;
}

export interface GameView {
  readonly position: Position;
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
}

export interface GameSetup {
  readonly mode: GameMode;
  readonly opponent: PersonaId | null;
  readonly playerColor: Color;
  readonly seed: number;
  readonly startedOn: string;
}

export interface ControllerDeps {
  readonly state: ChessState;
  readonly runner: AiRunner;
  readonly announce: (text: string) => void;
  readonly emit: (event: FeedbackEvent) => void;
}

export interface GameController {
  readonly view: Signal<GameView>;
  readonly setup: GameSetup;
  play(move: Move): boolean;
  undo(): boolean;
  requestHint(): boolean;
  resign(): void;
  offerDraw(): "accepted" | "declined";
  start(): Promise<void>;
  dispose(): void;
}
