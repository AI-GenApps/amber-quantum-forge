import { pairGames, tables } from "@repo/duo-protocol/games";
import { choice, colors, manifest, players } from "@repo/duo-protocol/party";
import { useEffect, useState } from "preact/hooks";
import { ARCHETYPES, type CatalogFilter, filterCatalog } from "../../catalog";
import { roomPath } from "../../shell/browser";
import { GameGrid } from "../../shell/GameTiles";
import { searchGames } from "../../shell/Home";
import { StatusView } from "../../shell/StatusView";
import { useServices } from "../../shell/services";
import { useStore } from "../../shell/store";

import { compatible } from "../capabilities";
import { playerName } from "./Bars";
import type { Session } from "./session";

type Props = { session: Session };
type CatalogProps = Props & { inviteOpen?: boolean; toggleInvite?: () => void };
export function Catalog({ session: s, inviteOpen, toggleInvite }: CatalogProps) {
  const { games, favourites } = useServices();
  const saved = useStore(favourites);
  const [stars, setStars] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const r = s.roster;
  if (!r) return null;
  const common = [...pairGames, manifest.game, ...tables];
  const available = games.filter((g) => compatible(g, r.members.length, common));
  const list = searchGames(
    filterCatalog(
      available.filter((g) => !stars || saved.slugs.includes(g.slug)),
      filter,
    ),
    query,
  );
  return (
    <section class="party-games">
      <strong>
        {available.length === 1 ? "1 game" : available.length + " games"} for {r.members.length}
      </strong>
      {s.host && r.members.length < r.limit && toggleInvite && (
        <button type="button" class="duo-button" onClick={toggleInvite}>
          {inviteOpen ? "Hide invite" : "Invite more players"}
        </button>
      )}
      {!s.host && <p>Suggest a game for the host to choose.</p>}
      {r.suggestion && !s.host && available.some((g) => g.slug === r.suggestion) && (
        <div class="party-row">
          <strong>Suggested · {games.find((g) => g.slug === r.suggestion)?.name}</strong>
        </div>
      )}
      <div class="party-row">
        <input
          aria-label="Search games"
          placeholder="Search games"
          value={query}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <button
          class="duo-button"
          type="button"
          aria-pressed={stars}
          onClick={() => setStars(!stars)}
        >
          Favourites
        </button>
        <select
          aria-label="Game types"
          class="duo-button"
          value={filter}
          onChange={(e) =>
            setFilter(ARCHETYPES.find((a) => a.id === e.currentTarget.value)?.id ?? "all")
          }
        >
          <option value="all">All</option>
          {ARCHETYPES.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      {!list.length && <p>No matching games. Try another filter.</p>}
      <GameGrid
        games={list}
        testId="catalog"
        choose={(slug) => {
          const game = choice.safeParse(slug);
          if (game.success) s.choose(game.data);
        }}
      />
    </section>
  );
}
export function Requests({ session: s }: Props) {
  const r = s.roster;
  if (!r?.pending.length) return null;
  if (r.phase !== "lobby" || (r.selected && r.selected !== manifest.game))
    return <p>{r.pending.length} waiting for the next game</p>;
  return (
    <section class="join-list">
      {r.pending.map((p) => (
        <div class="party-row" key={p.id}>
          <strong>{p.code}</strong>
          <button
            type="button"
            class="duo-button duo-button--primary"
            onClick={() => s.act("approve", p.id)}
          >
            Approve
          </button>
          <button type="button" class="duo-button" onClick={() => s.act("deny", p.id)}>
            Decline
          </button>
        </div>
      ))}
    </section>
  );
}
export function Scores({ session: s }: Props) {
  const { games } = useServices();
  const { cards, recent } = s.group.summary;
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
          {result.winner ? name(result.winner) + " won" : "Draw"}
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
export function Seats({ session: s }: Props) {
  const r = s.roster;
  if (!r) return null;
  const name = (seat: number) => players[seat - 1];
  const playing = r.phase === "playing" || r.phase === "result";
  return (
    <div class="party-seats">
      {r.members.map((m) => (
        <div
          key={m.id}
          data-seat={m.seat}
          data-active={playing && s.board?.turn === m.seat}
          style={{ color: colors[m.seat - 1] }}
        >
          {s.group.summary.cards.find((c) => c.seat === m.seat)?.profile.name} · {name(m.seat)}{" "}
          {m.seat === 1 ? "· Host" : ""}
          {!m.online
            ? " · Reconnecting…"
            : playing && s.board
              ? " · " + (s.board?.positions[r.members.indexOf(m)] ?? 0)
              : m.ready
                ? " ✓"
                : ""}
          {s.host && m.seat !== 1 && (r.phase === "lobby" || r.phase === "paused") && (
            <button
              type="button"
              aria-label={"Remove " + name(m.seat)}
              onClick={() => {
                if (confirm("Remove this player and lock the invitation?")) s.act("remove", m.id);
              }}
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function Waiting({
  session: s,
  absent,
  keep,
  close,
}: Props & { absent: { id: string; seat: number }; keep: () => void; close: () => void }) {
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
            if (confirm("Remove this player and end the match?")) {
              s.act("remove", absent.id);
              close();
            }
          }}
        >
          Remove {players[absent.seat - 1]}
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
  const race = r.selected === manifest.game;
  const legacy = r.phase === "paused" && r.coordinated === undefined;
  const ready = peer ? l?.mine : s.me?.ready;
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
