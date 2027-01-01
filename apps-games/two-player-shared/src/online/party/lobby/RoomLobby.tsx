import { contests, isContest, minPlayers, pairGames, tables } from "@repo/duo-protocol/games";
import { type Choice, choice, manifest, type Roster } from "@repo/duo-protocol/party";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { fill } from "../../../i18n";
import { plural } from "../../../i18n/format";
import { useServices } from "../../../shell/services";
import { compatible } from "../../capabilities";
import { palette } from "../../Options";
import { RetryConnection } from "../Controls";
import { InvitePanel } from "../InvitePanel";
import { Requests } from "../Requests";
import { RoomNotice, roomDate } from "../roomNotices";
import type { Session } from "../session";
import { displayName, lobbySeats, peerLobby, roomStatus, roomTitle } from "./data";
import { Lineup } from "./Lineup";
import { lobbyText } from "./messages/lobby";
import { Picker } from "./Picker";
import { Actions, RoomSheet } from "./RoomSheet";
import { SavedHistory } from "./SavedHistory";
import { History, ScoreCard } from "./ScoreCard";
import { Settings } from "./Settings";
import "./lobby.css";

const common = [...pairGames, manifest.game, ...tables, ...contests];
type Props = { session: Session; roster: Roster; preferred: Choice | undefined; leave: () => void };
type Panel = "history" | "actions" | "invite" | "picker";
export function RoomLobby({ session: s, roster: r, preferred, leave }: Props) {
  const { games } = useServices();
  const [panel, show] = useState<Panel | null>(() =>
    location.pathname === "/multiplayer/standings" ? "history" : null,
  );
  const [selected, select] = useState(preferred);
  const saved = s.savedRoom?.current && lobbySeats(s.savedRoom.current);
  const data = saved ?? peerLobby(r, s.group.summary);
  const count = data.players.length;
  const persistent = !!saved;
  const group = persistent && count > 2;
  const solo = count === 1;
  const available = useMemo(
    () =>
      games.filter(
        (g) =>
          (!g.roomOnly || persistent) &&
          compatible(
            g,
            minPlayers(g.slug) > 2 ? minPlayers(g.slug) : group ? 2 : Math.max(2, count),
            common,
          ) &&
          !(
            group &&
            r.members.some((m) => !m.online) &&
            (g.slug === "poker" || g.slug === manifest.game)
          ),
      ),
    [games, count, group, r.members, persistent],
  );
  const main = available.find((g) => g.slug === (r.selected ?? selected ?? data.lastGame));
  const title = roomTitle(data, r.you);
  const missing = saved?.players
    .filter((p) => r.members.some((m) => m.id === p.id && !m.online))
    .map(displayName);
  const status =
    missing?.length && !s.retrying
      ? plural(lobbyText.isAway, missing.length, { names: missing.join(", ") })
      : roomStatus(data, r, s.retrying);
  const close = () => show(null);
  const previous = useRef(count);
  const summary = useRef<HTMLDivElement>(null);
  const canInvite = s.host && count < r.limit && !s.error;
  const blocked =
    !!s.error ||
    s.retrying ||
    s.exhausted ||
    (group ? r.members.filter((m) => m.online).length < 2 : !!missing?.length);
  const online = r.members.filter((m) => m.online).length;
  /** Games for three or more wait until enough people are connected. */
  const short = (slug: string) => minPlayers(slug) > 2 && online < minPlayers(slug);
  const waiting = !!main && short(main.slug);
  const choose = useCallback(
    (game: Choice) => {
      if (blocked) {
        // Nobody can start yet: keep the pick here and show it above the list.
        select(game);
        show(null);
        summary.current?.scrollIntoView({ block: "start" });
      } else if (solo || short(game)) {
        select(game);
        if (r.selected) s.act("reset");
        show(null);
      } else s.choose(game);
    },
    [s, solo, r.selected, online, blocked],
  );
  useEffect(() => {
    if (
      (panel === "invite" && (!canInvite || count !== previous.current)) ||
      (panel === "picker" && !solo)
    )
      show(null);
    previous.current = count;
  }, [panel, canInvite, solo, count]);
  const picker = (
    <Picker
      games={available}
      host={s.host}
      count={group ? 0 : count}
      choose={choose}
      suggestion={r.suggestion}
    />
  );
  const invite = <InvitePanel session={s} lobby />;
  return (
    <section class="duo-online party room-lobby">
      <header class="room-head">
        <button class="duo-button" type="button" aria-label={lobbyText.back} onClick={leave}>
          ‹
        </button>
        <h1 title={title} data-long={title.length > 20}>
          {saved ? (
            <button
              type="button"
              class="room-title"
              aria-haspopup="dialog"
              onClick={() => show("actions")}
            >
              {(saved.settings.avatar || saved.settings.color) && (
                <span
                  class="phone-avatar"
                  aria-hidden="true"
                  style={{ background: palette[saved.settings.color ?? "sky"] }}
                >
                  {saved.settings.avatar ?? "★"}
                </span>
              )}{" "}
              <bdi>{title}</bdi>
            </button>
          ) : (
            <bdi>{title}</bdi>
          )}
        </h1>
        <button
          type="button"
          class="duo-button"
          aria-label={lobbyText.roomMenu}
          aria-haspopup="dialog"
          onClick={() => show("actions")}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4 6h16M4 12h16M4 18h16"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </header>
      <main class="room-scroll">
        <div class="room-layout" data-solo={solo}>
          <div class="room-summary" ref={summary}>
            {s.error ? (
              <div role="alert">{s.error}</div>
            ) : s.exhausted ? (
              <>
                <div role="alert">{lobbyText.connectionLost}</div>
                <RetryConnection session={s} />
              </>
            ) : status ? (
              <div role="status">{status}</div>
            ) : null}
            {main && waiting && (
              <div role="status">
                {fill(lobbyText.needsMore, { game: main.name, count: minPlayers(main.slug) })}
              </div>
            )}
            <RoomNotice room={s.savedRoom} />
            {!s.canResume && !s.savedRoom && !s.error && <small>{lobbyText.keepTab}</small>}
            {solo ? (
              <>
                {canInvite && invite}
                {!s.error && (
                  <button type="button" class="duo-button" onClick={() => show("picker")}>
                    {main ? fill(lobbyText.changeGame, { game: main.name }) : lobbyText.pickGame}
                  </button>
                )}
              </>
            ) : (
              <>
                {group && !s.error && <Lineup session={s} />}
                <ScoreCard data={data} you={r.you} history={() => show("history")} />
                {s.browsing && r.selected ? (
                  <>
                    <button
                      class="duo-button duo-button--primary"
                      type="button"
                      onClick={() => {
                        s.browsing = false;
                        s.refresh();
                      }}
                    >
                      {r.phase === "result"
                        ? lobbyText.backToResult
                        : r.table
                          ? fill(lobbyText.resumeGame, { game: main?.name ?? "" })
                          : lobbyText.backToGame}
                    </button>
                    {s.host && r.phase === "result" && (
                      <button type="button" class="duo-button" onClick={() => s.act("reset")}>
                        {lobbyText.chooseAnother}
                      </button>
                    )}
                  </>
                ) : (
                  main &&
                  !s.error && (
                    <button
                      type="button"
                      class="duo-button duo-button--primary room-replay"
                      disabled={!!blocked || waiting}
                      onClick={() => choose(choice.parse(main.slug))}
                    >
                      {fill(
                        (s.host ? lobbyText.play : lobbyText.suggest)[
                          waiting ? "range" : main.slug === data.lastGame ? "again" : "count"
                        ],
                        {
                          game: main.name,
                          count: isContest(main.slug)
                            ? Math.min(
                                main.roomOnly ? main.maxPlayers : 5,
                                r.members.filter((m) => m.online).length,
                              )
                            : group && main.slug !== "poker" && main.slug !== manifest.game
                              ? 2
                              : count,
                        } as never,
                      )}
                    </button>
                  )
                )}
              </>
            )}
            {saved && (
              <>
                {saved.lastPlayedAt !== null && (solo || !data.recent.length) && (
                  <button type="button" class="duo-link" onClick={() => show("history")}>
                    {lobbyText.seeHistory}
                  </button>
                )}
                {!s.error && (
                  <small>{fill(lobbyText.keptUntil, { date: roomDate(saved.expiresAt) })}</small>
                )}
              </>
            )}
            {s.error && (
              <button class="duo-button" type="button" onClick={leave}>
                {lobbyText.backToGames}
              </button>
            )}
          </div>
          {!solo && !s.error && !s.browsing && <div class="room-library">{picker}</div>}
        </div>
      </main>
      {!solo && canInvite && (
        <footer>
          <button type="button" class="duo-button" onClick={() => show("invite")}>
            <span aria-hidden="true">＋ </span>
            {lobbyText.inviteAnother}
          </button>
        </footer>
      )}
      {panel && (
        <RoomSheet
          key={panel}
          title={
            panel === "history"
              ? lobbyText.gameHistory
              : panel === "actions"
                ? saved
                  ? lobbyText.roomSettings
                  : lobbyText.roomMenu
                : panel === "invite"
                  ? lobbyText.inviteAnother
                  : lobbyText.firstGame
          }
          history={panel === "history"}
          close={close}
        >
          {panel === "history" ? (
            saved && s.savedRoom ? (
              <SavedHistory room={s.savedRoom} data={saved} you={r.you} />
            ) : (
              <History data={data} you={r.you} />
            )
          ) : panel === "actions" ? (
            saved ? (
              <Settings session={s} leave={leave} close={close} />
            ) : (
              <Actions data={data} session={s} close={close} leave={leave} />
            )
          ) : panel === "invite" ? (
            invite
          ) : (
            picker
          )}
        </RoomSheet>
      )}
      <Requests session={s} />
    </section>
  );
}
