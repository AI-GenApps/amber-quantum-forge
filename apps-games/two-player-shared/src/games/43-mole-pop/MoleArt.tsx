import type { Seat } from "@web-games/two-player-core";
import { HIT_DROP_TICKS, type Mole } from "@web-games/two-player-core/games/43-mole-pop";
import { bandColour, type MolePose, PUFF_TICKS } from "./field";

const FUR = "#d79a63";
const FUR_DARK = "#a86d3f";
const NOSE = "#ff9fb0";
const EARTH_DARK = "#1d130f";

/** Two soft clumps and a dark rim: the earth the holes are dug into. */
export function EarthField({ width, height }: { width: number; height: number }) {
  return (
    <g class="mole-earth">
      <rect width={width} height={height} rx="18" fill="#3a271d" />
      <ellipse
        cx={width * 0.2}
        cy={height * 0.3}
        rx={width * 0.18}
        ry={height * 0.12}
        fill="#4a3226"
      />
      <ellipse
        cx={width * 0.8}
        cy={height * 0.78}
        rx={width * 0.2}
        ry={height * 0.1}
        fill="#4a3226"
      />
      <rect width={width} height={height} rx="18" fill="none" stroke="#14162b" stroke-width="3" />
    </g>
  );
}

/** A hole in a 120 unit box: a dark mouth with an inner shadow, and a front lip drawn later. */
export function HoleBack() {
  return (
    <g>
      <ellipse cx="0" cy="8" rx="46" ry="21" fill="#5a3f2e" />
      <ellipse cx="0" cy="8" rx="40" ry="16" fill={EARTH_DARK} />
      <ellipse cx="0" cy="3" rx="32" ry="9" fill="#0d0907" opacity="0.7" />
    </g>
  );
}

export function HoleLip() {
  return <path d="M -46 8 A 46 21 0 0 0 46 8 L 46 14 A 46 21 0 0 1 -46 14 Z" fill="#5a3f2e" />;
}

/** The dust that puffs out as a mole starts to rise; its size follows the step count, so it is the same on every device. */
export function Puff({ age }: { age: number }) {
  if (age >= PUFF_TICKS) return null;
  const t = age / PUFF_TICKS;
  return (
    <g opacity={1 - t} class="mole-puff">
      <circle cx={-34 - t * 12} cy={10 - t * 10} r={4 + t * 7} fill="#8a6a55" />
      <circle cx={34 + t * 12} cy={10 - t * 10} r={4 + t * 7} fill="#8a6a55" />
      <circle cx="0" cy={14 - t * 6} r={3 + t * 5} fill="#8a6a55" />
    </g>
  );
}

/** A ring of stars around a mole that was just hit. */
export function StarRing({ since }: { since: number }) {
  const t = Math.min(1, since / HIT_DROP_TICKS);
  const spin = t * 140;
  return (
    <g transform={`translate(0 ${-34 - t * 10}) rotate(${spin})`} opacity={1 - t * 0.6}>
      {[0, 1, 2, 3].map((i) => {
        const angle = (i / 4) * Math.PI * 2;
        return (
          <path
            key={i}
            d="M 0 -7 L 2 -2 L 7 -2 L 3 1 L 5 6 L 0 3 L -5 6 L -3 1 L -7 -2 L -2 -2 Z"
            transform={`translate(${Math.cos(angle) * 30} ${Math.sin(angle) * 16})`}
            fill="var(--duo-butter, #ffd166)"
            stroke="#14162b"
            stroke-width="1.5"
          />
        );
      })}
    </g>
  );
}

export interface MoleBodyProps {
  seat: Seat;
  mole: Mole;
  pose: MolePose;
}

/** A round-eared mole with a headband in the colour of the seat it belongs to, in a 120 unit box. */
export function MoleBody({ seat, mole, pose }: MoleBodyProps) {
  const band = bandColour(seat, mole.kind);
  return (
    <g data-kind={mole.kind}>
      <circle cx="-25" cy="-52" r="10" fill={FUR_DARK} />
      <circle cx="25" cy="-52" r="10" fill={FUR_DARK} />
      <circle cx="-25" cy="-52" r="5" fill={NOSE} />
      <circle cx="25" cy="-52" r="5" fill={NOSE} />
      <ellipse cx="0" cy="-22" rx="34" ry="38" fill={FUR} />
      <path
        d="M -33 -42 Q 0 -54 33 -42 L 33 -33 Q 0 -45 -33 -33 Z"
        fill={band}
        stroke="#14162b"
        stroke-width="1.5"
      />
      {mole.kind === "mine" ? (
        <circle cx="0" cy="-42" r="3.5" fill="#14162b" opacity="0.55" />
      ) : (
        <path
          d="M -5 -45 L 5 -39 M 5 -45 L -5 -39"
          stroke="#14162b"
          stroke-width="2"
          opacity="0.55"
        />
      )}
      {pose.hit ? (
        <g stroke="#14162b" stroke-width="2.5" stroke-linecap="round">
          <path d="M -17 -30 L -9 -22 M -9 -30 L -17 -22" />
          <path d="M 9 -30 L 17 -22 M 17 -30 L 9 -22" />
        </g>
      ) : (
        <g fill="#14162b">
          <circle cx="-13" cy="-26" r="4" />
          <circle cx="13" cy="-26" r="4" />
          <circle cx="-11.5" cy="-27.5" r="1.4" fill="#fff" />
          <circle cx="14.5" cy="-27.5" r="1.4" fill="#fff" />
        </g>
      )}
      <ellipse cx="0" cy="-14" rx="8" ry="6" fill={NOSE} />
      <path
        d="M -6 -6 Q 0 -1 6 -6"
        stroke="#14162b"
        stroke-width="2"
        fill="none"
        stroke-linecap="round"
      />
    </g>
  );
}
