import type { Branch } from "@web-games/two-player-core/games/57-timber-tap";
import { BASE_Y, CUTTER_X, GROUND_Y, SEGMENT_H, segmentTop, TRUNK } from "./scene";

const TRUNK_MID = TRUNK.x + TRUNK.width / 2;

/** A short rounded arm that ends in a bunch of teal leaves. */
export function BranchArt({
  y,
  side,
  ghost,
}: {
  y: number;
  side: "left" | "right";
  ghost?: boolean;
}) {
  const dir = side === "left" ? -1 : 1;
  const edge = side === "left" ? TRUNK.x : TRUNK.x + TRUNK.width;
  const mid = y + SEGMENT_H / 2;
  const tip = edge + dir * 84;
  return (
    <g
      class={ghost ? "tt-branch tt-branch--ghost" : "tt-branch"}
      data-side={side}
      style={ghost ? { "--tt-fx": `${dir * 70}px` } : undefined}
    >
      <path
        class="tt-branch__arm"
        d={`M ${edge} ${mid + 8} Q ${edge + dir * 40} ${mid + 6} ${tip} ${mid - 6}`}
      />
      <circle class="tt-leaf tt-leaf--a" cx={tip} cy={mid - 8} r="18" />
      <circle class="tt-leaf tt-leaf--b" cx={tip - dir * 16} cy={mid - 20} r="13" />
      <circle class="tt-leaf tt-leaf--c" cx={tip + dir * 6} cy={mid - 26} r="12" />
    </g>
  );
}

/** The trunk segments, bottom one first, with a lighter stripe and a ring line between logs. */
export function Trunk({ segments, crown }: { segments: readonly Branch[]; crown: boolean }) {
  const count = segments.length;
  const top = segmentTop(count - 1);
  return (
    <g class="tt-trunk">
      <rect class="tt-trunk__wood" x={TRUNK.x} y={top} width={TRUNK.width} height={BASE_Y - top} />
      <rect class="tt-trunk__stripe" x={TRUNK.x + 12} y={top} width="8" height={BASE_Y - top} />
      {segments.map((branch, i) => (
        <g key={i}>
          <line
            class="tt-trunk__ring"
            x1={TRUNK.x}
            x2={TRUNK.x + TRUNK.width}
            y1={segmentTop(i)}
            y2={segmentTop(i)}
          />
          {branch === "none" ? null : <BranchArt y={segmentTop(i)} side={branch} />}
        </g>
      ))}
      {crown ? (
        <g class="tt-crown">
          <circle class="tt-leaf tt-leaf--a" cx={TRUNK_MID} cy={top - 6} r="26" />
          <circle class="tt-leaf tt-leaf--b" cx={TRUNK_MID - 22} cy={top + 6} r="18" />
          <circle class="tt-leaf tt-leaf--c" cx={TRUNK_MID + 22} cy={top + 4} r="18" />
        </g>
      ) : null}
    </g>
  );
}

/** The cut stump at the foot of the trunk. */
export function Stump() {
  return (
    <g class="tt-stump">
      <rect
        class="tt-trunk__wood"
        x={TRUNK.x - 6}
        y={BASE_Y}
        width={TRUNK.width + 12}
        height={GROUND_Y - BASE_Y}
        rx="6"
      />
      <ellipse class="tt-stump__top" cx={TRUNK_MID} cy={BASE_Y} rx={TRUNK.width / 2 + 6} ry="6" />
    </g>
  );
}

/** A felled trunk lying across the ground. */
export function FelledLog() {
  return (
    <g class="tt-log" data-testid="timber-felled">
      <rect class="tt-trunk__wood" x="60" y={GROUND_Y - 34} width="240" height="34" rx="14" />
      <ellipse class="tt-stump__top" cx="300" cy={GROUND_Y - 17} rx="8" ry="17" />
      <circle class="tt-leaf tt-leaf--a" cx="64" cy={GROUND_Y - 22} r="22" />
      <circle class="tt-leaf tt-leaf--b" cx="46" cy={GROUND_Y - 10} r="14" />
    </g>
  );
}

/** The woodcutter: round head, butter beanie, a small axe in the seat colour. Faces the trunk. */
export function Cutter({
  side,
  colour,
  swing,
  dizzy,
  out,
  testId,
}: {
  side: "left" | "right";
  colour: string;
  swing: number;
  dizzy: boolean;
  out: boolean;
  testId: string;
}) {
  const dir = side === "left" ? 1 : -1;
  return (
    <g
      class="tt-cutter"
      data-testid={testId}
      data-side={side}
      style={{ transform: `translate(${CUTTER_X[side]}px, ${GROUND_Y}px)` }}
      opacity={out ? 0.6 : 1}
    >
      <g transform={`scale(${dir} 1)`}>
        <ellipse class="tt-cutter__shadow" cx="0" cy="0" rx="26" ry="5" />
        <rect class="tt-cutter__legs" x="-14" y="-24" width="28" height="24" rx="8" />
        <rect class="tt-cutter__body" x="-18" y="-62" width="36" height="42" rx="14" />
        <circle class="tt-cutter__head" cx="0" cy="-76" r="17" />
        <path class="tt-cutter__beanie" d="M -17 -80 A 17 15 0 0 1 17 -80 Z" />
        <circle class="tt-cutter__bobble" cx="0" cy="-96" r="5" />
        <circle class="tt-cutter__eye" cx="7" cy="-75" r="2.4" />
        <g key={swing} class="tt-axe">
          <line class="tt-axe__haft" x1="12" y1="-44" x2="34" y2="-72" />
          <path class="tt-axe__head" d="M 30 -80 L 46 -74 L 38 -62 Z" style={{ fill: colour }} />
        </g>
      </g>
      {dizzy ? (
        <g class="tt-dizzy" data-testid={`${testId}-dizzy`}>
          <path
            class="tt-dizzy__star"
            d="M -14 -112 l 3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1 z"
          />
          <path
            class="tt-dizzy__star"
            d="M 6 -118 l 3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1 z"
          />
        </g>
      ) : null}
    </g>
  );
}

/** Four butter chips that fly off the trunk on a chop. */
export function Chips({ side, count }: { side: "left" | "right"; count: number }) {
  const dir = side === "left" ? -1 : 1;
  return (
    <g
      key={count}
      class="tt-chips"
      data-testid="timber-chips"
      transform={`translate(${TRUNK_MID} ${BASE_Y - 20})`}
    >
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          class={`tt-chip tt-chip--${i}`}
          style={{ "--tt-dx": `${dir * (20 + i * 12)}px` }}
          x="-3"
          y="-3"
          width="6"
          height="6"
        />
      ))}
    </g>
  );
}
