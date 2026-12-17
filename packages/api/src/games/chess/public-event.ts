import type { ChessMatchEvent } from "./contracts";

/// What a client may see of a match event (bot-policy.md, "Wire and privacy"). A player's socket,
/// poll or relay frame belongs to one of two seats, and neither uid is the other's to learn: a bot
/// seat's uid has no player row, so it would also show which opponent is a bot. A human move
/// carries a `clientId` and a bot move never does, so that is a tell too. Clients know their own
/// colour and match their own echo by `payload.color`, `ply` and `uci`.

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
