import { type Board, colors } from "@repo/duo-protocol/party";
import type { TvFrame } from "@repo/duo-protocol/tv";
import { ROOM_GAMES } from "@web-games/two-player-shared/catalog";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { Cells, Ladders, Snakes } from "../../two-player-shared/src/games/67-snakes-ladders/Board";
import {
  JUMP_ART,
  type Pt,
  snakeShape,
  squareCentre,
} from "../../two-player-shared/src/games/67-snakes-ladders/geometry";
import { fill } from "../../two-player-shared/src/i18n";
import { rich } from "../../two-player-shared/src/i18n/rich";
import { tvText } from "../../two-player-shared/src/messages/tv";
import { Winner } from "./Atmosphere";
import "./race.css";

const numbers = Array.from({ length: 100 }, (_, i) => {
  const square = i + 1;
  const { x, y } = squareCentre(square);
  return (
    <text key={square} x={x - 4.3} y={y - 1.6} class="sl-num">
      {square}
    </text>
  );
});
function location(b: Board, i: number) {
  const square = b.positions[i]!;
  if (!square) return { x: 18 + i * 9, y: 105 };
  const group = b.positions.flatMap((p, j) => (p === square ? [j] : []));
  const { x, y } = squareCentre(square);
  const slot = group.indexOf(i);
  if (group.length === 1) return { x: x + 1.25, y: y + 1.45 };
  if (group.length === 2) return { x: x + (slot ? 2.45 : -2.45), y: y + 1.45 };
  const bottom = slot < 3;
  return {
    x: x + (bottom ? (slot - 1) * 3.25 : slot === 3 ? 3 : -0.3),
    y: y + (bottom ? 3 : -0.2),
  };
}
const transform = ({ x, y }: Pt) => "translate(" + x + "px," + y + "px)";
function Piece({ b, i }: { b: Board; i: number }) {
  const ref = useRef<SVGGElement>(null);
  const prior = useRef(b);
  const square = b.positions[i]!;
  const count = b.positions.filter((n) => n === square).length;
  const size = !square ? 3.7 : count === 1 ? 3.1 : count === 2 ? 2.25 : 1.5;
  useLayoutEffect(() => {
    const old = prior.current;
    prior.current = b;
    const el = ref.current;
    if (!el || old.move === b.move) return;
    if (old.move + 1 !== b.move || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const anim of el.getAnimations()) anim.cancel();
      return;
    }
    if (old.turn !== b.seats[i] || old.winner || !b.die) return;
    const from = old.positions[i]!;
    const landed = Math.min(100, from + b.die);
    const path = [location(old, i)];
    for (let j = from + 1; j <= landed; j++) path.push(squareCentre(j));
    const art = JUMP_ART.find((a) => a.jump.from === landed && a.jump.to === square);
    const duration = (landed - from) * 125;
    const total = duration + (art ? 520 : 0) + 70;
    const frames = path.map((p, j) => ({ transform: transform(p), offset: (j * 125) / total }));
    if (art?.jump.kind === "snake") {
      const curve = snakeShape(landed, square, art.index).centre;
      for (const [j, p] of curve.entries()) {
        frames.push({
          transform: transform(p),
          offset: (duration + (520 * j) / (curve.length - 1)) / total,
        });
      }
    }
    frames.push({ transform: transform(location(b, i)), offset: 1 });
    el.animate(frames, { duration: total });
  }, [b, i, square]);
  const seat = b.seats[i]!;
  return (
    <g
      ref={ref}
      style={{ transform: transform(location(b, i)) }}
      data-square={square}
      data-seat={seat}
    >
      <circle r={size} fill={colors[seat - 1]} stroke="#201a35" stroke-width=".58" />
      <text y={size * 0.45} text-anchor="middle" font-size={size * 1.35} fill="#201a35">
        {seat}
      </text>
    </g>
  );
}
export function Race({
  frame: f,
  board: b,
  result,
  children,
}: {
  frame: TvFrame;
  board: Board;
  result: ComponentChildren;
  children: ComponentChildren;
}) {
  const index = b.seats.indexOf(b.turn);
  const last = b.winner ?? b.seats[(index + b.seats.length - 1) % b.seats.length];
  const pending = !f.live && !result;
  const name = (seat: number) => {
    const current = result ? f.last?.players[b.seats.indexOf(seat)] : seat;
    return f.members.find((m) => m.seat === current)?.name ?? tvText.formerPlayer;
  };
  return (
    <div class="tv-split tv-race" data-game="snakes-ladders">
      <svg viewBox="0 0 100 110" role="img" aria-label={tvText.raceBoard} data-move={b.move}>
        <Cells labels={false} />
        <rect
          x=".3"
          y=".3"
          width="99.4"
          height="99.4"
          fill="none"
          stroke="#201a35"
          stroke-width=".6"
        />
        <Ladders />
        <Snakes />
        {numbers}
        <text x="0" y="106.5" font-size="4.6">
          {tvText.start}
        </text>
        {b.seats.map((seat, i) => (
          <Piece key={seat} b={b} i={i} />
        ))}
      </svg>
      <div class="tv-panel">
        <header>
          <b>{ROOM_GAMES.find((g) => g.slug === "snakes-ladders")?.name}</b>
          {children}
        </header>
        {result ? (
          <div class="tv-card tv-win tv-yellow tv-cut">
            {b.winner ? (
              <Winner frame={f} badge={{ label: String(b.winner), color: colors[b.winner - 1] }} />
            ) : (
              result
            )}
          </div>
        ) : (
          <div class="tv-roll" data-rolled={b.move > 0}>
            <svg viewBox="0 0 10 10" role="img" aria-label={fill(tvText.die, { n: b.die })}>
              <rect
                x=".3"
                y=".3"
                width="9.4"
                height="9.4"
                rx="2"
                fill="white"
                stroke="#201a35"
                stroke-width=".6"
              />
              {["", "4", "08", "048", "0268", "02468", "023568"][b.die]!.split("").map((n) => (
                <circle
                  cx={2.5 + (Number(n) % 3) * 2.5}
                  cy={2.5 + Math.floor(Number(n) / 3) * 2.5}
                  r=".92"
                />
              ))}
            </svg>
            <div>
              <b class="tv-roll-name">
                {pending
                  ? tvText.checking
                  : f.paused
                    ? tvText.paused
                    : b.move
                      ? rich(tvText.rolled, {
                          name: <span class="tv-cut">{name(last!)}</span>,
                          die: b.die,
                        })
                      : tvText.readyToRoll}
              </b>
              <span class="tv-cut">{f.paused ? tvText.waitingPlayers : f.title}</span>
            </div>
          </div>
        )}
        <div class="tv-people" data-many={b.seats.length > 3}>
          {b.seats.map((seat, i) => (
            <div
              key={seat}
              data-turn={!result && !pending && b.turn === seat}
              class={"tv-card tv-who" + (!pending && b.turn === seat ? " tv-yellow" : "")}
            >
              <span class="tv-avatar" style={{ background: colors[seat - 1], color: "var(--ink)" }}>
                {seat}
              </span>
              <div>
                <b class="tv-cut">{name(seat)}</b>
                {b.turn === seat && !pending && (
                  <small>{result ? tvText.winner : f.paused ? tvText.paused : tvText.toRoll}</small>
                )}
              </div>
              <strong>{b.positions[i] || tvText.start}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
