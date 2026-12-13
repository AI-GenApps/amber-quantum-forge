export const version = "0.1.0";
export const GAME_ID = "solitaire";

export * from "./auto";
export * from "./cards";
export { decodeMoves, encodeMove, encodeMoves } from "./codec";
export * from "./daily";
export * from "./dates";
export { newGame, pileCount } from "./deal";
export * from "./economy";
export { emptyColumnCount, freeCellCount, supermoveCapacity } from "./freecell";
export {
  allCards,
  applyMove,
  cardCount,
  faceUpCount,
  hasMeaningfulMove,
  hiddenCount,
  isLegal,
  isStuck,
  isWon,
  legalMoves,
} from "./game";
export { stateHash, stateKey } from "./hash";
export * from "./hint";
export { canRecycle, recycleCost } from "./klondike";
export { describeMove, drawMove, move, recycleMove, sameMove } from "./moves";
export * from "./progress/daily";
export * from "./progress/stars";
export * from "./progress/stats";
export * from "./progress/streak";
export * from "./replay";
export { fnv1a, mulberry32, nextInt, type Rng, randomSeed, shuffleInPlace } from "./rng";
export * from "./save";
export * from "./session";
export type { SolveOptions, SolveResult, SolveStatus } from "./solver";
export { DEFAULT_BUDGETS, solveDeal, solveState, solveStateSteps } from "./solver";
export { canDealRow } from "./spider";
export * from "./stuck";
export * from "./types";
export * from "./useful";
export * from "./winnable";
