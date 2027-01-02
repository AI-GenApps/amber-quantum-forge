import { isOpen } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";
import { Suspense } from "preact/compat";
import { useLayoutEffect, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { lazy } from "../../i18n/lazy";
import { Thumbnail } from "../../shell/GameTiles";
import { useServices } from "../../shell/services";
import { Board } from "../Board";
import { cachedGame } from "../loader";
import { FriendName, matchResult, outcome } from "../names";
import { paint } from "../paint";
import { RoomRules } from "../RoomRules";
import { shapes, stageStyle } from "../shape";
import { stageInfo } from "../stage";
import { UprightHint } from "../UprightHint";
import { Bars, playerName } from "./Bars";
import { Race } from "./Board";
import { HousieResult, MatchVote, PeerWait, RetryConnection, Scores, Waiting } from "./Controls";
import { GameMenu } from "./GameMenu";
import { InvitePanel } from "./InvitePanel";
import { hasMatch } from "./matchExists";
import { partyText } from "./messages/party";
import { Requests } from "./Requests";
import { RoomNotice } from "./roomNotices";
import { useMenuBack } from "./Sheet";
import type { Session } from "./session";
import { TableScreen } from "./TableScreen";
import { useWaiting } from "./useWaiting";

const TrucoRules = lazy(() =>
  import("./lobby/TrucoRules").then((m) => ({ default: m.TrucoRules })),
);
const WordLanguage = lazy(() =>
  import("./lobby/WordLanguage").then((m) => ({ default: m.WordLanguage })),
);

export function Stage({ session: s, leave }: { session: Session; leave: () => void }) {
  const { games } = useServices();
  const r = s.roster,
    l = s.group.pair;
  const [menu, show] = useState(false);
  const offline = s.players.find((m) => !m.online);
  const absent =
    offline ??
    (l?.status === "pairing" && !s.retrying ? s.players.find((m) => m.id !== r?.you) : undefined);
  const { offer, dismiss } = useWaiting(absent?.id);
  const count = l?.countdown || s.raceCountdown;
  useLayoutEffect(() => {
    if (count > 0) show(false);
  }, [count]);
  useMenuBack(() => (menu ? back() : open()));
  if (!r?.selected) return null;
  const game = games.find((g) => g.slug === r.selected);
  const race = r.selected === manifest.game,
    peer = !race && !s.usesTable(r.selected);
  const ended = s.error || l?.error || (r.ended ? partyText.matchUnavailable : "");
  const pairing = l?.status === "pairing";
  const reconnect = !!(s.retrying || offline || pairing || (!r.table && !s.connected));
  const legacy = r.table && r.coordinated === undefined && r.phase === "paused";
  const paused =
    r.pausedBy ||
    (legacy ? -1 : undefined) ||
    (l?.paused && !l.coordinated && !l.pausedBy ? -1 : undefined) ||
    (l?.pausedBy ? s.players[l.pausedBy === "p1" ? 0 : 1]?.seat : undefined);
  const result = peer && l?.match ? !!l.result : r.phase === "result" || !!l?.result;
  const restored = s.group.restored;
  const mod = cachedGame(restored?.game ?? null);
  const match =
    l?.match ??
    (restored?.game && restored.state && mod
      ? {
          slug: restored.game,
          state: restored.state,
          game: mod,
          seat: s.leader ? ("p1" as const) : ("p2" as const),
          submit: () => false,
        }
      : null);
  const live = !ended && (peer ? l?.status === "playing" : r.phase === "playing");
  const playable =
    live && !menu && !result && !count && !reconnect && match?.state?.phase === "playing";
  const info = stageInfo(r.selected, r.table?.view ?? match?.state?.view);
  const turn = !live
    ? null
    : r.table
      ? r.table.turn
      : race
        ? s.board?.turn
        : match?.state?.phase === "playing" && info.turn
          ? s.players[info.turn === "p1" ? 0 : 1]?.seat
          : null;
  const people = s.players.map((m, index) => {
    const mine = m.id === r.you;
    const side = index === 0 ? "p1" : "p2";
    const ready = peer ? (mine ? l?.mine : l?.theirs) : m.ready;
    const away = !ended && (mine ? s.retrying : !m.online || absent?.id === m.id);
    const status = away
      ? s.players.length > 2 || (s.savedRoom && !m.until)
        ? partyText.away
        : offer
          ? partyText.awayMenu
          : partyText.reconnecting
      : !count && paused === m.seat
        ? partyText.paused
        : (!hasMatch(s) || result) && ready
          ? partyText.readyTick
          : race && r.members.length === 2 && s.board
            ? fill(partyText.square, { n: s.board.positions[s.board.seats.indexOf(m.seat)] ?? 0 })
            : undefined;
    return {
      role: s.savedRoom?.roster?.lineup ? index + 1 : m.seat,
      seat: m.seat,
      mine,
      away,
      turn: m.seat === turn,
      profile: s.group.summary.cards.find((c) => c.seat === m.seat)?.profile,
      score: hasMatch(s) && !race ? info.scores?.[side] : undefined,
      status,
    };
  });
  const contest = r.table && "game" in r.table.view;
  const compact =
    contest || people.length > 2 || (people.length === 1 && (race || r.table?.game === "poker"));
  const friend = people.filter((p) => !p.mine);
  const rival = friend[0] && playerName(friend[0]);
  const mine = people.filter((p) => p.mine);
  const pauser = people.find((p) => p.seat === paused);
  const winnerName = people.find((p) => p.seat === (r.table?.winner ?? s.board?.winner));
  const resume = () => (l ? s.savedRoom?.defer(() => l.ready()) || l.ready() : s.act("ready"));
  const open = () => {
    if (live && !r.table && !reconnect) {
      if (l) l.pause();
      else s.act("pause");
    }
    show(true);
  };
  const back = () => {
    show(false);
    if (paused && !reconnect && !ended && !count) resume();
  };
  const choose = s.host && !s.error && (
    <button class="duo-button" type="button" onClick={() => s.act("reset")}>
      {partyText.chooseAnother}
    </button>
  );
  const exit = (
    <button class="duo-button exit-room" type="button" onClick={leave}>
      {s.error
        ? partyText.back
        : s.savedRoom
          ? partyText.backToGames
          : s.host
            ? partyText.closeRoom
            : partyText.leaveRoom}
    </button>
  );
  const watchMenu = menu && isOpen(r.selected);
  const pending = r.pending.length;
  const request = s.savedRoom?.change;
  const prompt = s.host && request && !request.declined && !result && !ended;
  const vote = (
    <MatchVote session={s} peer={peer} reconnect={reconnect} result={result} resume={resume} />
  );
  return (
    <section
      class="duo-online party room-stage"
      style={contest ? { "--stage-height": "100%" } : stageStyle(r.selected, people.length)}
      data-shape={shapes[r.selected]}
      data-live={live}
      data-game-id={r.selected}
      data-paint={paint(r.selected)}
    >
      {(!result || menu) && <RoomNotice room={s.savedRoom} />}
      <Bars
        people={contest ? [] : compact ? people : friend}
        title={contest ? game?.name : undefined}
        snakes={race}
        open={open}
        attention={offer || pending > 0}
      />
      <main class="room-field" data-table={r.table?.game} data-move={r.table?.seq}>
        <FriendName.Provider value={rival}>
          {r.table ? (
            <TableScreen session={s} table={r.table} />
          ) : race && s.board ? (
            <Race session={s} />
          ) : match ? (
            <Board match={match} frozen={!live || reconnect} />
          ) : !ended && !hasMatch(s) ? (
            <div class="ready-panel">
              {game && <Thumbnail game={game} eager />}
              <h1>{game?.name}</h1>
              {(r.selected === "impostor" || r.selected === "charades") && s.savedRoom && (
                <Suspense fallback={null}>
                  <WordLanguage session={s} />
                </Suspense>
              )}
              {r.selected === "truco" && s.savedRoom && (
                <Suspense fallback={null}>
                  <TrucoRules session={s} />
                </Suspense>
              )}
              {l?.peer.diagnostics && (
                <p data-testid="diagnostics">{l.peer.diagnostics.summary()}</p>
              )}
              {peer && !l?.room.friend ? <PeerWait session={s} /> : vote}
              {!menu && race && s.host && r.members.length < r.limit && (
                <details>
                  <summary>{partyText.invitePlayers}</summary>
                  <InvitePanel session={s} />
                </details>
              )}
            </div>
          ) : null}
        </FriendName.Provider>
        <UprightHint game={r.selected} playing={playable} />
      </main>
      {!menu && (ended || s.exhausted || count || (paused && !reconnect) || result) ? (
        <div class="match-overlay" role={ended || s.exhausted ? "alert" : "status"}>
          {ended ? (
            <>
              <strong>{fill(partyText.matchEnded, { reason: ended })}</strong>
              {choose}
              {exit}
            </>
          ) : s.exhausted ? (
            <>
              <strong>{partyText.connectionLost}</strong>
              <RetryConnection session={s} />
              {s.signalled && choose}
              {exit}
            </>
          ) : count ? (
            <strong class="resume-count">{count}</strong>
          ) : result ? (
            <>
              <strong>
                {l?.result
                  ? matchResult(match?.state, s.leader ? "p1" : "p2", rival)
                  : outcome(winnerName && { mine: winnerName.mine, name: playerName(winnerName) })}
                <HousieResult session={s} />
              </strong>
              <RoomNotice room={s.savedRoom} />
              {vote}
              {choose}
              <Scores session={s} />
            </>
          ) : (
            <>
              <strong>
                {pauser
                  ? pauser.mine
                    ? partyText.youPaused
                    : fill(partyText.namePaused, { name: playerName(pauser)! })
                  : partyText.gamePaused}
              </strong>
              {legacy ? (
                vote
              ) : (
                <button
                  class="duo-button duo-button--primary"
                  type="button"
                  onClick={resume}
                  disabled={l?.mine}
                >
                  {partyText.resume}
                </button>
              )}
            </>
          )}
        </div>
      ) : null}
      {!compact && <Bars people={mine} snakes={race} />}
      {(menu || prompt) && (
        <GameMenu
          leave={leave}
          key={r.generation}
          session={s}
          title={game?.name ?? partyText.room}
          back={back}
          active={!!(hasMatch(s) || s.savedRoom?.roster?.matchId) && !result && !ended}
        >
          {offer && absent && (
            <Waiting
              session={s}
              absent={absent}
              keep={() => {
                dismiss();
                back();
              }}
              close={() => show(false)}
            />
          )}
          <RoomRules game={game} />
          <Scores session={s} />
          {s.savedRoom && (
            <button
              type="button"
              class="duo-button"
              onClick={() => {
                s.browsing = true;
                s.refresh();
              }}
            >
              {partyText.roomLobby}
            </button>
          )}
          {s.host && (
            <>
              {watchMenu && <Requests session={s} menu />}
              {!watchMenu && pending > 0 && <p>{plural(partyText.forNextGame, pending)}</p>}
              {r.members.length < r.limit && (
                <details>
                  <summary>{partyText.invitePlayers}</summary>
                  <InvitePanel session={s} />
                </details>
              )}
            </>
          )}
          {exit}
        </GameMenu>
      )}
      {!watchMenu && pending > 0 && <Requests session={s} menu={menu} />}
    </section>
  );
}
