const STONE = "#8a6246";
const STONE_DARK = "#5e4331";
const BUTTER = "#f2c879";
const CREAM = "#f4e3cf";
const OUTLINE = "#14162b";

/** A faceted blue and teal gem, 60 by 50, centred on its own origin. */
export function GemShape({ glint = 0 }: { glint?: number }) {
  return (
    <g transform="translate(-30 -25)">
      <path
        d="M15 0 H45 L60 16 L30 50 L0 16 Z"
        fill="#2ec4b6"
        stroke={OUTLINE}
        stroke-width="2.5"
        stroke-linejoin="round"
      />
      <path d="M15 0 L22 16 L38 16 L45 0 Z" fill="#bff3ee" />
      <path d="M0 16 H22 L30 50 Z" fill="#4f9dff" />
      <path d="M60 16 H38 L30 50 Z" fill="#1d8f9a" />
      <path
        d="M15 0 L22 16 M45 0 L38 16 M22 16 H38 M0 16 H60"
        stroke={OUTLINE}
        stroke-width="1.5"
        fill="none"
        opacity="0.55"
      />
      {glint > 0 ? (
        <g transform={`translate(44 6) scale(${glint})`}>
          <path d="M0 -12 L3 -3 L12 0 L3 3 L0 12 L-3 3 L-12 0 L-3 -3 Z" fill="#fff" />
        </g>
      ) : null}
    </g>
  );
}

export interface VaultProps {
  open: boolean;
  /** A decoy flicker: the lid jumps and a flash runs round it. */
  flicker: boolean;
  /** The gem is still in its cradle. */
  gem: boolean;
  glint: number;
}

/** A small stone vault with a butter lid that slides off to the right when it opens, 160 by 130. */
export function Vault({ open, flicker, gem, glint }: VaultProps) {
  const lid = open
    ? "translate(104 -6) rotate(8 80 30)"
    : flicker
      ? "translate(0 -7) rotate(-4 80 30)"
      : "translate(0 0)";
  return (
    <g>
      <rect
        x="6"
        y="52"
        width="148"
        height="76"
        rx="14"
        fill={STONE}
        stroke={OUTLINE}
        stroke-width="3"
      />
      <rect x="6" y="104" width="148" height="24" rx="12" fill={STONE_DARK} opacity="0.6" />
      <circle cx="80" cy="92" r="9" fill={STONE_DARK} stroke={OUTLINE} stroke-width="2" />
      <rect
        x="30"
        y="48"
        width="100"
        height="14"
        rx="7"
        fill={STONE_DARK}
        stroke={OUTLINE}
        stroke-width="2"
      />
      {gem ? (
        <g transform="translate(80 40) scale(0.8)">
          <GemShape glint={glint} />
        </g>
      ) : null}
      <g class="gem-lid" data-open={open} data-flicker={flicker} transform={lid}>
        <rect
          x="14"
          y="8"
          width="132"
          height="54"
          rx="16"
          fill={BUTTER}
          stroke={OUTLINE}
          stroke-width="3"
        />
        <rect x="26" y="15" width="108" height="8" rx="4" fill="#fff" opacity="0.4" />
        <circle cx="80" cy="38" r="5" fill={STONE_DARK} />
      </g>
      {flicker ? (
        <rect
          x="4"
          y="4"
          width="152"
          height="62"
          rx="18"
          fill="none"
          stroke="#fff"
          stroke-width="5"
          opacity="0.75"
        />
      ) : null}
    </g>
  );
}

/** A soft light cone from a lamp in the top corner of the seat onto the vault. */
export function LightCone({ x, y, strong }: { x: number; y: number; strong: boolean }) {
  return (
    <g opacity={strong ? 0.55 : 0.25}>
      <defs>
        <linearGradient id="gem-cone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffd166" stop-opacity="0.95" />
          <stop offset="1" stop-color="#ffd166" stop-opacity="0.05" />
        </linearGradient>
      </defs>
      <path d={`M14 8 L${x - 100} ${y + 80} L${x + 40} ${y + 90} Z`} fill="url(#gem-cone)" />
      <circle cx="14" cy="8" r="9" fill="#ffd166" stroke="#14162b" stroke-width="2" />
    </g>
  );
}

export interface HandProps {
  colour: string;
  holding: boolean;
  dropped: boolean;
}

/** A cuffed hand reaching up, fingertip at the origin, about 150 units tall. */
export function Hand({ colour, holding, dropped }: HandProps) {
  return (
    <g>
      <rect
        x="-30"
        y="26"
        width="60"
        height="22"
        rx="8"
        fill={CREAM}
        stroke={OUTLINE}
        stroke-width="3"
      />
      {[-21, -7, 7, 21].map((x, i) => (
        <rect
          key={x}
          x={x - 7}
          y={i === 1 || i === 2 ? -4 : 2}
          width="14"
          height="40"
          rx="7"
          fill={CREAM}
          stroke={OUTLINE}
          stroke-width="3"
        />
      ))}
      <rect
        x="-31"
        y="28"
        width="62"
        height="58"
        rx="18"
        fill={CREAM}
        stroke={OUTLINE}
        stroke-width="3"
      />
      <rect
        x="-38"
        y="70"
        width="76"
        height="40"
        rx="10"
        fill={colour}
        stroke={OUTLINE}
        stroke-width="3"
      />
      <rect x="-38" y="110" width="76" height="40" fill={colour} />
      {holding ? (
        <g transform="translate(0 10) scale(0.7)">
          <GemShape glint={1} />
        </g>
      ) : null}
      {dropped ? (
        <path
          d="M-22 40 L22 84 M22 40 L-22 84"
          stroke="#ff4d4d"
          stroke-width="9"
          stroke-linecap="round"
        />
      ) : null}
    </g>
  );
}
