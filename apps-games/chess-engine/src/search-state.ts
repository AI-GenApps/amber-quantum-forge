import type { Board } from "./board";
import { see } from "./see";
import type { TranspositionTable } from "./tt";
import { F_CAPTURE, F_EP, MAX_MOVES, MAX_PLY, movePromo, PAWN, QUEEN } from "./types";

export interface SearchLimits {
  depth?: number;
  nodes?: number;
  movetime?: number;
  infinite?: boolean;
  wtime?: number;
  btime?: number;
  winc?: number;
  binc?: number;
  movestogo?: number;
}

export interface InfoLine {
  depth: number;
  seldepth: number;
  score: number;
  bound: "exact" | "lower" | "upper";
  nodes: number;
  nps: number;
  time: number;
  pv: number[];
  hashfull: number;
}

export interface SearchResult {
  bestMove: number;
  ponderMove: number;
  score: number;
  depth: number;
  seldepth: number;
  nodes: number;
  time: number;
  pv: number[];
}

const VICTIM = [0, 100, 320, 330, 500, 900, 0, 0] as const;
const HISTORY_LIMIT = 16000;

export const SCORE_TT = 2_000_000;
export const SCORE_GOOD_CAPTURE = 1_000_000;
export const SCORE_PROMOTION = 900_000;
export const SCORE_KILLER = 800_000;
export const SCORE_COUNTER = 700_000;
export const SCORE_BAD_CAPTURE = -60_000;

// Everything a running search owns: heuristics tables, per-ply scratch space and the clock.
export class SearchState {
  readonly moves = new Int32Array(MAX_PLY * MAX_MOVES);
  readonly scores = new Int32Array(MAX_PLY * MAX_MOVES);
  readonly staticEval = new Int16Array(MAX_PLY + 8);
  readonly killers = new Int32Array(MAX_PLY * 2);
  readonly history = new Int32Array(16 * 128);
  readonly counters = new Int32Array(16 * 128);
  readonly moveKey = new Int32Array(MAX_PLY + 8);
  readonly pvTable = new Int32Array(MAX_PLY * MAX_PLY);
  readonly pvLength = new Int32Array(MAX_PLY);
  readonly quiets = new Int32Array(MAX_PLY * 64);
  readonly inCheckAt = new Uint8Array(MAX_PLY + 8);
  readonly ttMoveAt = new Int32Array(MAX_PLY + 8);
  readonly rootOrder = new Int32Array(MAX_MOVES);
  readonly iterMoves = new Int32Array(MAX_MOVES);
  readonly iterScores = new Int32Array(MAX_MOVES);
  rootCount = 0;
  iterCount = 0;
  rootBest = 0;
  rootBestSet = false;
  canAbort = true;
  sliceStart = 0;
  deepNodes = 0;
  nodes = 0;
  seldepth = 0;
  aborted = false;
  rootHply = 0;
  startTime = 0;
  hardDeadline = Number.POSITIVE_INFINITY;
  nodeLimit = Number.POSITIVE_INFINITY;
  shouldStop: () => boolean = () => false;

  constructor(
    readonly board: Board,
    readonly tt: TranspositionTable,
  ) {}

  resetHeuristics(): void {
    this.killers.fill(0);
    this.history.fill(0);
    this.counters.fill(0);
    this.moveKey.fill(0);
  }

  ageHistory(): void {
    for (let i = 0; i < this.history.length; i++)
      this.history[i] = (this.history[i] as number) >> 1;
  }

  checkLimits(): void {
    if (!this.canAbort) return;
    if (
      this.nodes >= this.nodeLimit ||
      performance.now() >= this.hardDeadline ||
      this.shouldStop()
    ) {
      this.aborted = true;
    }
  }

  isDraw(ply: number): boolean {
    const b = this.board;
    if (b.halfmove >= 100 && ply > 0 && !b.inCheck()) return true;
    return b.isRepetition(this.rootHply) || b.insufficientMaterial();
  }

  scoreMoves(base: number, count: number, ttMove: number, ply: number): void {
    const b = this.board;
    const { moves, scores, killers, history } = this;
    const killerOne = killers[ply * 2] as number;
    const killerTwo = killers[ply * 2 + 1] as number;
    const previous = ply > 0 ? (this.moveKey[ply - 1] as number) : 0;
    const counter = previous !== 0 ? (this.counters[previous] as number) : 0;
    for (let i = base; i < base + count; i++) {
      const move = moves[i] as number;
      if (move === ttMove) {
        scores[i] = SCORE_TT;
        continue;
      }
      const from = move & 127;
      const to = (move >> 7) & 127;
      const piece = b.sq[from] as number;
      if (move & F_CAPTURE) {
        const victim = move & F_EP ? PAWN : (b.sq[to] as number) & 7;
        const order = (VICTIM[victim] as number) * 8 - (piece & 7);
        const value =
          (VICTIM[victim] as number) >= (VICTIM[piece & 7] as number) || see(b, move) >= 0;
        scores[i] = (value ? SCORE_GOOD_CAPTURE : SCORE_BAD_CAPTURE) + order;
      } else if (movePromo(move) !== 0) {
        scores[i] = movePromo(move) === QUEEN ? SCORE_PROMOTION : SCORE_BAD_CAPTURE - 1000;
      } else if (move === killerOne) {
        scores[i] = SCORE_KILLER + 1;
      } else if (move === killerTwo) {
        scores[i] = SCORE_KILLER;
      } else if (move === counter) {
        scores[i] = SCORE_COUNTER;
      } else {
        scores[i] = history[(piece << 7) | to] as number;
      }
    }
  }

  pick(base: number, count: number, index: number): number {
    const { moves, scores } = this;
    const end = base + count;
    let best = base + index;
    let bestScore = scores[best] as number;
    for (let i = best + 1; i < end; i++) {
      const score = scores[i] as number;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    const move = moves[best] as number;
    const swap = base + index;
    moves[best] = moves[swap] as number;
    scores[best] = scores[swap] as number;
    moves[swap] = move;
    scores[swap] = bestScore;
    return move;
  }

  storePv(ply: number, move: number): void {
    const row = ply * MAX_PLY;
    const next = (ply + 1) * MAX_PLY;
    const length = this.pvLength[ply + 1] as number;
    this.pvTable[row] = move;
    for (let i = 0; i < length; i++) this.pvTable[row + 1 + i] = this.pvTable[next + i] as number;
    this.pvLength[ply] = length + 1;
  }

  updateQuietCutoff(
    ply: number,
    depth: number,
    move: number,
    tried: number,
    triedCount: number,
  ): void {
    const b = this.board;
    const { killers } = this;
    if (killers[ply * 2] !== move) {
      killers[ply * 2 + 1] = killers[ply * 2] as number;
      killers[ply * 2] = move;
    }
    const prev = ply > 0 ? (this.moveKey[ply - 1] as number) : 0;
    if (prev !== 0) this.counters[prev] = move;
    const bonus = Math.min(depth * depth, 400);
    const key = ((b.sq[move & 127] as number) << 7) | ((move >> 7) & 127);
    this.bump(key, bonus);
    for (let i = 0; i < triedCount; i++) {
      const other = this.quiets[tried + i] as number;
      if (other === move) continue;
      this.bump(((b.sq[other & 127] as number) << 7) | ((other >> 7) & 127), -bonus);
    }
  }

  private bump(key: number, bonus: number): void {
    const value = this.history[key] as number;
    const next = (value + bonus - (value * Math.abs(bonus)) / HISTORY_LIMIT) | 0;
    this.history[key] = Math.max(-HISTORY_LIMIT, Math.min(HISTORY_LIMIT, next));
  }
}
