import type { ContestView } from "@repo/duo-protocol/table";
import { ludoMoves } from "@web-games/two-player-core/room";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import type { PlayProps } from "../../online/party/contest/display";
import { text } from "./messages";
import "./board.css";

type View = Extract<ContestView, { game: "ludo" }>;
export const colors = ["#ff735f", "#56d49d", "#ffce45", "#66b8ff"];
const ink = "#201a35";
export function mark(corner: number) {
  return "ABCD"[corner];
}
function rotate(x: number, y: number, n: number) {
  for (let i = 0; i < n; i++) [x, y] = [14 - y, x];
  return [x * 40 + 20, y * 40 + 20] as const;
}
function point(p: number, corner: number, i: number) {
  if (p < 0) return rotate(1.35 + (i % 2) * 2.3, 1.35 + Math.floor(i / 2) * 2.3, corner);
  if (p >= 51) return rotate(p === 57 ? 6.1 : 0.5 + ((p - 51 + 0.5) * 5) / 6, 7, corner);
  const q = p % 13;
  return rotate(
    q < 5 ? q + 1 : q < 11 ? 6 : q - 4,
    q < 5 ? 6 : q < 11 ? 10 - q : 0,
    (corner + Math.floor(p / 13)) % 4,
  );
}
function Track({
  corner: n,
  active,
  used,
  shared,
}: {
  corner: number;
  active: boolean;
  used: boolean;
  shared: (x: number, y: number) => boolean;
}) {
  const color = colors[n];
  return (
    <g transform={`rotate(${90 * n} 300 300)`}>
      <rect x="4" y="4" width="232" height="232" rx="18" fill={color} opacity={used ? 1 : 0.32} />
      <rect
        x="27"
        y="27"
        width="186"
        height="186"
        rx="32"
        fill={ink}
        opacity=".84"
        stroke={active ? "white" : ink}
        stroke-width={active ? 9 : 2}
      />
      <text x="120" y="131" fill={color} font-size="35" transform={`rotate(${-90 * n} 120 120)`}>
        {mark(n)}
      </text>
      {Array.from({ length: 4 }, (_, i) => (
        <circle
          cx={74 + (i % 2) * 92}
          cy={74 + Math.floor(i / 2) * 92}
          r="34"
          fill={color}
          opacity=".32"
        />
      ))}
      {Array.from({ length: 19 }, (_, i) => {
        const [x, y] = point(i < 13 ? i : 51 + i - 13, 0, 0);
        return (
          <g transform={`translate(${x} ${y}) scale(${i >= 13 ? 5 / 6 : 1} 1)`}>
            <rect
              x="-19"
              y="-19"
              width="38"
              height="38"
              rx="5"
              fill={i === 0 || i >= 13 ? color : "#fff9e8"}
            />
            {(i === 8 || i === 0) && !shared(...point(i, n, 0)) ? (
              <path d="M0 -15 4 -5 15 -4 7 3 9 14 0 8 -9 14 -7 3 -15 -4 -4 -5Z" fill={ink} />
            ) : i === 13 ? (
              <path d="M-9 -10 6 0 -9 10" stroke={ink} stroke-width="5" fill="none" />
            ) : null}
          </g>
        );
      })}
      <path d="M240 240 300 300 240 360Z" fill={color} stroke={ink} stroke-width="3" />
    </g>
  );
}
export function Board({
  view: v,
  seq,
  send,
  reduced = false,
  lastMarker,
}: PlayProps<View> & { reduced?: boolean; lastMarker?: ComponentChildren }) {
  const prev = useRef(seq);
  const [step, set] = useState<number | null>(null);
  const last = v.last;
  const moves = ludoMoves(v);
  const choose =
    send && moves.length > 1 ? (piece: number) => send({ type: "piece", piece }) : undefined;
  useLayoutEffect(() => {
    const adjacent = prev.current + 1 === seq;
    prev.current = seq;
    set(null);
    if (
      !adjacent ||
      reduced ||
      !last ||
      last.piece === null ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    let p = last.from;
    const to = p === -1 ? 0 : p + last.die;
    set(p);
    const timer = setInterval(() => {
      if (++p >= to) {
        clearInterval(timer);
        set(null);
      } else set(p);
    }, 85);
    return () => clearInterval(timer);
  }, [seq, reduced]);
  const tokens = v.rows.flatMap((r) =>
    r.pieces.flatMap((p, i) => {
      const moving = step !== null && last?.seat === r.seat && last.piece === i;
      if (!moving && p === 57) return [];
      const pos = moving ? step : p;
      const [x, y] = point(pos, r.corner, i);
      return [{ ...r, x, y, i, pos, eligible: r.seat === v.turn && moves.includes(i) }];
    }),
  );
  // Watching screens show one player's stack as a single counted piece, so it stays readable.
  const shown = choose
    ? tokens.map((t) => ({ ...t, count: 1 }))
    : tokens.flatMap((t) => {
        const own = tokens.filter((o) => o.seat === t.seat && o.x === t.x && o.y === t.y);
        const lead = own.find((o) => last?.seat === o.seat && last.piece === o.i) ?? own[0];
        return lead === t ? [{ ...t, count: own.length }] : [];
      });
  const shared = (x: number, y: number) => shown.filter((t) => t.x === x && t.y === y).length > 1;
  return (
    <>
      <svg
        viewBox="-4 -4 608 608"
        class="ludo-board"
        role="img"
        aria-label={fill(text.board, {
          pieces: v.rows
            .map((r) =>
              fill(text.pieces, {
                mark: mark(r.corner) ?? "",
                list: r.pieces
                  .map((p) =>
                    p < 0 ? text.yard : p === 57 ? text.home : fill(text.step, { n: p }),
                  )
                  .join(", "),
              }),
            )
            .join(". "),
        })}
        data-step={step}
        data-capture={last?.captured.length || 0}
      >
        <rect x="-4" y="-4" width="608" height="608" rx="21" fill={ink} />
        {[0, 1, 2, 3].map((n) => (
          <Track
            corner={n}
            shared={shared}
            used={v.rows.some((r) => r.corner === n)}
            active={v.rows.some((r) => r.corner === n && r.seat === v.turn)}
          />
        ))}
        {shown.map((t) => {
          const stack = shown.filter((o) => o.x === t.x && o.y === t.y);
          const index = stack.indexOf(t);
          const side = Math.ceil(Math.sqrt(stack.length));
          const k = t.pos < 0 ? 1.55 : (t.pos >= 51 ? 5 / 6 : 1) / side;
          const x = t.x + (((index % side) - (side - 1) / 2) * 38) / side;
          const y =
            t.y +
            ((Math.floor(index / side) - (Math.ceil(stack.length / side) - 1) / 2) * 38) / side;
          const recent = last?.seat === t.seat && last.piece === t.i;
          return (
            <g key={t.seat + "-" + t.i} transform={`translate(${x} ${y}) scale(${k})`}>
              {(t.eligible || (recent && last.captured.length > 0)) && (
                <circle r="23" stroke={ink} stroke-width="2" fill="white" />
              )}
              {recent && lastMarker}
              {t.count > 1 ? (
                <>
                  <rect
                    class="ludo-token"
                    x="-18"
                    y="-18"
                    width="36"
                    height="36"
                    rx="7"
                    stroke={ink}
                    stroke-width="2"
                    fill={colors[t.corner]}
                  />
                  <g class="ludo-stack">
                    <rect x="-17" y="-17" width="34" height="15" rx="5" fill={ink} />
                    <text y="-4" font-size="15" fill="white">
                      {mark(t.corner)}
                    </text>
                    <text y="14" font-size="19" fill={ink}>
                      {"×" + t.count}
                    </text>
                  </g>
                </>
              ) : (
                <>
                  <rect
                    class="ludo-token"
                    x="-17"
                    y="-17"
                    width="34"
                    height="34"
                    rx="17"
                    stroke={ink}
                    stroke-width="3"
                    fill={colors[t.corner]}
                  />
                  <text y="6" fill={ink} font-size="18">
                    {mark(t.corner)}
                    {t.i + 1}
                  </text>
                </>
              )}
              {choose && t.eligible && (
                <foreignObject x="-20" y="-20" width="40" height="40">
                  <button
                    type="button"
                    class="ludo-hit"
                    tabIndex={-1}
                    aria-label={fill(text.move, { piece: mark(t.corner)! + (t.i + 1) })}
                    onClick={() => choose(t.i)}
                  />
                </foreignObject>
              )}
            </g>
          );
        })}
      </svg>
      {send && (
        <div class="ludo-actions">
          {!v.pending ? (
            <button
              class="duo-button duo-button--primary"
              type="button"
              onClick={() => send({ type: "roll" })}
            >
              {text.rollDice}
            </button>
          ) : choose ? (
            moves.map((piece) => {
              const r = v.rows.find((r) => r.seat === v.turn)!;
              const p = r.pieces[piece]!;
              const label = mark(r.corner)! + (piece + 1);
              return (
                <button
                  type="button"
                  class="duo-button duo-button--primary"
                  aria-label={fill(text.moveFromTo, {
                    piece: label,
                    from: p < 0 ? text.yard : fill(text.step, { n: p }),
                    to: p < 0 ? text.start : p + last!.die,
                  })}
                  onClick={() => choose(piece)}
                >
                  {label}
                  <small>{p < 0 ? text.startLabel : p + " → " + (p + last!.die)}</small>
                </button>
              );
            })
          ) : (
            <span>{moves.length ? text.moving : text.passing}</span>
          )}
        </div>
      )}
    </>
  );
}
