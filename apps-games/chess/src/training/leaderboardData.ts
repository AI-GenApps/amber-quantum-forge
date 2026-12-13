import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { ApiError } from "../online/net/http";
import type { TrainingLeaderboard } from "../online/net/training-api";
import { trainingApiFor, trainingSyncFor } from "./syncRuntime";

export type BoardState =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly board: TrainingLeaderboard }
  | { readonly status: "error" }
  | { readonly status: "offline" }
  | { readonly status: "unavailable" };

/** How many rows the board shows. */
export const BOARD_SIZE = 50;

/**
 * Loads one day's board. A result still waiting in the queue goes out first, so the player's own
 * row is on the board they open; opening it is also what starts the guest session.
 */
export const useLeaderboard = (date: string): { state: BoardState; reload(): void } => {
  const env = useApp();
  const [state, setState] = useState<BoardState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` re-runs the load on retry
  useEffect(() => {
    let live = true;
    const show = (next: BoardState): void => {
      if (live) setState(next);
    };
    setState({ status: "loading" });
    if (!env.online.configured) {
      show({ status: "unavailable" });
      return undefined;
    }
    void (async () => {
      await trainingSyncFor(env).flush();
      try {
        show({
          status: "ready",
          board: await trainingApiFor(env.online).leaderboard(date, BOARD_SIZE),
        });
      } catch (error) {
        show({ status: error instanceof ApiError && error.isNetwork ? "offline" : "error" });
      }
    })();
    return () => {
      live = false;
    };
  }, [date, attempt, env]);
  return { state, reload: () => setAttempt((value) => value + 1) };
};
