import { manifest, players } from "@repo/duo-protocol/party";
import { useEffect, useState } from "preact/hooks";
import { roomPath } from "../../shell/browser";
import { StatusView } from "../../shell/StatusView";
import { useServices } from "../../shell/services";
import { playerName } from "./Bars";

import { outcome } from "./lobby/data";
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
        Time’s up · No Full House
      </small>
    );
  const profile = s.group.summary.cards.find((c) => c.seat === seat)?.profile;
  return (
    <small>
      <br />
      {seat === s.me?.seat ? "You" : playerName({ seat, profile })} claimed Full House
    </small>
  );
}

export function Scores({ session: s }: Props) {
  const { games } = useServices();
  const { cards, recent } = s.group.summary;
  const data = s.savedRoom?.current;
  const name = (seat: number) =>
    seat === s.me?.seat
      ? "You"
      : playerName({ seat, profile: cards.find((c) => c.seat === seat)?.profile });
  return (
    <details
      data-standings=""
      open={location.pathname === "/multiplayer/standings"}
      onToggle={(e) => roomPath(e.currentTarget.open ? "/standings" : "/lobby")}
    >
      <summary>Room scores</summary>
      {cards.map((c) => (
        <p key={c.seat}>
          {name(c.seat)} · {c.wins} wins · {c.losses} losses · {c.draws} draws · {c.streak} streak
        </p>
      ))}
      {recent.map((result, i) => (
        <p key={i}>
          {games.find((g) => g.slug === result.game)?.name} ·{" "}
          {data?.recent[i]
            ? outcome(data.recent[i], data, s.roster?.you ?? "")
            : result.winner
              ? name(result.winner) + " won"
              : "Draw"}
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
  const alternative = (s.roster?.members.length ?? 2) > 2 ? "Poker" : "Chess or Checkers";
  return slow || s.peerUnavailable ? (
    <p role="status">Having trouble connecting the phones. Try {alternative} in this room.</p>
  ) : (
    <StatusView inline label="Connecting…" detail="Getting both phones ready…" />
  );
}
export function Waiting({
  session: s,
  absent,
  keep,
  close,
}: Props & { absent: { id: string; seat: number }; keep: () => void; close: () => void }) {
  const profile = s.savedRoom?.current?.players.find((p) => p.id === absent.id)?.profile;
  const label = profile ? profile.avatar + " " + profile.name : players[absent.seat - 1];
  return (
    <>
      <button type="button" class="duo-button" onClick={keep}>
        Keep waiting
      </button>
      {s.host && (
        <button
          class="duo-button"
          type="button"
          onClick={() => {
            if (
              confirm(
                s.savedRoom
                  ? departure(s.savedRoom, label ?? "this player", absent.id)
                  : "Remove this player and end the match?",
              )
            ) {
              s.act("remove", absent.id);
              close();
            }
          }}
        >
          Remove {label}
        </button>
      )}
    </>
  );
}

export function RetryConnection({ session: s }: Props) {
  return (
    <button class="duo-button" type="button" onClick={() => s.retry()}>
      Retry connection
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
    return <small>Waiting for confirmation…</small>;
  const race = r.selected === manifest.game;
  const legacy = r.phase === "paused" && r.coordinated === undefined;
  if (s.watching) return <small>Watching this game</small>;
  const ready = peer ? l?.mine || s.savedRoom?.awaiting : s.me?.ready;
  const canStart =
    !peer &&
    s.host &&
    s.connected &&
    r.members.every((m) => m.ready) &&
    (race || r.selected === "poker");
  return canStart ? (
    <button type="button" class="duo-button duo-button--primary" onClick={() => s.act("start")}>
      Start game
    </button>
  ) : (
    <button
      class="duo-button duo-button--primary"
      type="button"
      disabled={ready || reconnect || (peer && l?.status !== "lobby")}
      onClick={resume}
    >
      {ready
        ? "Waiting for friends…"
        : result
          ? peer
            ? "Rematch"
            : "Play again"
          : legacy
            ? "Resume"
            : "Ready"}
    </button>
  );
}
