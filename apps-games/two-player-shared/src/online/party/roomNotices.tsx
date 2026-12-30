import { displayName, lobbySeats } from "./lobby/data";
import type { SavedRoom } from "./savedRoom";
export function RoomNotice({ room }: { room: SavedRoom | undefined }) {
  if (!room) return null;
  if (room.saving)
    return (
      <small role="status">
        {room.unsaved ? "Result not saved yet. " : ""}Saving result…{" "}
        {room.canSkip && (
          <button type="button" class="duo-button" onClick={() => room.proceed()}>
            Continue without saving this result
          </button>
        )}
      </small>
    );
  if (room.unsaved)
    return (
      <small role="status">Result not saved yet. Keep this tab open until it’s confirmed.</small>
    );
  if (!room.remembered)
    return (
      <small role="status">
        Storage is blocked or full. Keep this tab open to return to the room.
      </small>
    );
  return null;
}
export function departure(room: SavedRoom, remove?: string, member?: string) {
  const data = room.current && lobbySeats(room.current);
  const roster = room.roster;
  const next = data?.players.find((p) => p.id === roster?.successorId);
  const transfer =
    !remove && roster?.ownerId === roster?.you && next
      ? ` ${displayName(next)} will own the room.`
      : "";
  const players = roster?.participants ?? roster?.lineup?.players;
  const game =
    roster?.matchId && (!players || players.includes(member ?? roster.you))
      ? " The current game will end for everyone."
      : "";
  const reason = remove ? `Remove ${remove}?` : "Leave this room?";
  const future = remove
    ? "They’ll need a new invitation to return."
    : data?.players.length === 1
      ? "You’re the last player. You won’t be able to return."
      : "You’ll need a new invitation to return.";
  const warning =
    !remove && room.outstanding
      ? " This result is still unconfirmed and may not be saved if you leave."
      : "";
  return `${reason}${game} Scores stay.${warning} The current invitation will stop working.${transfer} ${future}`;
}
export function roomDate(at: number) {
  return new Date(at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
