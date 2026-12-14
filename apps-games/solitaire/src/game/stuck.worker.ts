import { answerRequest, type SolveRequest } from "./stuckSolve";

/** Runs the confirming solve for the "no obvious moves" prompt off the main thread. */
self.onmessage = (event: MessageEvent<SolveRequest>): void => {
  self.postMessage(answerRequest(event.data));
};
