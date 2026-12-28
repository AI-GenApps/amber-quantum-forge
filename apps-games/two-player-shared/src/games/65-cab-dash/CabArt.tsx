import {
  BOTTOM_SCALE,
  CAB_Y,
  type CarLook,
  CENTRE_X,
  dashDepths,
  HORIZON_Y,
  laneAt,
  roadY,
  STAGE,
  scaleAt,
} from "./road";

const SIDE_X = 215;

/** Sky, soft hills with snowcaps and a puffy cloud: the far scene that never moves. */
export function Backdrop() {
  return (
    <g class="cd-backdrop">
      <rect class="cd-sky" x="-60" y="-120" width={STAGE.width + 120} height={HORIZON_Y + 122} />
      <g class="cd-cloud" data-testid="cd-cloud">
        <circle cx="296" cy="46" r="14" />
        <circle cx="314" cy="40" r="17" />
        <circle cx="334" cy="48" r="13" />
        <rect x="288" y="46" width="54" height="14" rx="7" />
      </g>
      <path
        class="cd-hill cd-hill--far"
        d="M-10 112 L30 74 L74 104 L136 58 L196 100 L262 66 L330 104 L392 80 L400 112 Z"
      />
      <path class="cd-hill" d="M-10 112 L48 86 L104 108 L170 82 L240 110 L300 90 L360 112 Z" />
      <path class="cd-snow" d="M136 58 L124 70 L132 67 L138 72 L144 67 L150 70 Z" />
      <path class="cd-snow" d="M262 66 L252 77 L259 74 L264 79 L270 74 L275 77 Z" />
      <path class="cd-snow" d="M30 74 L22 82 L28 80 L32 84 L37 80 L40 82 Z" />
    </g>
  );
}

/** The ground and the road in perspective, with white verges and dashes that run toward the viewer. */
export function RoadBed({ distance, still }: { distance: number; still: boolean }) {
  const bottomHalf = 150 * BOTTOM_SCALE;
  const dash = (lane: number): string =>
    dashDepths(distance, still)
      .map((depth) => {
        const far = depth + 3;
        const [w1, w2] = [2.4 * scaleAt(depth), 2.4 * scaleAt(far)];
        const [x1, x2] = [laneAt(lane, depth), laneAt(lane, far)];
        const [y1, y2] = [roadY(depth), roadY(far)];
        return `M${x1 - w1} ${y1}L${x1 + w1} ${y1}L${x2 + w2} ${y2}L${x2 - w2} ${y2}Z`;
      })
      .join("");
  return (
    <g class="cd-roadbed">
      <rect
        class="cd-grass"
        x="-60"
        y={HORIZON_Y}
        width={STAGE.width + 120}
        height={STAGE.height - HORIZON_Y + 60}
      />
      <path
        class="cd-road"
        data-testid="cd-road"
        d={`M${CENTRE_X} ${HORIZON_Y}L${CENTRE_X - bottomHalf - 20} ${STAGE.height + 20}L${CENTRE_X + bottomHalf + 20} ${STAGE.height + 20}Z`}
      />
      <path
        class="cd-verge"
        d={`M${CENTRE_X} ${HORIZON_Y}L${CENTRE_X - bottomHalf - 20} ${STAGE.height + 20}L${CENTRE_X - bottomHalf - 6} ${STAGE.height + 20}ZM${CENTRE_X} ${HORIZON_Y}L${CENTRE_X + bottomHalf + 6} ${STAGE.height + 20}L${CENTRE_X + bottomHalf + 20} ${STAGE.height + 20}Z`}
      />
      <path class="cd-dash" data-testid="cd-dashes" d={dash(0.5) + dash(1.5)} />
    </g>
  );
}

