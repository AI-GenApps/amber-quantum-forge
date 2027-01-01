import { useLayoutEffect, useState } from "preact/hooks";
import { fill } from "../i18n";
import { Thumbnail } from "../shell/GameTiles";
import { useServices } from "../shell/services";
import { Board } from "./Board";
import type { Lobby } from "./lobby";
import { onlineText } from "./messages/online";
import { FriendName, matchResult } from "./names";
import { paint } from "./paint";
import { Bars, playerName } from "./party/Bars";
import { Sheet, useMenuBack } from "./party/Sheet";
import { RoomRules } from "./RoomRules";
import { Roster } from "./Roster";
import { shapes, stageStyle } from "./shape";
import { stageInfo } from "./stage";
import { UprightHint } from "./UprightHint";
export function RoomControls({ room: l, leave }: { room: Lobby; leave: () => void }) {
  const { games } = useServices();
  const [menu, show] = useState(false);
  const live = l.status === "playing";
  useLayoutEffect(() => {
    if (live) show(false);
  }, [live]);
  const match = l.match;
  useMenuBack(() => (menu ? back() : open()));
  const slug = match?.slug ?? l.game;
  if (!slug) return null;
  const game = games.find((g) => g.slug === slug);
  const info = stageInfo(slug, match?.state?.view);
  const player = (mine: boolean) => {
    const seat = mine === l.host ? 1 : 2;
    const side = seat === 1 ? "p1" : "p2";
    const away = !mine && l.status === "pairing";
    return {
      mine,
      seat,
      away,
      profile: mine ? l.room.me : l.room.friend,
      turn: live && match?.state?.phase === "playing" && info.turn === side,
      score: info.scores?.[side],
      status: away
        ? onlineText.reconnecting
        : l.pausedBy === side
          ? onlineText.paused
          : (mine ? l.mine : l.theirs) && !live
            ? onlineText.readyTick
            : undefined,
    };
  };
  const open = () => {
    if (live) l.pause();
    show(true);
  };
  const back = () => {
    show(false);
    if (l.paused) l.ready();
  };
  const exit = (
    <button class="duo-button exit-room" type="button" onClick={leave}>
      {l.host ? onlineText.closeRoom : onlineText.leaveRoom}
    </button>
  );
  const choose = (
    <button
      class="duo-button"
      type="button"
      onClick={() => {
        if (!match || l.result || confirm(onlineText.endForEveryone)) l.browse();
      }}
    >
      {onlineText.chooseAnother}
    </button>
  );
  return (
    <section
      class="duo-online room-stage"
      style={stageStyle(slug)}
      data-shape={shapes[slug]}
      data-game-id={slug}
      data-paint={paint(slug)}
      data-live={live}
    >
      <Bars people={[player(false)]} open={open} />
      <main class="room-field">
        {match ? (
          <FriendName.Provider value={playerName(player(false))}>
            <Board match={match} frozen={!live} />
          </FriendName.Provider>
        ) : (
          <div class="ready-panel">
            {game && <Thumbnail game={game} eager />}
            <h1>{game?.name}</h1>
            {l.peer.diagnostics && <p data-testid="diagnostics">{l.peer.diagnostics.summary()}</p>}
            <button
              class="duo-button duo-button--primary"
              type="button"
              disabled={l.mine}
              onClick={() => l.ready()}
            >
              {l.mine ? onlineText.waitingFriend : l.paused ? onlineText.resume : onlineText.ready}
            </button>
          </div>
        )}
        <UprightHint
          game={slug}
          playing={live && !menu && !l.result && !l.error && match?.state?.phase === "playing"}
        />
      </main>
      {match && !menu && (l.error || l.status === "lobby") && (
        <div class="match-overlay" role={l.error ? "alert" : "status"}>
          {l.error ? (
            <>
              <strong>{fill(onlineText.matchEnded, { reason: l.error })}</strong>
              {exit}
            </>
          ) : (
            <>
              <strong>
                {l.result
                  ? matchResult(match.state, match.seat, playerName(player(false)))
                  : l.pausedBy
                    ? l.pausedBy === l.session.seat
                      ? onlineText.youPaused
                      : fill(onlineText.namePaused, { name: playerName(player(false)) ?? "" })
                    : onlineText.gamePaused}
              </strong>
              <button
                class="duo-button duo-button--primary"
                type="button"
                disabled={l.mine}
                onClick={() => l.ready()}
              >
                {l.mine
                  ? onlineText.waitingFriend
                  : l.result
                    ? onlineText.rematch
                    : onlineText.resume}
              </button>
              {l.result && choose}
            </>
          )}
        </div>
      )}
      <Bars people={[player(true)]} />
      {menu && (
        <Sheet title={game?.name ?? onlineText.room} back={back}>
          <RoomRules game={game} />
          <Roster room={l} />
          {!l.error && choose}
          {exit}
        </Sheet>
      )}
    </section>
  );
}
