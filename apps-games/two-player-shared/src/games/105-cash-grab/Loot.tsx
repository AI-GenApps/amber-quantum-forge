import {
  COIN_RADIUS,
  NOTE_HEIGHT,
  NOTE_WIDTH,
} from "@web-games/two-player-core/games/105-cash-grab";
import { PALETTE } from "../../theme";
import { CASH } from "./colours";

/** A five-point star, the coin's emblem. */
const STAR = (() => {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 8 : 3.4;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(
      `${(radius * Math.cos(angle)).toFixed(2)},${(radius * Math.sin(angle)).toFixed(2)}`,
    );
  }
  return points.join(" ");
})();

/** A gold coin: a ring, a milled edge and a star. */
export function Coin() {
  return (
    <g data-kind="coin">
      <circle r={COIN_RADIUS} fill={CASH.gold} stroke={CASH.goldDark} stroke-width={2} />
      <circle
        r={COIN_RADIUS - 4}
        fill="none"
        stroke={CASH.goldDark}
        stroke-width={1}
        stroke-dasharray="2 2"
      />
      <polygon points={STAR} fill={CASH.goldLight} stroke={CASH.goldDark} stroke-width={0.8} />
    </g>
  );
}

/** A green banknote with a border, two corner pips and a butter seal. */
export function Note() {
  const w = NOTE_WIDTH;
  const h = NOTE_HEIGHT;
  return (
    <g data-kind="note">
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={6}
        fill={CASH.note}
        stroke={CASH.noteDark}
        stroke-width={2}
      />
      <rect
        x={-w / 2 + 5}
        y={-h / 2 + 5}
        width={w - 10}
        height={h - 10}
        rx={3}
        fill="none"
        stroke={CASH.noteLight}
        stroke-width={1.2}
      />
      <circle r={11} fill={PALETTE.butter} stroke={CASH.noteDark} stroke-width={1.4} />
      <path d="M-5 0L0 -6L5 0L0 6Z" fill={CASH.noteDark} />
      <circle cx={-w / 2 + 11} cy={-h / 2 + 11} r={2.6} fill={CASH.noteLight} />
      <circle cx={w / 2 - 11} cy={h / 2 - 11} r={2.6} fill={CASH.noteLight} />
    </g>
  );
}
