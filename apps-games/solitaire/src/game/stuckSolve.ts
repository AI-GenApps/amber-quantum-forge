import { type GameState, type SolveResult, solveState } from "@web-games/solitaire-core";

/** One request to the solver worker. `id` ties the answer to the position that was asked about. */
export interface SolveRequest {
  readonly id: number;
  readonly state: GameState;
  readonly budget: number;
}

export interface SolveResponse {
  readonly id: number;
  readonly result: SolveResult;
}

/** What the worker does with a request. Kept apart from the worker wiring so tests can call it. */
export const answerRequest = (request: SolveRequest): SolveResponse => ({
  id: request.id,
  result: solveState(request.state, { budget: request.budget }),
});
