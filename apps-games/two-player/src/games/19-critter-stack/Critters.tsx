import { HULLS, type HullId } from "@web-games/two-player-core/games/19-critter-stack";
import type { ComponentChildren } from "preact";
import type { ArtProps } from "./look";
import { insetPath } from "./shapes";

/** Flat colours of each critter: body, a darker rim and ears, and a light accent. */
const TONES: Readonly<Record<HullId, { body: string; rim: string; accent: string }>> = {
  puff: { body: "#FFE3B3", rim: "#E9B96F", accent: "#FF9E8A" },
  bun: { body: "#EFBF7A", rim: "#BE8545", accent: "#FFF1D6" },
  snail: { body: "#9AD9C6", rim: "#4C9C86", accent: "#2F7A68" },
  cub: { body: "#CDA1E6", rim: "#9A66BC", accent: "#F4DFFA" },
  wedge: { body: "#FF9C5E", rim: "#D26A2C", accent: "#FFE1C4" },
  shell: { body: "#93C8FF", rim: "#5A97D9", accent: "#D6EBFF" },
};
const FACE = "#3B2A36";

/** Two dot eyes at the given spots and a small smile. */
function Face({
  eyes,
  mouth,
}: {
  eyes: readonly [number, number, number];
  mouth: [number, number];
}) {
  const [x, y, r] = eyes;
  return (
    <g>
      <circle cx={-x} cy={y} r={r} fill={FACE} />
      <circle cx={x} cy={y} r={r} fill={FACE} />
      <path
        d={`M${mouth[0] - 0.9} ${mouth[1]}q0.9 0.9 1.8 0`}
        fill="none"
        stroke={FACE}
        stroke-width={0.45}
        stroke-linecap="round"
      />
    </g>
  );
}

/** The body of a polygon hull: a flat fill with a darker rim, exactly the hull's outline. */
function Body({ hull }: { hull: Exclude<HullId, "puff"> }) {
  const tone = TONES[hull];
  return (
    <path
      d={insetPath(hull, 0.4)}
      fill={tone.body}
      stroke={tone.rim}
      stroke-width={0.8}
      stroke-linejoin="round"
    />
  );
}

const PARTS: Readonly<Record<HullId, () => ComponentChildren>> = {
  puff: () => (
    <g>
      <circle cx={-3.6} cy={-3.7} r={1.9} fill={TONES.puff.rim} />
      <circle cx={3.6} cy={-3.7} r={1.9} fill={TONES.puff.rim} />
      <circle
        r={HULLS.puff.radius}
        fill={TONES.puff.body}
        stroke={TONES.puff.rim}
        stroke-width={0.6}
      />
      <circle cx={-2.6} cy={1.3} r={0.95} fill={TONES.puff.accent} opacity={0.8} />
      <circle cx={2.6} cy={1.3} r={0.95} fill={TONES.puff.accent} opacity={0.8} />
      <Face eyes={[1.6, -0.5, 0.6]} mouth={[0, 1.5]} />
    </g>
  ),
  bun: () => (
    <g>
      <circle
        cx={8.7}
        cy={1}
        r={1.5}
        fill={TONES.bun.accent}
        stroke={TONES.bun.rim}
        stroke-width={0.4}
      />
      <circle cx={-5.4} cy={-4.3} r={1.5} fill={TONES.bun.rim} />
      <circle cx={5.4} cy={-4.3} r={1.5} fill={TONES.bun.rim} />
      <Body hull="bun" />
      <ellipse cx={0} cy={1.4} rx={3.4} ry={1.5} fill={TONES.bun.accent} opacity={0.85} />
      <Face eyes={[2.7, -0.8, 0.7]} mouth={[0, 1.2]} />
    </g>
  ),
  snail: () => (
    <g>
      <path
        d="M-2 -8l-0.7 -2.4M2 -8l0.7 -2.4"
        stroke={TONES.snail.rim}
        stroke-width={0.6}
        stroke-linecap="round"
      />
      <circle cx={-2.7} cy={-10.5} r={0.9} fill={FACE} />
      <circle cx={2.7} cy={-10.5} r={0.9} fill={FACE} />
      <Body hull="snail" />
      <path
        d="M-0.5 -4.4q0.5 0.7 1 0"
        fill="none"
        stroke={FACE}
        stroke-width={0.45}
        stroke-linecap="round"
      />
      <circle cx={0} cy={3.4} r={3} fill={TONES.snail.accent} />
      <path
        d="M0 3.4m-0.7 0a0.7 0.7 0 1 1 1.4 0a1.5 1.5 0 1 1 -3 0a2.3 2.3 0 1 1 4.6 0"
        fill="none"
        stroke={TONES.snail.body}
        stroke-width={0.55}
        stroke-linecap="round"
      />
    </g>
  ),
  cub: () => (
    <g>
      <circle cx={-3.8} cy={-5.4} r={2} fill={TONES.cub.rim} />
      <circle cx={3.8} cy={-5.4} r={2} fill={TONES.cub.rim} />
      <Body hull="cub" />
      <ellipse cx={0} cy={2.2} rx={2.7} ry={1.9} fill={TONES.cub.accent} />
      <circle cx={0} cy={1.5} r={0.65} fill={FACE} />
      <Face eyes={[2.3, -1.4, 0.7]} mouth={[0, 2.3]} />
    </g>
  ),
  wedge: () => (
    <g>
      <Body hull="wedge" />
      <path d="M0 -4.9L-2.6 -0.7H2.6Z" fill={TONES.wedge.accent} />
      <Face eyes={[2.2, 0.9, 0.65]} mouth={[0, 2.5]} />
    </g>
  ),
  shell: () => (
    <g>
      <Body hull="shell" />
      <path
        d="M-4.2 -2.6q4.2 -3.2 8.4 0M-3.2 -4.9q3.2 -2 6.4 0"
        fill="none"
        stroke={TONES.shell.accent}
        stroke-width={0.6}
        stroke-linecap="round"
      />
      <Face eyes={[2, 1, 0.65]} mouth={[0, 2.6]} />
    </g>
  ),
};

/** One critter at the origin, upright: the art for a hull in Critter Stack. */
export function Critter({ hull }: ArtProps) {
  return <g data-art="critter">{PARTS[hull]()}</g>;
}
