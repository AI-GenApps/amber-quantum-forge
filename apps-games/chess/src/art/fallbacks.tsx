import { KNIGHT, PAWN } from "@web-games/chess-core";
import type { ComponentType } from "preact";
import { useId } from "preact/hooks";
import { PIECE_SHAPES } from "../board/pieces/shapes";
import { PALETTE } from "../theme/palette";

export interface SceneProps {
  readonly class?: string;
}

interface Tone {
  readonly top: string;
  readonly bottom: string;
  readonly accent: string;
}

const TONES = {
  studio: { top: PALETTE.walnutLight, bottom: PALETTE.walnut, accent: PALETTE.brass },
  parlor: { top: PALETTE.felt, bottom: "#1C3A2E", accent: PALETTE.parchment },
  library: { top: "#4A3220", bottom: PALETTE.ink, accent: PALETTE.brass },
  tournament: { top: "#33241A", bottom: PALETTE.ink, accent: PALETTE.parchment },
} as const satisfies Record<string, Tone>;

export type BackdropTone = keyof typeof TONES;

const GRAIN = Array.from({ length: 14 }, (_, index) => 30 + index * 48);

const makeBackdrop = (tone: BackdropTone): ComponentType<SceneProps> => {
  const palette: Tone = TONES[tone];
  return function Backdrop({ class: className }: SceneProps) {
    const id = useId();
    return (
      <svg
        class={className}
        viewBox="0 0 400 700"
        preserveAspectRatio="xMidYMid slice"
        data-backdrop={tone}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color={palette.top} />
            <stop offset="1" stop-color={palette.bottom} />
          </linearGradient>
          <radialGradient id={`${id}-glow`} cx="0.5" cy="0.32" r="0.6">
            <stop offset="0" stop-color={palette.accent} stop-opacity="0.22" />
            <stop offset="1" stop-color={palette.accent} stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="700" fill={`url(#${id}-sky)`} />
        {GRAIN.map((y) => (
          <path
            key={y}
            d={`M0 ${y}C120 ${y - 10} 260 ${y + 12} 400 ${y - 4}`}
            fill="none"
            stroke={palette.accent}
            stroke-opacity="0.07"
            stroke-width="2"
          />
        ))}
        <rect width="400" height="700" fill={`url(#${id}-glow)`} />
        <rect
          x="14"
          y="14"
          width="372"
          height="672"
          fill="none"
          stroke={palette.accent}
          stroke-opacity="0.25"
        />
      </svg>
    );
  };
};

export const BACKDROP_SCENES: Readonly<Record<BackdropTone, ComponentType<SceneProps>>> = {
  studio: makeBackdrop("studio"),
  parlor: makeBackdrop("parlor"),
  library: makeBackdrop("library"),
  tournament: makeBackdrop("tournament"),
};

const Piece = ({
  type,
  fill,
  stroke,
  scale,
  x,
  y,
}: {
  readonly type: number;
  readonly fill: string;
  readonly stroke: string;
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}) => {
  const shape = PIECE_SHAPES[type];
  if (shape === undefined) return null;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {shape.body.map((d) => (
        <path key={d} d={d} fill={fill} stroke={stroke} stroke-width={3} stroke-linejoin="round" />
      ))}
    </g>
  );
};

export function AppIcon({ class: className }: SceneProps) {
  return (
    <svg class={className} viewBox="0 0 100 100" aria-hidden="true" data-art-shape="icon">
      <rect width="100" height="100" rx="22" fill={PALETTE.walnut} />
      <circle cx="50" cy="50" r="42" fill={PALETTE.felt} stroke={PALETTE.brass} stroke-width="4" />
      <Piece type={KNIGHT} fill={PALETTE.ivory} stroke={PALETTE.ink} scale={0.78} x={11} y={8} />
    </svg>
  );
}

export function KeyArt({ class: className }: SceneProps) {
  const Studio = BACKDROP_SCENES.studio;
  return (
    <span
      class={className}
      data-art-shape="key-art"
      style={{ display: "block", width: "100%", height: "100%" }}
    >
      <Studio class="ch-art-svg" />
    </span>
  );
}

export function DailyMedallion({ class: className }: SceneProps) {
  const ticks = Array.from({ length: 6 }, (_, index) => (index / 6) * Math.PI * 2 - Math.PI / 2);
  return (
    <svg class={className} viewBox="0 0 120 120" aria-hidden="true" data-art-shape="medallion">
      <circle
        cx="60"
        cy="60"
        r="54"
        fill={PALETTE.brass}
        stroke={PALETTE.walnut}
        stroke-width="4"
      />
      <circle cx="60" cy="60" r="42" fill="#C79A4A" stroke={PALETTE.walnut} stroke-width="2" />
      {ticks.map((angle) => (
        <circle
          key={angle}
          cx={60 + Math.cos(angle) * 48}
          cy={60 + Math.sin(angle) * 48}
          r="3"
          fill={PALETTE.walnut}
        />
      ))}
      <Piece type={PAWN} fill="#E3C27B" stroke={PALETTE.walnut} scale={0.62} x={29} y={20} />
    </svg>
  );
}

const PORTRAIT_TINTS = ["#6B4A2E", "#3E5F52", "#4A4F6B", "#6A3F48", "#7A5A2C"] as const;

export const makePortrait = (initial: string, index: number): ComponentType<SceneProps> =>
  function Portrait({ class: className }: SceneProps) {
    const tint = PORTRAIT_TINTS[index % PORTRAIT_TINTS.length] ?? PALETTE.walnutLight;
    return (
      <span
        class={`ch-portrait-fallback ${className ?? ""}`.trim()}
        data-art-shape="portrait"
        style={{ background: `radial-gradient(circle at 50% 35%, ${tint}, ${PALETTE.walnut})` }}
      >
        <span class="ch-portrait-initial">{initial}</span>
      </span>
    );
  };
