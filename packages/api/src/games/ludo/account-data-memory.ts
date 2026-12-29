/// `LudoAccountData` over the in-memory stores (local development and tests).
import {
  isLiveLudoMatchStatus,
  LUDO_ENVIRONMENTS,
  type LudoAccountData,
  type LudoAccountMatch,
} from "./account-data";
import type { InMemoryLudoEconomyStore } from "./economy-store";
import type { LudoStore } from "./store";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

export class InMemoryLudoAccountData implements LudoAccountData {
  constructor(
    private readonly store: LudoStore,
    private readonly economyStore: InMemoryLudoEconomyStore,
  ) {}

  async matchesOf(subject: string): Promise<LudoAccountMatch[]> {
    const found: LudoAccountMatch[] = [];
    for (const environment of LUDO_ENVIRONMENTS) {
      const matches = await this.store.read(environment, async (state) => {
        const seated = new Set(
          state.players.filter((p) => p.subject === subject).map((p) => p.matchId),
        );
        for (const t of state.friendTables ?? [])
          if (t.owner === subject && t.matchId) seated.add(t.matchId);
        return state.matches
          .filter((match) => seated.has(match.matchId))
          .map((match) => ({
            environment,
            matchId: match.matchId,
            live: isLiveLudoMatchStatus(match.status),
          }));
      });
      found.push(...matches);
    }
    return found;
  }

  async erase(subject: string, tombstone: string): Promise<void> {
    for (const environment of LUDO_ENVIRONMENTS) {
      await this.economyStore.eraseSubject(environment, subject, tombstone);
      await this.store.transact(environment, async (state) => {
        const seats = state.players.filter((player) => player.subject === subject);
        const seatedIn = new Set(seats.map((player) => player.matchId));
        for (const t of state.friendTables ?? [])
          if (t.owner === subject && t.matchId) seatedIn.add(t.matchId);
        state.friendTables = state.friendTables?.filter((t) => t.owner !== subject);
        for (const table of state.friendTables ?? []) {
          if (table.members.some((m) => m.subject === subject)) {
            table.members = table.members.filter((m) => m.subject !== subject);
            table.revision++;
          }
        }
        const live = new Set<string>();
        for (const match of state.matches) {
          if (!seatedIn.has(match.matchId) || !isLiveLudoMatchStatus(match.status)) continue;
          if (match.friendTableId) {
            match.status = "abandoned";
            match.updatedAt = new Date().toISOString();
            match.turnDeadlineAt = null;
            match.friendPause = null;
          }
          live.add(match.matchId);
          match.revision += 1;
        }
        for (const player of seats) {
          if (live.has(player.matchId)) {
            player.missCount = Math.max(player.missCount, LUDO_FORFEIT_MISS_THRESHOLD - 1);
          }
          player.subject = tombstone;
          player.displayNameCache = null;
          // A private-room seat's persona is the player's own profile name.
          player.persona = null;
        }
        state.matchmakingTickets = state.matchmakingTickets.filter(
          (ticket) => ticket.subject !== subject || ticket.status === "matched",
        );
        for (const ticket of state.matchmakingTickets) {
          if (ticket.subject === subject) ticket.subject = tombstone;
        }
        state.rooms = state.rooms.filter(
          (room) => room.ownerSubject !== subject || room.matchId !== null,
        );
        for (const room of state.rooms) {
          if (room.ownerSubject === subject) {
            room.ownerSubject = tombstone;
            room.ownerProfileName = null;
          }
        }
      });
    }
  }
}
