import { BISHOP, KNIGHT, PAWN, QUEEN, ROOK } from "@web-games/chess-core";
import type { ComponentType } from "preact";
import { useId } from "preact/hooks";
import { ART } from "./artColors";
import type { SceneProps } from "./fallbacks";
import { Beads, Piece } from "./ornaments";

interface PortraitSpec {
  readonly monogram: string;
  readonly tint: string;
  readonly piece: number;
}

const PORTRAIT_SPECS: readonly PortraitSpec[] = [
  { monogram: "P", tint: "#4E5FB0", piece: PAWN },
  { monogram: "O", tint: "#3F7A68", piece: KNIGHT },
  { monogram: "R", tint: "#8A5AA8", piece: BISHOP },
  { monogram: "I", tint: "#B4572F", piece: ROOK },
  { monogram: "C", tint: "#B9942F", piece: QUEEN },
];

/**
 * Code-drawn persona portrait: a pointed-arch niche holding a gold-ringed monogram medallion.
 * The medallion sits in the middle of the 96 by 128 box so a round crop keeps it whole. Real
 * portraits replace this when art files exist (milestone M6).
 */
export const makePortrait = (initial: string, index: number): ComponentType<SceneProps> =>
  function Portrait({ class: className }: SceneProps) {
    const id = useId();
    const spec =
      PORTRAIT_SPECS[index % PORTRAIT_SPECS.length] ?? (PORTRAIT_SPECS[0] as PortraitSpec);
    return (
      <svg
        class={className}
        viewBox="0 0 96 128"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        data-art-shape="portrait"
        data-monogram={initial}
      >
        <defs>
          <linearGradient id={`${id}-niche`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color={spec.tint} />
            <stop offset="1" stop-color={ART.ground} />
          </linearGradient>
          <radialGradient id={`${id}-disc`} cx="0.5" cy="0.35" r="0.8">
            <stop offset="0" stop-color={ART.discLight} />
            <stop offset="1" stop-color={ART.ground} />
          </radialGradient>
        </defs>
        <path
          d="M6 126V54C6 30 28 12 48 3C68 12 90 30 90 54V126Z"
          fill={`url(#${id}-niche)`}
          stroke={ART.gold}
          stroke-width="2"
        />
        <path
          d="M12 120V55C12 34 30 18 48 10C66 18 84 34 84 55V120Z"
          fill="none"
          stroke={ART.goldLight}
          stroke-opacity="0.6"
          stroke-width="0.8"
        />
        <circle
          cx="48"
          cy="64"
          r="31"
          fill={`url(#${id}-disc)`}
          stroke={ART.accent}
          stroke-width="3"
        />
        <circle
          cx="48"
          cy="64"
          r="25"
          fill="none"
          stroke={ART.goldLight}
          stroke-width="1"
          stroke-opacity="0.8"
        />
        <Beads cx={48} cy={64} r={28} count={16} size={1} fill={ART.goldLight} />
        <text
          x="48"
          y="76"
          text-anchor="middle"
          font-size="34"
          font-weight="700"
          fill={ART.accent}
          style={{ fontFamily: "var(--wg-font-display)" }}
        >
          {initial}
        </text>
        <Piece
          type={spec.piece}
          fill={ART.ivory}
          stroke={ART.ground}
          accent={ART.gold}
          scale={0.26}
          x={35}
          y={97}
        />
      </svg>
    );
  };