/** A roadside tree: a trunk and a round teal canopy, grounded at its depth. */
export function Tree({ depth, side, n }: { depth: number; side: -1 | 1; n: number }) {
  const s = scaleAt(depth);
  const x = CENTRE_X + side * SIDE_X * s;
  const y = roadY(depth);
  const tall = 1 + (n % 3) * 0.18;
  return (
    <g class="cd-tree" transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse class="cd-tree__shadow" cx="3" cy="1" rx="16" ry="4" />
      <rect class="cd-tree__trunk" x="-4" y={-28 * tall} width="8" height={28 * tall} rx="2" />
      <circle class="cd-tree__leaf" cx="0" cy={-42 * tall} r="19" />
      <circle class="cd-tree__leaf cd-tree__leaf--light" cx="-6" cy={-48 * tall} r="9" />
    </g>
  );
}

/** A little flag beside the road marking a distance. */
export function Flag({ depth }: { depth: number }) {
  const s = scaleAt(depth);
  return (
    <g
      class="cd-flag"
      data-testid="cd-flag"
      transform={`translate(${CENTRE_X + 178 * s} ${roadY(depth)}) scale(${s})`}
    >
      <rect class="cd-flag__pole" x="-1.5" y="-56" width="3" height="56" />
      <path class="cd-flag__cloth" d="M1.5 -56 L26 -48 L1.5 -40 Z" />
    </g>
  );
}

/** The finish: a chequered band across the road and a gantry over it. */
export function Finish({ depth }: { depth: number }) {
  const s = scaleAt(depth);
  const far = depth + 2;
  const cells = 12;
  let band = "";
  for (let k = 0; k < cells; k += 2) {
    const [u0, u1] = [-1.5 + (k / cells) * 3, -1.5 + ((k + 1) / cells) * 3];
    band += `M${laneAt(1 + u0, depth)} ${roadY(depth)}L${laneAt(1 + u1, depth)} ${roadY(depth)}L${laneAt(1 + u1, far)} ${roadY(far)}L${laneAt(1 + u0, far)} ${roadY(far)}Z`;
  }
  const left = laneAt(-0.25, far);
  const right = laneAt(2.25, far);
  const top = roadY(far) - 92 * scaleAt(far);
  return (
    <g class="cd-finish" data-testid="cd-finish">
      <path class="cd-finish__band" d={band} />
      <path
        class="cd-finish__line"
        d={`M${laneAt(-0.5, depth)} ${roadY(depth)}L${laneAt(2.5, depth)} ${roadY(depth)}L${laneAt(2.5, far)} ${roadY(far)}L${laneAt(-0.5, far)} ${roadY(far)}Z`}
        opacity="0.35"
      />
      <rect
        class="cd-finish__post"
        x={left - 3 * s}
        y={top}
        width={6 * s}
        height={roadY(far) - top}
      />
      <rect
        class="cd-finish__post"
        x={right - 3 * s}
        y={top}
        width={6 * s}
        height={roadY(far) - top}
      />
      <rect
        class="cd-finish__banner"
        x={left - 3 * s}
        y={top - 4 * s}
        width={right - left + 6 * s}
        height={22 * s}
        rx={4 * s}
      />
    </g>
  );
}

/** A parked car or van seen from behind, in a teal, plum or amber coat. */
export function Car({
  x,
  y,
  scale,
  look,
  opacity,
}: {
  x: number;
  y: number;
  scale: number;
  look: CarLook;
  opacity: number;
}) {
  const van = look.kind === "van";
  return (
    <g
      class={`cd-car cd-car--${look.kind}`}
      data-testid="cd-car"
      transform={`translate(${x} ${y}) scale(${scale})`}
      opacity={opacity}
    >
      <ellipse class="cd-car__shadow" cx="2" cy="1" rx="34" ry="5" />
      <rect class="cd-car__wheel" x="-27" y="-11" width="14" height="11" rx="3" />
      <rect class="cd-car__wheel" x="13" y="-11" width="14" height="11" rx="3" />
      {van ? (
        <>
          <rect
            class="cd-car__body"
            x="-29"
            y="-66"
            width="58"
            height="56"
            rx="8"
            style={{ fill: look.colour }}
          />
          <rect class="cd-car__glass" x="-22" y="-58" width="44" height="16" rx="4" />
          <path class="cd-car__rib" d="M-29 -34 H29" />
        </>
      ) : (
        <>
          <path class="cd-car__glass cd-car__cabin" d="M-22 -36 L-16 -58 H16 L22 -36 Z" />
          <rect
            class="cd-car__body"
            x="-30"
            y="-40"
            width="60"
            height="31"
            rx="8"
            style={{ fill: look.colour }}
          />
          <rect class="cd-car__glass" x="-17" y="-54" width="34" height="14" rx="3" />
        </>
      )}
      <rect class="cd-car__light" x="-27" y={van ? -26 : -30} width="9" height="7" rx="2" />
      <rect class="cd-car__light" x="18" y={van ? -26 : -30} width="9" height="7" rx="2" />
      <rect class="cd-car__bumper" x="-28" y="-16" width="56" height="6" rx="3" />
      <rect class="cd-car__plate" x="-8" y="-24" width="16" height="7" rx="1.5" />
    </g>
  );
}

