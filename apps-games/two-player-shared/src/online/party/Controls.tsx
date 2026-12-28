import { pairGames, tables } from "@repo/duo-protocol/games";
import { choice, colors, manifest, players } from "@repo/duo-protocol/party";
import { useState } from "preact/hooks";
import { ARCHETYPES, type CatalogFilter, filterCatalog } from "../../catalog";
import { roomPath } from "../../shell/browser";
import { GameGrid } from "../../shell/GameTiles";
import { searchGames } from "../../shell/Home";
import { useServices } from "../../shell/services";
import { useStore } from "../../shell/store";
import { Board } from "../Board";
import { Interrupted } from "../Connection";
import { compatible } from "../capabilities";
import { Identity } from "../Options";
import { RoomControls } from "../RoomControls";
import type { Session } from "./session";

type Props = { session: Session };
export function Catalog({ session: s }: Props) {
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
      {s.host && r.members.length < r.limit && (
        <button
          type="button"
          class="duo-button"
          onClick={() => document.getElementById("room-invite")?.scrollIntoView({ block: "start" })}
        >
          Invite more players
        </button>
      )}
      {!s.host && <p>Suggest a game for the host to choose.</p>}
      {r.suggestion && available.some((g) => g.slug === r.suggestion) && (
        <div class="party-row">
          <strong>Suggested · {games.find((g) => g.slug === r.suggestion)?.name}</strong>
          {s.host && (
            <button
              type="button"
              class="duo-button"
              onClick={() => r.suggestion && s.choose(r.suggestion)}
            >
              Play this
            </button>
          )}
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
    <>
      {r.pending.map((p) => (
        <div class="party-row" key={p.id}>
          <strong>{p.code}</strong>
          <button type="button" class="duo-button" onClick={() => s.act("approve", p.id)}>
            Approve
          </button>
          <button type="button" class="duo-button" onClick={() => s.act("deny", p.id)}>
            Decline
          </button>
        </div>
      ))}
    </>
  );
}
export function Scores({ session: s }: Props) {
  const { games } = useServices();
  const { cards, recent } = s.group.summary;
  return (
    <details
      data-standings=""
      open={location.pathname === "/multiplayer/standings"}
      onToggle={(e) => roomPath(e.currentTarget.open ? "/standings" : "/lobby")}
    >
      <summary>Room scores</summary>
      {cards.map((c) => (
        <p key={c.seat}>
          <Identity player={c.profile} /> · {c.wins} wins · {c.losses} losses · {c.draws} draws ·{" "}
          {c.streak} streak
        </p>
      ))}
      {recent.map((result, i) => (
        <p key={i}>
          {games.find((g) => g.slug === result.game)?.name} ·{" "}
          {result.winner
            ? cards.find((c) => c.seat === result.winner)?.profile.name + " won"
            : "Draw"}
        </p>
      ))}
    </details>
  );
}
export function Pair({ session: s }: Props) {
  const l = s.group.pair;
  const back = () => s.act("reset");
  return (
    <>
      <Requests session={s} />
      {l?.status === "playing" && l.match ? (
        <>
          <button type="button" class="duo-button" onClick={() => l.pause()}>
            Pause
          </button>
          <Board match={l.match} />
        </>
      ) : l?.room.friend && (l.status === "pairing" || l.status === "error") ? (
        <>
          {s.host && (
            <button class="duo-button" type="button" onClick={back}>
              Choose game
            </button>
          )}
          <Interrupted room={l} />
        </>
      ) : l?.status === "lobby" ? (
        <>
          <Scores session={s} />
          <RoomControls room={l} back={back} />
        </>
      ) : (
        <>
          <p>{l?.error || "Connecting…"}</p>
          <button class="duo-button" type="button" onClick={back}>
            Choose game
          </button>
        </>
      )}
    </>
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
            ? " · Rejoining " + Math.max(0, Math.ceil((m.until - Date.now()) / 1000)) + "s"
            : playing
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
