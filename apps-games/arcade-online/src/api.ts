import {
  type ArcadeProfile,
  type ArcadeSaveRecord,
  arcadeApiPaths,
  type DailySubmitRequest,
  type DailySubmitResponse,
  type LeaderboardResponse,
  type PutSaveRequest,
  type PutSaveResponse,
} from "@web-games/arcade-contract";
import {
  parseDailyResponse,
  parseGetSave,
  parseLeaderboard,
  parseProfile,
  readSaveRecord,
} from "./api-parse";
import { ApiError, type Http } from "./http";

/** The generic arcade API of one game (`/api/games/arcade/:gameId/...`), typed by the contract. */
export interface ArcadeApi {
  readonly gameId: string;
  profile(): Promise<ArcadeProfile>;
  /** Sets (or with null clears) the name shown on the leaderboard; the server validates it. */
  setDisplayName(name: string | null): Promise<ArcadeProfile>;
  /** The cloud save, or null when the player has none yet. */
  getSave(): Promise<ArcadeSaveRecord | null>;
  /** A 409 is a normal answer here: `status: "conflict"` carries the current cloud save. */
  putSave(request: PutSaveRequest): Promise<PutSaveResponse>;
  submitDaily(request: DailySubmitRequest): Promise<DailySubmitResponse>;
  /** The board of a UTC date (the server's today when omitted). */
  leaderboard(date?: string): Promise<LeaderboardResponse>;
  /** `token`: the Bearer token to sign with when the session's own is off limits (the cloud is paused). */
  deleteAccount(token?: string): Promise<void>;
}

export const createArcadeApi = (http: Http, gameId: string): ArcadeApi => {
  const paths = arcadeApiPaths(gameId);

  const getSave = async (): Promise<ArcadeSaveRecord | null> =>
    parseGetSave(await http.request<unknown>("GET", paths.save));

  return {
    gameId,
    async profile() {
      return parseProfile(await http.request<unknown>("GET", paths.profile));
    },
    async setDisplayName(name) {
      return parseProfile(await http.request<unknown>("PUT", paths.profile, { displayName: name }));
    },
    getSave,
    async putSave(request) {
      try {
        const answer = await http.request<unknown>("PUT", paths.save, request);
        // Tolerate a server that reports the conflict as a 200 with `status: "conflict"`.
        const status = (answer as { status?: unknown } | null)?.status;
        const save = readSaveRecord((answer as { save?: unknown } | null)?.save ?? answer);
        if (save === null) throw new ApiError(502, "bad_answer", "The server sent no save");
        return { status: status === "conflict" ? "conflict" : "ok", save };
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 409) throw error;
        const attached = readSaveRecord((error.body as { save?: unknown } | null)?.save);
        if (attached !== null) return { status: "conflict", save: attached };
        // The 409 carried no copy: read the current one.
        const current = await getSave();
        if (current === null) throw error;
        return { status: "conflict", save: current };
      }
    },
    async submitDaily(request) {
      return parseDailyResponse(await http.request<unknown>("POST", paths.dailySubmit, request));
    },
    async leaderboard(date) {
      const query = date === undefined ? "" : `?date=${encodeURIComponent(date)}`;
      return parseLeaderboard(await http.request<unknown>("GET", `${paths.leaderboard}${query}`));
    },
    async deleteAccount(token) {
      await http.request<unknown>("DELETE", paths.account, undefined, token ?? true);
    },
  };
};
