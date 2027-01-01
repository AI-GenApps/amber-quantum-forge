import type { TvFrame } from "@repo/duo-protocol/tv";
import { rich } from "../../two-player-shared/src/i18n/rich";
import { tvText } from "../../two-player-shared/src/messages/tv";
import { seatText } from "../../two-player-shared/src/shell/messages/seats";
import "./atmosphere.css";

const symbols = {
  star: "M50 4 64 34 97 38 73 61 79 94 50 78 21 94 27 61 3 38 36 34Z",
  pawn: "M34 40a21 21 0 1 1 32 0h4a6 6 0 0 1 0 12h-5q0 15 13 23H22q13-8 13-23h-5a6 6 0 0 1 0-12ZM21 80h58q8 0 8 13H13q0-13 8-13",
  die: "M23 7h54q16 0 16 16v54q0 16-16 16H23Q7 93 7 77V23Q7 7 23 7M21 29a8 8 0 1 0 16 0 8 8 0 1 0-16 0M42 50a8 8 0 1 0 16 0 8 8 0 1 0-16 0M63 71a8 8 0 1 0 16 0 8 8 0 1 0-16 0",
  heart: "M50 91 12 53C-17 18 28-9 50 25 72-9 117 18 88 53Z",
};
const palette = ["#e94935", "#4058da", "#ed9900", "#137a49", "#c23585"];
const scatter = [
  ["die", 3, 5, 15, 0],
  ["star", 26, 4, 8, 2],
  ["pawn", 53, 6, 18, 1],
  ["heart", 79, 4, 9, 4],
  ["star", 97, 20, 16, 2],
  ["die", 96, 62, 12, 1],
  ["pawn", 94, 97, 17, 3],
  ["star", 68, 91, 13, 0],
  ["die", 42, 94, 16, 2],
  ["heart", 16, 96, 11, 1],
  ["pawn", 2, 72, 15, 4],
  ["star", 2, 37, 10, 3],
] as const;

export function Backdrop({ calm }: { calm: boolean }) {
  return (
    <div class="tv-sky" aria-hidden="true" data-calm={calm}>
      {scatter.map(([shape, x, y, size, color], i) => (
        <svg
          aria-hidden="true"
          key={i}
          viewBox="0 0 100 100"
          style={{
            left: x + "%",
            top: y + "%",
            width: size + "vh",
            fill: palette[color],
            animationDuration: 8 + (i % 5) * 1.5 + "s",
            animationDelay: -i * 3.7 + "s",
          }}
        >
          <path fill-rule="evenodd" d={symbols[shape]} />
        </svg>
      ))}
    </div>
  );
}

export function Confetti({ draw }: { draw: boolean }) {
  return (
    <div class="tv-confetti" aria-hidden="true" data-draw={draw}>
      {Array.from({ length: draw ? 12 : 36 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 100) + "%",
            background: palette[i % palette.length],
            animationDuration: (draw ? 12 : 5) + (i % 4) + "s",
            animationDelay: -i * 1.73 + "s",
          }}
        />
      ))}
    </div>
  );
}

export function Avatar({ name, seat }: { name: string; seat: number }) {
  return (
    <span class="tv-avatar" data-seat={seat}>
      {Array.from(name)[0]}
    </span>
  );
}

export function Winner({
  frame: f,
  badge,
}: {
  frame: TvFrame;
  badge?: { label: string; color: string | undefined };
}) {
  const { members, last } = f;
  const winner = members.find((m) => m.name === last?.winner);
  const name = last?.formerWinner ? tvText.formerPlayer : last?.winner;
  if (!last || !name) return seatText.draw;
  const side =
    winner && (last.board || last.phone || f.stream)
      ? last.players.indexOf(winner.seat) + 1
      : winner?.seat;
  return (
    <span class="tv-winner">
      <span
        class="tv-avatar"
        aria-hidden="true"
        data-initial={
          badge?.label ?? (f.stream && side ? (side === 1 ? "●" : "○") : Array.from(name)[0])
        }
        data-seat={side}
        style={badge ? { background: badge.color, color: "var(--ink)" } : undefined}
      />
      {rich(seatText.wins, { name: <span class="tv-cut">{name}</span> })}
    </span>
  );
}
