import { fill } from "../../i18n";
import { date } from "../../i18n/format";
import { displayName, lobbySeats } from "./lobby/data";
import { partyText } from "./messages/party";
import type { SavedRoom } from "./savedRoom";
export function RoomNotice({ room }: { room: SavedRoom | undefined }) {
  if (!room) return null;
  if (room.saving)
    return (
      <small role="status">
        {room.unsaved ? partyText.notSaved + " " : ""}
        {partyText.saving}{" "}
        {room.canSkip && (
          <button type="button" class="duo-button" onClick={() => room.proceed()}>
            {partyText.skipSaving}
          </button>
        )}
      </small>
    );
  if (room.unsaved) return <small role="status">{partyText.keepTab}</small>;
  if (!room.remembered) return <small role="status">{partyText.storageBlocked}</small>;
  return null;
}
export function departure(room: SavedRoom, remove?: string, member?: string) {
  const data = room.current && lobbySeats(room.current);
  const roster = room.roster;
  const next = data?.players.find((p) => p.id === roster?.successorId);
  const transfer =
    !remove && roster?.ownerId === roster?.you && next
      ? " " + fill(partyText.willOwn, { name: displayName(next) })
      : "";
  const players = roster?.participants ?? roster?.lineup?.players;
  const game =
    roster?.matchId && (!players || players.includes(member ?? roster.you))
      ? " " + partyText.gameWillEnd
      : "";
  const reason = remove
    ? fill(partyText.removeQuestion, { name: remove })
    : partyText.leaveQuestion;
  const future = remove
    ? partyText.theyNeedInvite
    : data?.players.length === 1
      ? partyText.lastPlayer
      : partyText.youNeedInvite;
  const warning = !remove && room.outstanding ? " " + partyText.unconfirmed : "";
  return `${reason}${game} ${partyText.scoresStay}${warning} ${partyText.inviteStops}${transfer} ${future}`;
}
export function roomDate(at: number) {
  // The order of the parts is part of the translation; each part is worded for the language.
  return fill(partyText.date, {
    day: date(at, { day: "numeric" }),
    month: date(at, { month: "short" }),
    year: date(at, { year: "numeric" }),
  });
}
