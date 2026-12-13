import { toFen } from "@web-games/chess-core";
import { useEffect, useRef, useState } from "preact/hooks";
import { createEngineClient, type EngineClient, type EngineSnapshot } from "../engine/engineClient";
import { type EvalDisplay, liveDisplay, resultDisplay, resultOf } from "../engine/evaluation";
import { createEngineWorker } from "../engine/worker";
import type { GameView } from "../game/view-types";

const WAITING: EngineSnapshot = {
  status: "idle",
  fen: null,
  score: null,
  depth: 0,
  pending: true,
  done: false,
};

/**
 * Live evaluation for the position in `view`. While `enabled` it owns one engine worker (started
 * on the first position, terminated when the bar is hidden or the screen unmounts) and sends every
 * new FEN to it: new move, undo, resume, rematch. A finished game needs no engine: it shows the
 * result (checkmate 100 or 0, a draw 50). Returns null while the bar is hidden.
 */
export function useEvaluation(view: GameView, enabled: boolean): EvalDisplay | null {
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(WAITING);
  const client = useRef<EngineClient | null>(null);
  const fen = toFen(view.position);
  const chess960 = view.position.chess960;
  const result = resultOf(view);
  const over = result !== null;

  useEffect(() => {
    if (!enabled) return undefined;
    setSnapshot(WAITING);
    const created = createEngineClient({
      createWorker: createEngineWorker,
      onSnapshot: setSnapshot,
    });
    client.current = created;
    return () => {
      created.dispose();
      client.current = null;
    };
  }, [enabled]);

  // Declared after the client effect so a freshly created client already exists here.
  // biome-ignore lint/correctness/useExhaustiveDependencies: fen, chess960 and over are the triggers.
  useEffect(() => {
    if (over) client.current?.stop();
    else client.current?.analyse(fen, chess960);
  }, [enabled, fen, chess960, over]);

  if (!enabled) return null;
  return result === null ? liveDisplay(snapshot) : resultDisplay(result);
}
