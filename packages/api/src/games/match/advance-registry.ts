import type { GameAdvanceHandler, GameId } from "@repo/match-core";

/** A seat the caller occupies in a match, as the game adapter sees it. */
export interface RelayAccess {
  /** Opaque per-match subject id for the relay token. Never a Firebase uid. */
  sub: string;
  /** Absent for spectators. */
  seat?: number;
}

/**
 * What a game plugs into the match service: the idempotent advance entry point and, when the
 * game supports relay sockets, the seat check behind relay tokens.
 */
export interface MatchGameAdapter extends GameAdvanceHandler {
  /**
   * Resolves the caller's place in `matchId`, or `null` when the match does not exist or the
   * caller may not watch it (both look the same to the caller).
   */
  authorizeRelay?(subject: string, matchId: string): Promise<RelayAccess | null>;
}

/** Game adapters by game id. */
export class AdvanceRegistry {
  private readonly adapters = new Map<GameId, MatchGameAdapter>();

  register(adapter: MatchGameAdapter): void {
    if (this.adapters.has(adapter.gameId)) {
      throw new Error(`Match game adapter already registered for "${adapter.gameId}"`);
    }
    this.adapters.set(adapter.gameId, adapter);
  }

  get(gameId: GameId): MatchGameAdapter | undefined {
    return this.adapters.get(gameId);
  }

  gameIds(): GameId[] {
    return Array.from(this.adapters.keys());
  }
}

/** The registry the configured routes use. Games register themselves at import time. */
export const defaultAdvanceRegistry = new AdvanceRegistry();
