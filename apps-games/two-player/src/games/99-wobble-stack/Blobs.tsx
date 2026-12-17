import { HULL_IDS, HULLS, type HullId } from "@web-games/two-player-core/games/19-critter-stack";
import type { ArtProps } from "../19-critter-stack/look";
import { insetPath } from "../19-critter-stack/shapes";

interface Blob {
  /** Light, base and deep tone of the jelly. */
  readonly tones: readonly [string, string, string];
  /** Eye spread, eye height, mouth height. */
  readonly face: readonly [number, number, number];
  /** Gloss highlight: centre x, centre y, half width, turn in degrees. */
  readonly gloss: readonly [number, number, number, number];
}

const BLOBS: Readonly<Record<HullId, Blob>> = {
  puff: {
    tones: ["#FFD3E0", "#FF9FB8", "#E0688C"],
    face: [1.7, -0.4, 1.4],
    gloss: [-1.9, -2.5, 1.6, -35],
  },
  bun: {
    tones: ["#FFEAB8", "#FFC66B", "#E89A2E"],
    face: [2.6, -0.4, 1.3],
    gloss: [-4, -2, 2.6, -8],
  },
  snail: {
    tones: ["#C9F7EC", "#7FE0C8", "#35B596"],
    face: [1.5, -2.5, -0.6],
    gloss: [-1.8, -5.2, 1.2, -75],
  },
  cub: {
    tones: ["#E9FBBB", "#C7F27E", "#8DC43A"],
    face: [2, -0.8, 1.6],
    gloss: [-2.6, -3.4, 1.9, -25],
  },
  wedge: {
    tones: ["#D5F1FF", "#8FD8FF", "#3FA7E0"],
    face: [1.9, 0.7, 2.2],
    gloss: [-1.7, -1.6, 1.5, -55],
  },
  shell: {
    tones: ["#FCD6FC", "#F2A0F2", "#C760C7"],
    face: [2.2, -0.4, 1.6],
    gloss: [-2.7, -3.5, 2, -30],
  },
};

const INK = "#2A2150";

/** The jelly gradients, one per hull, with ids unique to the seat that draws them. */
export function BlobDefs({ scope }: { scope: string }) {
  return (
    <>
      {HULL_IDS.map((hull) => {
        const [light, base, deep] = BLOBS[hull].tones;
        return (
          <radialGradient key={hull} id={`blob-${hull}-${scope}`} cx="0.35" cy="0.3" r="0.9">
            <stop offset="0" stop-color={light} />
            <stop offset="0.55" stop-color={base} />
            <stop offset="1" stop-color={deep} />
          </radialGradient>
        );
      })}
    </>
  );
}

/** One soft glossy blob at the origin, upright: the art for a hull in Wobble Stack. */
export function Blob({ hull, scope }: ArtProps) {
  const blob = BLOBS[hull];
  const fill = `url(#blob-${hull}-${scope})`;
  const [spread, eyeY, mouthY] = blob.face;
  const [gx, gy, gw, turn] = blob.gloss;
  return (
    <g data-art="blob">
      {hull === "puff" ? (
        <circle r={HULLS.puff.radius} fill={fill} />
      ) : (
        <path
          d={insetPath(hull, 1.2)}
          fill={fill}
          stroke={fill}
          stroke-width={2.4}
          stroke-linejoin="round"
        />
      )}
      <ellipse
        cx={gx}
        cy={gy}
        rx={gw}
        ry={gw * 0.42}
        fill="#fff"
        opacity={0.55}
        transform={`rotate(${turn} ${gx} ${gy})`}
      />
      <circle cx={-spread} cy={eyeY} r={0.65} fill={INK} />
      <circle cx={spread} cy={eyeY} r={0.65} fill={INK} />
      <path
        d={`M-0.9 ${mouthY}q0.9 0.8 1.8 0`}
        fill="none"
        stroke={INK}
        stroke-width={0.45}
        stroke-linecap="round"
      />
    </g>
  );
}
