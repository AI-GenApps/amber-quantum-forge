import type { ChessMatchEvent, ChessMatchWire } from "./contracts";

/// What a client may see of a match event (bot-policy.md, "Wire and privacy"). A player's socket,
/// poll or relay frame belongs to one of two seats, and neither uid is the other's to learn: a bot
/// seat's uid has no player row, so it would also show which opponent is a bot. A human move
/// carries a `clientId` and a bot move never does, so that is a tell too. Clients know their own
/// colour and match their own echo by `ply` and `uci`. The same holds for the
/// match snapshot: `publicMatch` drops both seats' uids.

/** Drops every `uid` / `*Uid` key (`{ uid, nickname, rating }` becomes `{ nickname, rating }`). */
function withoutUid(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutUid);
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    if (key === "uid" || key.endsWith("Uid")) continue;
    out[key] = withoutUid(inner);
  }
  return out;
}

/** The event with `actorUid` and `clientId` nulled and no Firebase uid anywhere in its payload. */
export function publicEvent(event: ChessMatchEvent): ChessMatchEvent {
  return {
    ...event,
    actorUid: null,
    clientId: null,
    payload: withoutUid(event.payload) as ChessMatchEvent["payload"],
  };
}

type PublicSeat = Omit<ChessMatchWire["white"], "uid">;

/** A match as a client sees it: both seats keep nickname and rating, neither carries a uid. */
export type PublicChessMatchWire = Omit<ChessMatchWire, "white" | "black"> & {
  white: PublicSeat;
  black: PublicSeat;
};

/** The match with no uid for either seat (a co-player's Firebase uid, or a bot seat's opaque one). */
export function publicMatch(match: ChessMatchWire): PublicChessMatchWire {
  const { uid: _white, ...white } = match.white;
  const { uid: _black, ...black } = match.black;
  return { ...match, white, black };
}
