import type { ChessApi } from "./api";
import { ApiError } from "./http";

/** What opening a relay socket needs. */
interface RelayGrant {
  readonly token: string;
  /** `ws(s)://` address of the relay socket, from the token answer. */
  readonly url: string;
}

export interface RelayGrants {
  /**
   * A token for the match's room: the cached one while it has more than the refresh margin left,
   * otherwise a new one (always a new one with `fresh`, after a socket the relay turned away).
   * Null when this server will not give one (relay off, not a player): use the other transports.
   * Throws on a failure worth retrying (network, server error).
   */
  get(fresh: boolean): Promise<RelayGrant | null>;
}

/** Relay tokens live 10 minutes; they are only checked when the socket opens. */
export const RELAY_TOKEN_TTL_MS = 600_000;
/** A cached token is replaced this long before it expires, so one never opens a socket late. */
export const REFRESH_MARGIN_MS = 60_000;

export interface GrantDeps {
  readonly api: Pick<ChessApi, "relayToken">;
  readonly matchId: string;
  /** Monotonic ms (the app clock); the cache ages on it. */
  readonly now: () => number;
}

const isUsable = (url: string): boolean => /^wss?:\/\//.test(url);

export const createRelayGrants = (deps: GrantDeps): RelayGrants => {
  let cached: { grant: RelayGrant; usableUntil: number } | null = null;
  return {
    async get(fresh) {
      const now = deps.now();
      if (!fresh && cached !== null && now < cached.usableUntil) return cached.grant;
      cached = null;
      let answer: Awaited<ReturnType<ChessApi["relayToken"]>>;
      try {
        answer = await deps.api.relayToken(deps.matchId);
      } catch (error) {
        // 503: relay off. 404: not a player of this match. Neither gets better by asking again.
        if (error instanceof ApiError && (error.status === 503 || error.status === 404))
          return null;
        throw error;
      }
      if (!isUsable(answer.url) || answer.token === "") return null;
      // The lifetime is the protocol's fixed one, counted on the monotonic clock: the client's
      // wall clock may be off, so `expiresAt` is not read. A socket the relay still turns away
      // for an old token is retried with a fresh one (`get(true)`).
      const grant = { token: answer.token, url: answer.url };
      cached = { grant, usableUntil: now + RELAY_TOKEN_TTL_MS - REFRESH_MARGIN_MS };
      return grant;
    },
  };
};
