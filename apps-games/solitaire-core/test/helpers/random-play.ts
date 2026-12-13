import { legalMoves } from "../../src/game";
import { nextInt, type Rng } from "../../src/rng";
import { playMove, type Session } from "../../src/session";

export const randomStep = (session: Session, rng: Rng): Session | null => {
  const moves = legalMoves(session.state);
  if (moves.length === 0) return null;
  const pick = moves[nextInt(rng, moves.length)];
  return pick === undefined ? null : playMove(session, pick);
};

export const randomPlay = (
  start: Session,
  steps: number,
  rng: Rng,
  visit?: (s: Session) => void,
): Session => {
  let session = start;
  for (let i = 0; i < steps; i++) {
    const next = randomStep(session, rng);
    if (next === null) break;
    session = next;
    visit?.(session);
  }
  return session;
};