/** The cab from behind: seat-coloured body, a chequered band, a roof lamp and its shadow on the road. */
export function Cab({
  x,
  lift,
  tilt,
  colour,
  crashed,
  testId,
}: {
  x: number;
  lift: number;
  tilt: number;
  colour: string;
  crashed: boolean;
  testId: string;
}) {
  return (
    <g class="cd-cabwrap" data-testid={testId}>
      <ellipse class="cd-car__shadow" cx={x + 2} cy={CAB_Y + 1} rx={34 - lift * 0.12} ry="5" />
      <g
        transform={`translate(${x} ${CAB_Y - lift}) rotate(${tilt} 0 -6)`}
        class={crashed ? "cd-cab cd-cab--crashed" : "cd-cab"}
      >
        <rect class="cd-car__wheel" x="-27" y="-11" width="14" height="11" rx="3" />
        <rect class="cd-car__wheel" x="13" y="-11" width="14" height="11" rx="3" />
        <path class="cd-car__glass cd-car__cabin" d="M-22 -36 L-16 -58 H16 L22 -36 Z" />
        <rect class="cd-cab__lamp" x="-8" y="-65" width="16" height="8" rx="3" />
        <rect
          class="cd-car__body"
          x="-30"
          y="-40"
          width="60"
          height="31"
          rx="8"
          style={{ fill: colour }}
        />
        <rect class="cd-car__glass" x="-17" y="-54" width="34" height="14" rx="3" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
          <rect
            key={n}
            class={n % 2 === 0 ? "cd-cab__check" : "cd-cab__check cd-cab__check--light"}
            x={-28 + n * 7}
            y="-27"
            width="7"
            height="6"
          />
        ))}
        <rect class="cd-car__light" x="-27" y="-35" width="9" height="6" rx="2" />
        <rect class="cd-car__light" x="18" y="-35" width="9" height="6" rx="2" />
        <rect class="cd-car__bumper" x="-28" y="-16" width="56" height="6" rx="3" />
        <rect class="cd-car__plate" x="-8" y="-20" width="16" height="6" rx="1.5" />
      </g>
    </g>
  );
}

/** Dust thrown up when the cab hits a car. */
export function CrashPuff({ x, stumble }: { x: number; stumble: number }) {
  const t = Math.max(0, 24 - stumble);
  return (
    <g
      class="cd-puff"
      data-testid="cd-puff"
      transform={`translate(${x} ${CAB_Y - 24})`}
      opacity={Math.min(1, stumble / 12)}
    >
      {[-26, -10, 8, 26].map((dx, n) => (
        <circle
          key={dx}
          class="cd-puff__cloud"
          cx={dx}
          cy={-t * (0.6 + n * 0.15)}
          r={8 + t * 0.5 + n}
        />
      ))}
    </g>
  );
}

/** Two skid marks from the wheels toward the viewer. */
export function Skid({ x }: { x: number }) {
  return (
    <g class="cd-skid" data-testid="cd-skid">
      <path d={`M${x - 20} ${CAB_Y} L${x - 24} ${STAGE.height + 10}`} />
      <path d={`M${x + 20} ${CAB_Y} L${x + 24} ${STAGE.height + 10}`} />
    </g>
  );
}
