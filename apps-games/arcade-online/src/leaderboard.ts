import type { LeaderboardResponse } from "@web-games/arcade-contract";
import type { ArcadeApi } from "./api";
import { CLOUD_OFF } from "./auth";
import { ApiError } from "./http";

export type LeaderboardResult =
  | { readonly status: "ok"; readonly board: LeaderboardResponse }
  /** Online is not configured. */
  | { readonly status: "unavailable" }
  /** Cloud save is off (after sign out or deletion): there is no board to show until it is turned on. */
  | { readonly status: "off" }
  /** The network or the server is not reachable right now. */
  | { readonly status: "offline" }
  | { readonly status: "error"; readonly code: string };

export interface LeaderboardService {
  /** The board of a UTC date (today on the server when omitted) with the player's own rank. Never throws. */
  fetch(date?: string): Promise<LeaderboardResult>;
}

export const createLeaderboard = (deps: {
  readonly configured: boolean;
  readonly api: Pick<ArcadeApi, "leaderboard">;
}): LeaderboardService => ({
  async fetch(date) {
    if (!deps.configured) return { status: "unavailable" };
    try {
      return { status: "ok", board: await deps.api.leaderboard(date) };
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === CLOUD_OFF) return { status: "off" };
        return error.isNetwork ? { status: "offline" } : { status: "error", code: error.code };
      }
      return { status: "error", code: "leaderboard_failed" };
    }
  },
});
