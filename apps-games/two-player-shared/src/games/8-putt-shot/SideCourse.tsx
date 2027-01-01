import { groundAt, type SideCourse } from "@web-games/two-player-core/games/8-putt-shot";
import { fill } from "../../i18n";
import { BAR_Y, type Pt } from "./frame";
import { text } from "./messages";
import type { LayerProps } from "./skin";

/** How deep the grass band is, in course units. */
const GRASS = 4.5;
/** How far below the ground line each soil layer starts, in course units. */
const LAYERS = [14, 30] as const;
/** Pebbles in the soil: x share of the width, units below the ground line, radius. */
const PEBBLES: readonly (readonly [number, number, number])[] = [
  [0.08, 20, 2.6],
  [0.19, 36, 3.2],
  [0.31, 24, 2.2],
  [0.42, 40, 2.8],
  [0.55, 22, 3],
  [0.66, 34, 2.4],
  [0.78, 26, 3.2],
  [0.9, 38, 2.6],
];
/** Distance marks along the soil, every this many units from the tee. */
const RULER = 20;
/** How deep the cup is, in course units. */
const CUP_DEPTH = 7;

const line = (points: readonly Pt[]): string =>
  points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

export interface SideLayerProps extends LayerProps {
  /** Distance from the cup centre that still drops, in course units; sets the mouth width. */
  readonly reach: number;
  /** A rounded mound around the cup (game 100). */
  readonly mound?: boolean;
}

/**
 * The side-on course: a soil band, a grass skin with a lighter top edge, the tee plank, the cup
 * and its flag. Drawn from the core's own height-field, so the picture and the physics agree.
 */
export function SideLayer({ view, place, reduced, reach, mound = false }: SideLayerProps) {
  const course = view.course as SideCourse;
  const step = course.width / (course.heights.length - 1);
  const top = course.heights.map((h, i) => place.at(i * step, h));
  const left = place.at(0, 0).x;
  const right = place.at(course.width, 0).x;
  const grassLow = [...top].reverse().map((p) => ({ x: p.x, y: p.y + GRASS * place.scale }));
  const floor = BAR_Y;
  const layer = (depth: number): string =>
    `${line(top.map((p) => ({ x: p.x, y: p.y + depth * place.scale })))} L ${right} ${floor} L ${left} ${floor} Z`;
  const cupX = course.cup;
  const gy = groundAt(course, cupX);
  const cup = place.at(cupX, gy);
  const deepest = Math.max(...course.heights);
  const rulerY = place.at(0, deepest + 8).y;
  const marks: number[] = [];
  for (let d = RULER; course.tee + d < course.width - 4; d += RULER) marks.push(d);

  const mouth = reach * 2 + 0.8;
  const w = mouth * place.scale;
  const pole = 17 * place.scale * 0.8;
  const tee = place.at(course.tee, groundAt(course, course.tee));
  return (
    <g data-testid="course" data-name={course.name} data-hole={view.holeNo}>
      <path
        d={`${line(top)} L ${right} ${floor} L ${left} ${floor} Z`}
        class="pt-soil"
        data-testid="soil"
      />
      {LAYERS.map((depth, i) => (
        <path key={depth} d={layer(depth)} class={`pt-soil pt-soil--${i === 0 ? "mid" : "deep"}`} />
      ))}
      {PEBBLES.map(([share, depth, r], i) => {
        const x = left + share * (right - left);
        const ground = groundAt(course, (x - left) / place.scale);
        const y = place.at(0, ground + depth).y;
        return <ellipse key={i} cx={x} cy={y} rx={r * 1.3} ry={r} class="pt-pebble" />;
      })}
      <g class="pt-ruler" data-testid="ruler">
        {marks.map((d) => {
          const x = place.at(course.tee + d, 0).x;
          return (
            <g key={d}>
              <line x1={x} y1={rulerY - 7} x2={x} y2={rulerY - 1} class="pt-ruler__tick" />
              <text x={x} y={rulerY + 14} text-anchor="middle" class="pt-ruler__text">
                {d}
              </text>
            </g>
          );
        })}
        <text
          x={cup.x}
          y={rulerY + 34}
          text-anchor="middle"
          class="pt-ruler__cup"
          data-testid="cup-distance"
        >
          {fill(text.cup, { metres: Math.round(cupX - course.tee) })}
        </text>
      </g>
      <path d={`${line(top)} ${line(grassLow).replace("M", "L")} Z`} class="pt-grass" />
      <path d={line(top)} class="pt-edge" fill="none" />
      <rect
        x={tee.x - 5 * place.scale}
        y={tee.y - 1}
        width={10 * place.scale}
        height="3.4"
        rx="1.7"
        class="pt-tee"
      />
      {mound ? (
        <ellipse
          cx={cup.x}
          cy={cup.y + 1}
          rx={w * 1.1 + 5}
          ry="6"
          class="pt-mound"
          data-testid="mound"
        />
      ) : null}
      <rect
        x={cup.x - w / 2}
        y={cup.y - 1}
        width={w}
        height={CUP_DEPTH * place.scale}
        rx="3"
        class="pt-cup"
        data-testid="cup"
      />
      <rect x={cup.x - w / 2 - 1} y={cup.y - 2} width="3" height="3" rx="1.5" class="pt-lip" />
      <rect x={cup.x + w / 2 - 2} y={cup.y - 2} width="3" height="3" rx="1.5" class="pt-lip" />
      <g class={reduced ? "pt-flag" : "pt-flag pt-flag--wave"} data-testid="flag">
        <line x1={cup.x} y1={cup.y} x2={cup.x} y2={cup.y - pole} class="pt-pole" />
        <path d={`M ${cup.x} ${cup.y - pole} h 18 l -5 5.5 l 5 5.5 h -18 z`} class="pt-pennant" />
      </g>
    </g>
  );
}
