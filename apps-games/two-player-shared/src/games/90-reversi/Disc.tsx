import type { Seat } from "@web-games/two-player-core";
import { sprite } from "../../themes/sprites";

/** Face colours of the two seats; the rim is the same hue, darker. */
const DISC_FACE: Readonly<Record<Seat, { face: string; rim: string; mark: string }>> = {
  p1: { face: "#ff6b57", rim: "#b83a28", mark: "#fff1e8" },
  p2: { face: "#4f9dff", rim: "#2766b8", mark: "#e9f3ff" },
};

export interface DiscProps {
  seat: Seat;
  /** Draws the pop-in of the disc just placed. */
  placed?: boolean;
}

/** One face of a disc in a 100 by 100 cell box: a rimmed coin, with a dot (Red) or a ring (Blue). */
export function DiscFace({ seat, placed = false }: DiscProps) {
  const href = sprite("90-reversi", seat);
  if (href)
    return (
      <g class={`rev-face rev-face--${seat}${placed ? " rev-placed" : ""}`} data-owner={seat}>
        <image href={href} width={100} height={100} />
      </g>
    );
  const paint = DISC_FACE[seat];
  return (
    <g class={`rev-face rev-face--${seat}${placed ? " rev-placed" : ""}`} data-owner={seat}>
      <circle cx={50} cy={53} r={38} fill="#000000" fill-opacity={0.28} />
      <circle cx={50} cy={50} r={38} fill={paint.rim} />
      <circle cx={50} cy={48} r={32} fill={paint.face} />
      <path
        d="M30 38A24 24 0 0 1 52 24"
        fill="none"
        stroke="#ffffff"
        stroke-opacity={0.38}
        stroke-width={5}
        stroke-linecap="round"
      />
      {seat === "p1" ? (
        <circle cx={50} cy={50} r={8} fill={paint.mark} fill-opacity={0.9} />
      ) : (
        <circle
          cx={50}
          cy={50}
          r={10}
          fill="none"
          stroke={paint.mark}
          stroke-opacity={0.9}
          stroke-width={5}
        />
      )}
    </g>
  );
}

export interface FlipDiscProps {
  seat: Seat;
  /** The colour the disc had before this move, when it was just flipped; null for a settled disc. */
  from: Seat | null;
  /** Wave delay in ms, growing with the distance from the placed disc. */
  delay: number;
}

/**
 * A disc that may be mid-flip. The flip is two layers: the old face turns edge-on, then the new
 * face turns out of the edge, like a coin turned about its horizontal axis.
 */
export function FlipDisc({ seat, from, delay }: FlipDiscProps) {
  if (from === null) return <DiscFace seat={seat} />;
  const style = { "animation-delay": `${delay}ms` };
  return (
    <g data-flipped="true" data-from={from}>
      <g class="rev-flip rev-flip--out" style={style}>
        <DiscFace seat={from} />
      </g>
      <g class="rev-flip rev-flip--in" style={style}>
        <DiscFace seat={seat} />
      </g>
    </g>
  );
}
