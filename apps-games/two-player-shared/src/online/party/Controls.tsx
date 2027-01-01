import { manifest, players } from "@repo/duo-protocol/party";
import { useEffect, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { roomPath } from "../../shell/browser";
import { seatText } from "../../shell/messages/seats";
import { StatusView } from "../../shell/StatusView";
import { useServices } from "../../shell/services";
import { seatWords } from "../messages/seats";
import { playerName } from "./Bars";
import { displayName, lobbySeats, outcome } from "./lobby/data";
import { partyText } from "./messages/party";
import { departure } from "./roomNotices";
import type { Session } from "./session";

type Props = { session: Session };
export function HousieResult({ session: s }: Props) {
  const view = s.roster?.table?.view;
  if (!view || !("game" in view) || view.game !== "housie") return null;
  const seat = view.prizes[4];
  if (!seat)
    return (
      <small>
        <br />
        {partyText.noFullHouse}
      </small>
    );
  const profile = s.group.summary.cards.find((c) => c.seat === seat)?.profile;
  return (
    <small>
      <br />
      {seat === s.me?.seat
        ? partyText.youFullHouse
        : fill(partyText.nameFullHouse, { name: playerName({ seat, profile })! })}
    </small>
  );
}

export function Scores({ session: s }: Props) {
  const { games } = useServices();
  const { cards, recent } = s.group.summary;
  const data = s.savedRoom?.current && lobbySeats(s.savedRoom.current);
  const name = (seat: number) =>
    seat === s.me?.seat
      ? partyText.you
      : playerName({ seat, profile: cards.find((c) => c.seat === seat)?.profile });
  return (
    <details
      data-standings=""
      open={location.pathname === "/multiplayer/standings"}
      onToggle={(e) => roomPath(e.currentTarget.open ? "/standings" : "/lobby")}
    >
      <summary>{partyText.roomScores}</summary>
      {cards.map((c) => (
        <p key={c.seat}>
          {name(c.seat)} · {plural(partyText.wins, c.wins)} · {plural(partyText.losses, c.losses)} ·{" "}
          {plural(partyText.draws, c.draws)} · {plural(partyText.streak, c.streak)}
        </p>
      ))}
      {recent.map((result, i) => (
        <p key={i}>
          {games.find((g) => g.slug === result.game)?.name} ·{" "}
          {data?.recent[i]
            ? outcome(data.recent[i], data, s.roster?.you ?? "")
            : result.winner
              ? fill(partyText.nameWon, { name: name(result.winner)! })
              : seatText.draw}
        </p>
      ))}
    </details>
  );
}
export function PeerWait({ session: s }: Props) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, []);
  const trouble =
    (s.roster?.members.length ?? 2) > 2 ? partyText.troublePoker : partyText.troubleBoard;
  return slow || s.peerUnavailable ? (
    <p role="status">{trouble}</p>
  ) : (
    <StatusView inline label={partyText.connecting} detail={partyText.gettingReady} />
  );
}
export function Waiting({
  session: s,
  absent,
  keep,
  close,
}: Props & { absent: { id: string; seat: number }; keep: () => void; close: () => void }) {
  const saved = s.savedRoom?.current;
  const player = saved && lobbySeats(saved).players.find((p) => p.id === absent.id);
  const label = player
    ? player.profile.avatar + " " + displayName(player)
    : `${players[absent.seat - 1]?.[0]} ${seatWords.names[absent.seat - 1]}`;
  return (
    <>
      <button type="button" class="duo-button" onClick={keep}>
        {partyText.keepWaiting}
      </button>
      {s.host && (
        <button
          class="duo-button"
          type="button"
          onClick={() => {
            if (
              confirm(
                s.savedRoom
                  ? departure(s.savedRoom, label ?? partyText.thisPlayer, absent.id)
                  : partyText.removeAndEnd,
              )
            ) {
              s.act("remove", absent.id);
              close();
            }
          }}
        >
          {fill(partyText.remove, { name: label })}
        </button>
      )}
    </>
  );
}

export function RetryConnection({ session: s }: Props) {
  return (
    <button class="duo-button" type="button" onClick={() => s.retry()}>
      {partyText.retryConnection}
    </button>
  );
}

export function MatchVote({
  session: s,
  peer,
  reconnect,
  result,
  resume,
}: Props & { peer: boolean; reconnect: boolean; result: boolean; resume: () => void }) {
  const r = s.roster,
    l = s.group.pair;
  if (!r) return null;
  if (result && s.savedRoom?.roster?.lineup && r.members.length > 2)
    return <small>{partyText.confirming}</small>;
  const race = r.selected === manifest.game;
  const legacy = r.phase === "paused" && r.coordinated === undefined;
  if (s.watching) return <small>{partyText.watchingGame}</small>;
  const ready = peer ? l?.mine || s.savedRoom?.awaiting : s.me?.ready;
  const canStart =
    !peer &&
    s.host &&
    s.connected &&
    r.members.every((m) => m.ready) &&
    (race || r.selected === "poker");
  return canStart ? (
    <button type="button" class="duo-button duo-button--primary" onClick={() => s.act("start")}>
      {partyText.startGame}
    </button>
  ) : (
    <button
      class="duo-button duo-button--primary"
      type="button"
      disabled={ready || reconnect || (peer && l?.status !== "lobby")}
      onClick={resume}
    >
      {ready
        ? partyText.waitingFriends
        : result
          ? peer
            ? partyText.rematch
            : partyText.playAgain
          : legacy
            ? partyText.resume
            : partyText.ready}
    </button>
  );
}
