import type { PerSeat, Seat } from "@web-games/two-player-core";
import type { SnakesMove } from "@web-games/two-player-core/games/67-snakes-ladders";
import { useEffect, useRef, useState } from "preact/hooks";

/** Time a token spends on each square it hops over, and the pause before a snake or ladder. */
export const HOP_MS = 130;
export const JUMP_PAUSE_MS = 280;

export interface Walk {
  /** The squares to draw: they trail the real ones while a token hops. */
  shown: PerSeat<number>;
  walking: boolean;
}

export interface WalkInput {
  tokens: PerSeat<number>;
  lastMove: SnakesMove | null;
  /** Rolls made this race; a new value means a new move to walk. */
  rolls: number;
  reducedMotion: boolean;
  /** Called when a token takes a snake or ladder (right away when motion is reduced). */
  onJump?(move: SnakesMove): void;
}

/**
 * Walks the mover's token square by square along the last move, then across its snake or ladder.
 * The rules have already applied the move; this only paces what the player sees. A move that
 * arrives while another is still hopping finishes the first at once.
 */
export function useWalk(input: WalkInput): Walk {
  const { tokens, lastMove, rolls, reducedMotion } = input;
  const [shown, setShown] = useState<PerSeat<number>>(tokens);
  const [walking, setWalking] = useState(false);
  const latest = useRef(input);
  latest.current = input;
  const seen = useRef(rolls);

  useEffect(() => {
    const now = latest.current;
    const move = now.lastMove;
    const wasSeen = seen.current;
    seen.current = rolls;
    if (rolls === wasSeen) return undefined;
    if (move === null || rolls < wasSeen || rolls === 0) {
      setShown(now.tokens);
      setWalking(false);
      return undefined;
    }
    if (now.reducedMotion) {
      setShown(now.tokens);
      setWalking(false);
      if (move.jump) now.onJump?.(move);
      return undefined;
    }
    const mover: Seat = move.seat;
    const other: Seat = mover === "p1" ? "p2" : "p1";
    const path = move.steps;
    setShown({ ...now.tokens, [mover]: move.from, [other]: now.tokens[other] } as PerSeat<number>);
    setWalking(true);
    const timers: ReturnType<typeof setTimeout>[] = [];
    path.forEach((square, i) => {
      timers.push(setTimeout(() => setShown((s) => ({ ...s, [mover]: square })), (i + 1) * HOP_MS));
    });
    let end = path.length * HOP_MS;
    if (move.jump) {
      end += JUMP_PAUSE_MS;
      timers.push(
        setTimeout(() => {
          setShown((s) => ({ ...s, [mover]: move.to }));
          latest.current.onJump?.(move);
        }, end),
      );
      end += HOP_MS;
    }
    timers.push(setTimeout(() => setWalking(false), end));
    return () => {
      for (const timer of timers) clearTimeout(timer);
      setShown(latest.current.tokens);
      setWalking(false);
    };
  }, [rolls]);

  // A move that has just arrived starts from its first square, so the final one never flashes.
  const fresh = !reducedMotion && lastMove !== null && rolls > seen.current;
  if (fresh) {
    return { shown: { ...tokens, [lastMove.seat]: lastMove.from }, walking: true };
  }
  // Outside a walk, the picture always matches the real squares (a new round, a rematch).
  return { shown: walking ? shown : tokens, walking: walking && !reducedMotion };
}
