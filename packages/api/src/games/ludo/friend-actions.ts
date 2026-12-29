import type { LudoEnvironment } from "./contracts";
import { LudoForbiddenSeatError, LudoMatchNotFoundError, LudoWrongPhaseError } from "./errors";
import { changeSeats, detectAbsence, friendControls, presence } from "./friend-pause";
import { appendEvents, publicStateFor, publishMatchView, recentEventsFrom } from "./match-view";
import type { LudoServiceDependencies } from "./service-types";
import { type LudoStore, ludoMatchScope, retryOnMatchConflict } from "./store";

export type FriendAction = { action: string; revision?: number; seat?: number };

export async function friendAction(
  store: LudoStore,
  env: LudoEnvironment,
  subject: string,
  matchId: string,
  input: FriendAction,
  deps: LudoServiceDependencies = {},
) {
  const result = await retryOnMatchConflict(
    () =>
      store.transact(
        env,
        async (state) => {
          const row = state.matches.find((m) => m.matchId === matchId);
          if (!row?.friendTableId || row.matchOrigin !== "room")
            throw new LudoMatchNotFoundError(matchId);
          const players = state.players.filter((s) => s.matchId === matchId);
          const me = players.find((s) => s.subject === subject);
          if (!me) throw new LudoForbiddenSeatError();
          if (row.status !== "active") return null;
          const now = Date.now(),
            iso = new Date(now).toISOString();
          const before = row.revision;
          detectAbsence(row, players, iso);
          const p = presence(row);
          const { action, revision, seat } = input;
          const present = players.filter(
            (s) => !s.isBot && !p.placed.includes(s.seat) && !p.away.includes(s.seat),
          );
          const current = row.currentTurnSeat;
          let accepted = action === "check";
          if (present.includes(me)) {
            p.seen[me.seat] = now;
            if (!p.away.length && revision === row.revision) {
              if (
                action === "ask" &&
                me.seat !== current &&
                present.some((s) => s.seat === current) &&
                !p.answerBy &&
                now >= friendControls(row, players).ask_at
              ) {
                p.answerBy = now + 30000;
                row.revision++;
                accepted = true;
              } else if (action === "answer" && me.seat === current && p.answerBy) {
                p.answerBy = null;
                p.acknowledged = now;
                row.revision++;
                accepted = true;
              }
            } else if (p.away.length && revision === p.electorate) {
              const target = players.find(
                (s) => s.seat === seat && !p.placed.includes(s.seat) && p.away.includes(s.seat),
              );
              if (action === "bot" && target) {
                target.isBot = true;
                target.botDifficulty = "medium";
                changeSeats(
                  row,
                  p.away.filter((s) => s !== target.seat),
                  iso,
                  true,
                );
                accepted = true;
              } else if (action === "wait" && p.until && now >= p.until) {
                p.until = now + 300000;
                row.revision++;
                accepted = true;
              } else if (action === "end") {
                accepted = true;
                if (!p.votes.includes(me.seat)) {
                  p.votes.push(me.seat);
                  row.revision++;
                  if (p.votes.length * 2 > present.length) {
                    row.status = "abandoned";
                    row.phase = "finished";
                    row.updatedAt = iso;
                    row.friendPause = null;
                    appendEvents(state, row, [{ type: "matchAbandoned" }], iso);
                  }
                }
              }
            }
          }
          return {
            accepted,
            view: row.revision === before ? null : publicStateFor(state, row),
            events: recentEventsFrom(state, matchId),
          };
        },
        ludoMatchScope(matchId),
      ),
    6,
  );
  if (result?.view) await publishMatchView(store, env, result.view, deps, result.events);
  if (result && !result.accepted)
    throw new LudoWrongPhaseError("The table changed. Check the board.");
}
