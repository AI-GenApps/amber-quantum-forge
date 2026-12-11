import { useEffect, useMemo, useRef } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { useSignalValue } from "../../app/hooks";
import { useNow } from "../../game/useNow";
import { boardFor, colorNumber, type OnlineBoard, squaresOf } from "../board-view";
import type { OnlineSession, SessionState } from "../session-types";

export interface OnlineGame {
  readonly session: OnlineSession;
  readonly state: SessionState;
  readonly board: OnlineBoard | null;
  /** The opponent's latest move, for the board's slide animation. */
  readonly slide: { readonly from: number; readonly to: number; readonly key: number } | null;
  readonly now: number;
}

/** Owns the session of a match for one screen visit and derives what the board shows. */
export const useOnlineGame = (matchId: string): OnlineGame => {
  const env = useApp();
  const ref = useRef<OnlineSession | null>(null);
  if (ref.current === null) ref.current = env.online.openSession(matchId);
  const session = ref.current;
  const state = useSignalValue(session.state);
  const { match, pending } = state;
  const ticking = match !== null && match.status === "active";
  const now = useNow(ticking);

  useEffect(() => {
    session.start();
    const offResume = env.lifecycle.onResume(() => session.resume());
    const onNet = (): void => session.resume();
    globalThis.addEventListener?.("online", onNet);
    return () => {
      offResume();
      globalThis.removeEventListener?.("online", onNet);
      session.stop();
    };
  }, [session, env.lifecycle]);

  const mine = match?.yourColor ?? null;
  const canMove =
    match !== null && match.status === "active" && mine !== null && mine === match.turn;
  const board = useMemo(
    () => (match === null ? null : boardFor(match, pending, canMove)),
    [match, pending, canMove],
  );

  const seen = useRef(0);
  const count = match?.moves.length ?? 0;
  const lastBy = match === null || count === 0 ? null : count % 2 === 1 ? "white" : "black";
  const fresh = match !== null && seen.current > 0 && count > seen.current && lastBy !== mine;
  const slide = useMemo(() => {
    const squares = fresh ? squaresOf(match?.moves.at(-1) ?? "") : null;
    return squares === null ? null : { ...squares, key: count };
  }, [fresh, match, count]);
  useEffect(() => {
    seen.current = count;
  }, [count]);

  return { session, state, board, slide, now };
};

export { colorNumber };
