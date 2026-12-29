import { pairGames, tables } from "@repo/duo-protocol/games";
import { type Choice, choice, manifest, type Roster } from "@repo/duo-protocol/party";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useServices } from "../../../shell/services";
import { compatible } from "../../capabilities";
import { RetryConnection } from "../Controls";
import { InvitePanel } from "../InvitePanel";
import { Requests } from "../Requests";
import type { Session } from "../session";
import { peerLobby, roomStatus, roomTitle } from "./data";
import { Picker } from "./Picker";
import { Actions, RoomSheet } from "./RoomSheet";
import { History, ScoreCard } from "./ScoreCard";
import "./lobby.css";

const common = [...pairGames, manifest.game, ...tables];
type Props = { session: Session; roster: Roster; preferred: Choice | undefined; leave: () => void };
type Panel = "history" | "actions" | "invite" | "picker";
export function RoomLobby({ session: s, roster: r, preferred, leave }: Props) {
  const { games } = useServices();
  const [panel, show] = useState<Panel | null>(() =>
    location.pathname === "/multiplayer/standings" ? "history" : null,
  );
  const [selected, select] = useState(preferred);
  const data = peerLobby(r, s.group.summary);
  const count = data.players.length;
  const solo = count === 1;
  const available = useMemo(
    () => games.filter((g) => compatible(g, Math.max(2, count), common)),
    [games, count],
  );
  const main = available.find((g) => g.slug === (r.selected ?? selected ?? data.lastGame));
  const title = roomTitle(data, r.you);
  const status = roomStatus(data, r, s.retrying);
  const close = () => show(null);
  const previous = useRef(count);
  const canInvite = s.host && count < r.limit && !s.error;
  const blocked = s.error || s.retrying || s.exhausted;
  const choose = useCallback(
    (game: Choice) => {
      if (solo) {
        select(game);
        if (r.selected) s.act("reset");
        show(null);
      } else s.choose(game);
    },
    [s, solo, r.selected],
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
      count={count}
      choose={choose}
      suggestion={r.suggestion}
    />
  );
  const invite = <InvitePanel session={s} lobby />;
  return (
    <section class="duo-online party room-lobby">
      <header class="room-head">
        <button class="duo-button" type="button" aria-label="Back" onClick={leave}>
          ‹
        </button>
        <h1 title={title} data-long={title.length > 20}>
          <bdi>{title}</bdi>
        </h1>
        <button
          type="button"
          class="duo-button"
          aria-label="Room menu"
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
          <div class="room-summary">
            {s.error ? (
              <div role="alert">{s.error}</div>
            ) : s.exhausted ? (
              <>
                <div role="alert">Connection lost</div>
                <RetryConnection session={s} />
              </>
            ) : status ? (
              <div role="status">{status}</div>
            ) : null}
            {!s.canResume && !s.error && <small>Keep this tab open to stay in the game.</small>}
            {solo ? (
              <>
                {canInvite && invite}
                {!s.error && (
                  <button type="button" class="duo-button" onClick={() => show("picker")}>
                    {main ? "Change game · " + main.name : "Pick a game"}
                  </button>
                )}
              </>
            ) : (
              <>
                <ScoreCard data={data} you={r.you} history={() => show("history")} />
                {main && !s.error && (
                  <button
                    type="button"
                    class="duo-button duo-button--primary room-replay"
                    disabled={!!blocked}
                    onClick={() => choose(choice.parse(main.slug))}
                  >
                    {s.host ? "Play" : "Suggest"} {main.name}
                    {main.slug === data.lastGame ? " again" : " · " + count + " players"}
                  </button>
                )}
              </>
            )}
            {s.error && (
              <button class="duo-button" type="button" onClick={leave}>
                Back to games
              </button>
            )}
          </div>
          {!solo && !s.error && (
            <div class="room-library" inert={!!blocked}>
              {picker}
            </div>
          )}
        </div>
      </main>
      {!solo && canInvite && (
        <footer>
          <button type="button" class="duo-button" onClick={() => show("invite")}>
            <span aria-hidden="true">＋ </span>Invite another player
          </button>
        </footer>
      )}
      {panel && (
        <RoomSheet
          key={panel}
          title={
            panel === "history"
              ? "Game history"
              : panel === "actions"
                ? "Room menu"
                : panel === "invite"
                  ? "Invite another player"
                  : "Choose your first game"
          }
          history={panel === "history"}
          close={close}
        >
          {panel === "history" ? (
            <History data={data} you={r.you} />
          ) : panel === "actions" ? (
            <Actions data={data} session={s} close={close} leave={leave} />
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
