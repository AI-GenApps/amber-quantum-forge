import { fill } from "../../two-player-shared/src/i18n";
import { plural } from "../../two-player-shared/src/i18n/format";
import { tvText } from "../../two-player-shared/src/messages/tv";
import { seatWords } from "../../two-player-shared/src/online/messages/seats";
import { seatText } from "../../two-player-shared/src/shell/messages/seats";
import "./phone.css";
import type { TvFrame } from "@repo/duo-protocol/tv";
import { ROOM_GAMES } from "@web-games/two-player-shared/catalog";
import { Suspense } from "preact/compat";
import { useErrorBoundary, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { lazy } from "../../two-player-shared/src/i18n/lazy";
import { PublicBoard } from "../../two-player-shared/src/online/party/PublicBoard";
import { thumbnailFor } from "../../two-player-shared/src/shell/thumbnails";
import "../../two-player-shared/src/online/party/tv-fonts.css";

import { Avatar, Confetti, Winner } from "./Atmosphere";
import { useBoardMotion } from "./BoardMotion";
import { Poker } from "./Poker";
import { detail, note, tableLabels, tally } from "./phoneLabels";
import { Race } from "./Race";

const Live = lazy(() => import("./Live").then((m) => ({ default: m.Live })));
const PhoneBoard = lazy(() => import("./PhoneBoard").then((m) => ({ default: m.PhoneBoard })));
const Contest = lazy(() => import("./Contest").then((m) => ({ default: m.Contest })));
const title = (slug: string | null) =>
  slug === "poker" ? "Poker" : (ROOM_GAMES.find((g) => g.slug === slug)?.name ?? tvText.choosing); // english: the game's own name
type Props = { frame: TvFrame; leave: () => void };
/** Words the names nobody chose, and the title of an unnamed room, in this screen's language. */
function named(frame: TvFrame): TvFrame {
  const name = (code: string) => seatWords.names[Number(code.slice(1)) - 1] ?? code;
  const shown = (value: string) => (value.startsWith("#") ? name(value) : value);
  const members = frame.members.map((m) => ({ ...m, name: shown(m.name) }));
  const { last } = frame;
  return {
    ...frame,
    members,
    title: frame.title || members.map((m) => m.name).join(" & "),
    last: last && { ...last, winner: last.winner === null ? null : shown(last.winner) },
  };
}
export function Room({ frame: sent, leave }: Props) {
  const frame = useMemo(() => named(sent), [sent]);
  const { last } = frame;
  const [ended, set] = useState(false);
  const [showdown, show] = useState(false);
  useLayoutEffect(() => {
    set(false);
    show(!!last?.poker && last.remaining > 14000);
    if (!last?.remaining) return;
    const timer = setTimeout(() => set(true), last.remaining);
    const endHand = setTimeout(() => show(false), Math.max(0, last.remaining - 14000));
    return () => {
      clearTimeout(timer);
      clearTimeout(endHand);
    };
  }, [last]);
  return (
    <>
      {!!last?.remaining && !ended && <Confetti draw={!last.winner && !last.formerWinner} />}
      <Screen frame={frame} leave={leave} ended={ended} showdown={showdown} />
    </>
  );
}
function Screen({
  frame: f,
  leave,
  ended,
  showdown,
}: Props & { ended: boolean; showdown: boolean }) {
  const { members, game, last } = f;
  const final = !!last?.remaining && !ended;
  const board = final ? last.board : f.board;
  const root = useBoardMotion(board);
  const member = (seat: number) => members.find((m) => m.seat === seat)!;
  const names = (seats: number[]) => seats.map((n) => member(n).name);
  const ready = f.players.filter((n) => member(n).ready).length;
  const [confirming, confirm] = useState(false);
  const control = useRef<HTMLButtonElement>(null);
  const focused = useRef(false);
  useLayoutEffect(() => {
    if (focused.current) control.current?.focus();
  }, [confirming]);
  const quit = confirming ? (
    <>
      <button type="button" ref={control} onClick={() => confirm(false)}>
        {tvText.cancel}
      </button>
      <button type="button" onClick={leave}>
        {tvText.confirmLeave}
      </button>
    </>
  ) : (
    <button
      type="button"
      ref={control}
      onClick={() => {
        focused.current = true;
        confirm(true);
      }}
    >
      {tvText.leaveTv}
    </button>
  );
  const result = <Winner frame={f} />;
  const winner = last?.formerWinner ? tvText.formerPlayer : last?.winner;
  const opponent =
    last?.players.length === 2 && winner
      ? last.players
          .map((n) => (n ? member(n).name : tvText.formerPlayer))
          .find((n) => n !== winner)
      : null;
  const waiting = f.waiting.length > 0 && (
    <div class="tv-cut">
      {fill(f.live ? tvText.watching : tvText.inLine, { names: names(f.waiting).join(", ") })}
    </div>
  );
  const [failed, reset] = useErrorBoundary((error) => console.warn("TV drawing failed", error));
  useLayoutEffect(reset, [f.stream]);
  if (!failed && f.stream && (f.live || final))
    return (
      <Suspense fallback={<p>{tvText.loadingGame}</p>}>
        <Live
          key={f.stream}
          matchId={f.stream}
          title={title(final ? last.game : game)}
          room={f}
          result={final ? result : null}
        >
          {quit}
        </Live>
      </Suspense>
    );
  const contest = final ? last.contest : f.contest;
  if (contest)
    return (
      <Suspense fallback={<p>{tvText.loadingGame}</p>}>
        <Contest frame={f} {...contest} result={final ? result : null}>
          {quit}
        </Contest>
      </Suspense>
    );
  const poker = final && showdown ? last.poker : f.poker;
  if (poker)
    return (
      <Poker frame={f} table={poker}>
        {quit}
      </Poker>
    );
  const race = final ? last.race : f.race;
  if (race)
    return (
      <Race frame={f} board={race} result={final ? result : null}>
        {quit}
      </Race>
    );
  if (f.live || final) {
    const phone = final ? last.phone : f.phone;
    const table = board && "game" in board ? tableLabels(board) : undefined;
    const score = phone ? tally(phone) : table;
    const hint = (phone || table) && f.paused ? tvText.paused : phone ? note(phone) : table?.hint;
    const slug = final ? last.game : game;
    const art = slug && thumbnailFor(slug);
    const check = board && "position" in board && board.status.kind === "check";
    const players = final
      ? last.players.map((seat) =>
          seat ? member(seat) : { name: tvText.formerPlayer, wins: 0, seat: 0 },
        )
      : f.players.map(member);
    return (
      <div ref={root} class="tv-split" data-final={final} data-game={slug}>
        {phone ? (
          <Suspense fallback={<p>{tvText.loadingBoard}</p>}>
            <PhoneBoard position={phone} lastCell={final ? last.lastCell : f.lastCell} />
          </Suspense>
        ) : board ? (
          <PublicBoard board={board} names={players.map((m) => m.name)} />
        ) : (
          <div class="tv-art">
            {art && <img src={art} alt="" />}
            <h1>{title(slug)}</h1>
          </div>
        )}
        <div class="tv-panel">
          <header>
            <b>
              {board || phone
                ? title(slug)
                : f.paused
                  ? tvText.paused
                  : final
                    ? tvText.gameOver
                    : tvText.playing}
            </b>
            {quit}
          </header>
          {final && <div class="tv-card tv-yellow tv-win tv-cut">{result}</div>}
          <div class="tv-caption">
            <span class="tv-cut">{f.title}</span>
            <span>{score?.label ?? tvText.roomWins}</span>
          </div>
          <div class="tv-people" data-many={players.length > 3}>
            {players.map((m, i) => (
              <div
                key={m.seat || i + 6}
                data-turn={!final && f.turn === m.seat}
                class={"tv-card tv-who" + (!final && f.turn === m.seat ? " tv-yellow" : "")}
              >
                <Avatar name={m.name} seat={board || phone ? i + 1 : m.seat} />
                <div>
                  <b class="tv-cut">{m.name}</b>
                  <small>
                    {phone
                      ? detail(phone, i)
                      : table
                        ? table.sides[i]
                        : board
                          ? i
                            ? seatText.blue
                            : seatText.red
                          : f.scores?.[i] !== undefined
                            ? plural(slug === "poker" ? tvText.chips : tvText.points, f.scores[i])
                            : ""}
                    {!final && f.turn === m.seat
                      ? " · " + (check ? tvText.inCheck : tvText.toPlay)
                      : ""}
                  </small>
                </div>
                <strong>{score?.values[i ? "p2" : "p1"] ?? m.wins}</strong>
              </div>
            ))}
          </div>
          {hint && !final && <b class="tv-board-note">{hint}</b>}
          {final
            ? slug !== "poker" &&
              slug !== "snakes-ladders" && (
                <div class="tv-cut">
                  {fill(tvText.upNextNames, { names: names(f.players).join(tvText.versus) })}
                </div>
              )
            : waiting}
        </div>
      </div>
    );
  }
  return (
    <div class="tv-lobby">
      <header>
        <b class="tv-cut">{f.title}</b>
        <span>{plural(tvText.players, members.length)}</span>
        {quit}
      </header>
      <div class="tv-grid">
        <div class="tv-card tv-list">
          {members.map((m) => (
            <div class="tv-row" key={m.seat}>
              <Avatar {...m} />
              <b class="tv-cut">{m.name}</b>
              <span data-ready={m.ready}>
                {!m.online
                  ? tvText.away
                  : m.ready
                    ? tvText.ready
                    : game && f.players.includes(m.seat)
                      ? tvText.notReady
                      : tvText.online}
              </span>
              <strong>{m.wins}</strong>
            </div>
          ))}
          <footer>{tvText.winsInRoom}</footer>
        </div>
        <div class="tv-panel">
          <div class="tv-card tv-yellow tv-next">
            {members.length === 1 ? (
              <>
                <h2>{tvText.waitingForOthers}</h2>
                {tvText.inviteFriends}
              </>
            ) : (
              <>
                {tvText.upNext}
                <h2>{title(game)}</h2>
                <div class="tv-cut">
                  {names(f.players).join(f.players.length === 2 ? tvText.versus : ", ")}
                </div>
                {waiting}
                {game && (
                  <>
                    {fill(tvText.readyCount, { ready, total: f.players.length })}
                    <div class="tv-progress">
                      <div style={{ width: (100 * ready) / f.players.length + "%" }} />
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          <div class="tv-card tv-last">
            {tvText.lastGame}
            <b class="tv-cut">
              {last
                ? title(last.game) +
                  " · " +
                  (opponent
                    ? fill(tvText.beat, { winner: winner!, loser: opponent })
                    : winner
                      ? fill(seatText.wins, { name: winner })
                      : seatText.draw)
                : tvText.noGames}
            </b>
          </div>
        </div>
      </div>
    </div>
  );
}
