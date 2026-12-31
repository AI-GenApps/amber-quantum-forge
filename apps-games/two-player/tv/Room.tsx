import "./phone.css";
import type { TvFrame } from "@repo/duo-protocol/tv";
import { ROOM_GAMES } from "@web-games/two-player-shared/catalog";
import { lazy, Suspense } from "preact/compat";
import { useErrorBoundary, useLayoutEffect, useRef, useState } from "preact/hooks";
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
  slug === "poker" ? "Poker" : (ROOM_GAMES.find((g) => g.slug === slug)?.name ?? "Choosing a game");
type Props = { frame: TvFrame; leave: () => void };
export function Room(props: Props) {
  const { last } = props.frame;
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
      {!!last?.remaining && !ended && <Confetti draw={!last.winner} />}
      <Screen {...props} ended={ended} showdown={showdown} />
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
        Cancel
      </button>
      <button type="button" onClick={leave}>
        Confirm leave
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
      Leave TV
    </button>
  );
  const result = <Winner frame={f} />;
  const opponent =
    last?.players.length === 2 && last.winner
      ? last.players
          .map((n) => (n ? member(n).name : "Former player"))
          .find((n) => n !== last.winner)
      : null;
  const waiting = f.waiting.length > 0 && (
    <div class="tv-cut">
      {f.live ? "Watching" : "In line"} · {names(f.waiting).join(", ")}
    </div>
  );
  const [failed, reset] = useErrorBoundary((error) => console.warn("TV drawing failed", error));
  useLayoutEffect(reset, [f.stream]);
  if (!failed && f.stream && (f.live || final))
    return (
      <Suspense fallback={<p>Loading game…</p>}>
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
      <Suspense fallback={<p>Loading game…</p>}>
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
    const hint = (phone || table) && f.paused ? "Paused" : phone ? note(phone) : table?.hint;
    const slug = final ? last.game : game;
    const art = slug && thumbnailFor(slug);
    const check = board && "position" in board && board.status.kind === "check";
    const players = final
      ? last.players.map((seat) =>
          seat ? member(seat) : { name: "Former player", wins: 0, seat: 0 },
        )
      : f.players.map(member);
    return (
      <div ref={root} class="tv-split" data-final={final} data-game={slug}>
        {phone ? (
          <Suspense fallback={<p>Loading board…</p>}>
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
              {board || phone ? title(slug) : f.paused ? "Paused" : final ? "Game over" : "Playing"}
            </b>
            {quit}
          </header>
          {final && <div class="tv-card tv-yellow tv-win tv-cut">{result}</div>}
          <div class="tv-caption">
            <span class="tv-cut">{f.title}</span>
            <span>{score?.label ?? "Room wins"}</span>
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
                            ? "Blue"
                            : "Red"
                          : f.scores?.[i] !== undefined
                            ? f.scores[i] + (slug === "poker" ? " chips" : " points")
                            : ""}
                    {!final && f.turn === m.seat ? (check ? " · In check" : " · To play") : ""}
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
                <div class="tv-cut">Up next · {names(f.players).join(" vs ")}</div>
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
        <span>
          {members.length} {members.length === 1 ? "player" : "players"}
        </span>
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
                  ? "Away"
                  : m.ready
                    ? "Ready"
                    : game && f.players.includes(m.seat)
                      ? "Not ready"
                      : "Online"}
              </span>
              <strong>{m.wins}</strong>
            </div>
          ))}
          <footer>Wins in this room</footer>
        </div>
        <div class="tv-panel">
          <div class="tv-card tv-yellow tv-next">
            {members.length === 1 ? (
              <>
                <h2>Waiting for others</h2>Invite friends from your phone.
              </>
            ) : (
              <>
                Up next<h2>{title(game)}</h2>
                <div class="tv-cut">
                  {names(f.players).join(f.players.length === 2 ? " vs " : ", ")}
                </div>
                {waiting}
                {game && (
                  <>
                    {ready} of {f.players.length} ready
                    <div class="tv-progress">
                      <div style={{ width: (100 * ready) / f.players.length + "%" }} />
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          <div class="tv-card tv-last">
            Last game
            <b class="tv-cut">
              {last
                ? title(last.game) +
                  " · " +
                  (opponent
                    ? last.winner + " beat " + opponent
                    : last.winner
                      ? last.winner + " wins"
                      : "Draw")
                : "No games yet"}
            </b>
          </div>
        </div>
      </div>
    </div>
  );
}
