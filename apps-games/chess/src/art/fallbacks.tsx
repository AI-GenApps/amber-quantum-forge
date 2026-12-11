import { KING, KNIGHT, PAWN } from "@web-games/chess-core";
import type { ComponentType } from "preact";
import { useId } from "preact/hooks";
import { PALETTE } from "../theme/palette";
import { ART, backdropVar } from "./artColors";
import { Beads, Piece } from "./ornaments";

export interface SceneProps {
  readonly class?: string;
}

interface Tone {
  readonly top: string;
  readonly bottom: string;
  readonly accent: string;
  readonly glowY: number;
}

const TONES = {
  studio: { top: "#2B2866", bottom: PALETTE.indigo, accent: PALETTE.saffron, glowY: 0.22 },
  parlor: { top: "#221F52", bottom: "#101A33", accent: PALETTE.jade, glowY: 0.85 },
  library: { top: "#2A2560", bottom: PALETTE.indigo, accent: PALETTE.selection, glowY: 0.3 },
  tournament: { top: "#2B2866", bottom: "#140F2E", accent: PALETTE.goldLight, glowY: 0.2 },
} as const satisfies Record<string, Tone>;

export type BackdropTone = keyof typeof TONES;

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
            <stop offset="0" stop-color={backdropVar("top", palette.top)} />
            <stop offset="1" stop-color={backdropVar("bottom", palette.bottom)} />
          </linearGradient>
          <radialGradient id={`${id}-glow`} cx="0.5" cy={palette.glowY} r="0.62">
            <stop
              offset="0"
              stop-color={backdropVar("accent", palette.accent)}
              stop-opacity="0.2"
            />
            <stop offset="1" stop-color={backdropVar("accent", palette.accent)} stop-opacity="0" />
          </radialGradient>
          <pattern id={`${id}-jali`} width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M20 2L38 20L20 38L2 20Z M20 12L28 20L20 28L12 20Z"
              fill="none"
              stroke={backdropVar("accent", palette.accent)}
              stroke-opacity="0.07"
              stroke-width="1"
            />
          </pattern>
        </defs>
        <rect width="400" height="700" fill={`url(#${id}-sky)`} />
        <rect width="400" height="700" fill={`url(#${id}-jali)`} />
        <rect width="400" height="700" fill={`url(#${id}-glow)`} />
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

export function AppIcon({ class: className }: SceneProps) {
  return (
    <svg class={className} viewBox="0 0 100 100" aria-hidden="true" data-art-shape="icon">
      <rect width="100" height="100" rx="22" fill={PALETTE.indigo} />
      <circle
        cx="50"
        cy="50"
        r="42"
        fill={PALETTE.panel}
        stroke={PALETTE.saffron}
        stroke-width="4"
      />
      <Beads cx={50} cy={50} r={36} count={16} size={1.6} fill={PALETTE.goldLight} />
      <Piece
        type={KNIGHT}
        fill={PALETTE.ivory}
        stroke={PALETTE.indigo}
        accent={PALETTE.gold}
        scale={0.62}
        x={19}
        y={14}
      />
    </svg>
  );
}

/** Hero emblem of the home screen: a gold-ringed medallion holding the royale king. */
export function Emblem({ class: className }: SceneProps) {
  const id = useId();
  return (
    <svg class={className} viewBox="0 0 200 200" aria-hidden="true" data-art-shape="emblem">
      <defs>
        <radialGradient id={`${id}-field`} cx="0.5" cy="0.4" r="0.7">
          <stop offset="0" stop-color={ART.emblemField} />
          <stop offset="1" stop-color={ART.ground} />
        </radialGradient>
      </defs>
      <circle
        cx="100"
        cy="100"
        r="94"
        fill={`url(#${id}-field)`}
        stroke={ART.accent}
        stroke-width="4"
      />
      <circle
        cx="100"
        cy="100"
        r="84"
        fill="none"
        stroke={ART.goldLight}
        stroke-width="1.5"
        stroke-dasharray="2 5"
        stroke-linecap="round"
      />
      <circle cx="100" cy="100" r="76" fill="none" stroke={ART.gold} stroke-width="1.5" />
      <Beads cx={100} cy={100} r={89} count={24} size={2} fill={ART.accent} />
      <path d="M100 18L106 26L100 34L94 26Z" fill={ART.accent} />
      <path d="M100 166L106 174L100 182L94 174Z" fill={ART.accent} />
      <Piece
        type={KING}
        fill={ART.ivory}
        stroke={ART.ground}
        accent={ART.gold}
        scale={1.4}
        x={30}
        y={24}
      />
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
  return (
    <svg class={className} viewBox="0 0 120 120" aria-hidden="true" data-art-shape="medallion">
      <circle cx="60" cy="60" r="54" fill={ART.gold} stroke={ART.ground} stroke-width="4" />
      <circle cx="60" cy="60" r="42" fill={ART.goldLight} stroke={ART.ground} stroke-width="2" />
      <Beads cx={60} cy={60} r={48} count={12} size={2.2} fill={ART.ground} />
      <Piece
        type={PAWN}
        fill={ART.ivory}
        stroke={ART.ground}
        accent={ART.gold}
        scale={0.62}
        x={29}
        y={20}
      />
    </svg>
  );
}
