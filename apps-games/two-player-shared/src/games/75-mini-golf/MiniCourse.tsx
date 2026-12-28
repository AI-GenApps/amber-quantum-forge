import type { TopCourse } from "@web-games/two-player-core/games/8-putt-shot";
import type { LayerProps } from "../8-putt-shot/skin";

/** Picture points the rails are thick. */
const RAIL = 6;
const STRIPES = 10;

/**
 * The top-down hole: bright felt with mown stripes, timber rails with a cream top face, round
 * bumpers in coral and blue, a pale sand patch with a dotted texture, the sliding gate, the tee pad
 * and the flagged hole. Drawn from the core's own pieces, so what you see is what the ball hits.
 */
export function MiniCourse({ view, place, reduced }: LayerProps) {
  const course = view.course as TopCourse;
  const s = place.scale;
  const origin = place.at(0, 0);
  const width = course.width * s;
  const height = course.height * s;
  const tee = place.at(course.tee.x, course.tee.y);
  const hole = place.at(course.hole.x, course.hole.y);
  const pole = 22;
  return (
    <g data-testid="course" data-name={course.name} data-hole={view.holeNo}>
      <defs>
        <pattern id="mini-sand-dots" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="1.8" cy="2" r="0.9" class="mg-sand__dot" />
          <circle cx="5.2" cy="5.4" r="0.8" class="mg-sand__dot" />
        </pattern>
      </defs>
      <rect x={origin.x} y={origin.y} width={width} height={height} class="mg-felt" />
      {Array.from({ length: STRIPES }, (_, i) =>
        i % 2 === 0 ? (
          <rect
            key={i}
            x={origin.x + (i * width) / STRIPES}
            y={origin.y}
            width={width / STRIPES}
            height={height}
            class="mg-stripe"
          />
        ) : null,
      )}
      <rect
        x={origin.x + 3}
        y={origin.y + 3}
        width={width - 6}
        height={height - 6}
        rx="3"
        class="mg-felt__edge"
      />
      {course.sand.map((patch, i) => {
        const at = place.at(patch.x, patch.y);
        return (
          <g key={i} data-testid={`sand-${i}`}>
            <rect
              x={at.x}
              y={at.y}
              width={patch.w * s}
              height={patch.h * s}
              rx="7"
              class="mg-sand"
            />
            <rect
              x={at.x}
              y={at.y}
              width={patch.w * s}
              height={patch.h * s}
              rx="7"
              fill="url(#mini-sand-dots)"
            />
          </g>
        );
      })}
      <ellipse cx={tee.x} cy={tee.y + 2} rx="16" ry="9" class="mg-pad" data-testid="tee" />
      {course.gate ? (
        <g data-testid="gate" data-x={(view.gateX ?? 0).toFixed(1)}>
          <line
            x1={place.at(course.gate.minX - course.gate.halfWidth, course.gate.y).x}
            y1={place.at(0, course.gate.y).y}
            x2={place.at(course.gate.maxX + course.gate.halfWidth, course.gate.y).x}
            y2={place.at(0, course.gate.y).y}
            class="mg-track"
          />
          <rect
            x={place.at((view.gateX ?? course.gate.minX) - course.gate.halfWidth, 0).x}
            y={place.at(0, course.gate.y).y - 4.5}
            width={course.gate.halfWidth * 2 * s}
            height="9"
            rx="4.5"
            class="mg-gate"
          />
          <line
            x1={place.at((view.gateX ?? course.gate.minX) - course.gate.halfWidth + 3, 0).x}
            y1={place.at(0, course.gate.y).y}
            x2={place.at((view.gateX ?? course.gate.minX) + course.gate.halfWidth - 3, 0).x}
            y2={place.at(0, course.gate.y).y}
            class="mg-gate__stripe"
          />
        </g>
      ) : null}
      {course.bumpers.map((bumper, i) => {
        const at = place.at(bumper.x, bumper.y);
        return (
          <g key={i} data-testid={`bumper-${i}`}>
            <circle cx={at.x + 1.5} cy={at.y + 2.5} r={bumper.r * s} class="mg-bumper__shadow" />
            <circle cx={at.x} cy={at.y} r={bumper.r * s} class="mg-bumper__rim" />
            <circle
              cx={at.x}
              cy={at.y}
              r={bumper.r * s * 0.74}
              class={i % 2 === 0 ? "mg-bumper mg-bumper--coral" : "mg-bumper mg-bumper--blue"}
            />
            <circle
              cx={at.x - bumper.r * s * 0.25}
              cy={at.y - bumper.r * s * 0.25}
              r={bumper.r * s * 0.2}
              class="mg-bumper__gloss"
            />
          </g>
        );
      })}
      {course.walls.map((wall, i) => {
        const a = place.at(wall.a.x, wall.a.y);
        const b = place.at(wall.b.x, wall.b.y);
        return (
          <g key={i} data-testid={`wall-${i}`}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke-width={RAIL} class="mg-rail" />
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke-width={RAIL - 3}
              class="mg-rail__top"
            />
          </g>
        );
      })}
      <g data-testid="hole" data-x={course.hole.x} data-y={course.hole.y}>
        <circle cx={hole.x} cy={hole.y} r={3.6 * s + 2.5} class="mg-hole__rim" />
        <circle cx={hole.x} cy={hole.y} r={3.6 * s} class="mg-hole" />
        <g class={reduced ? "pt-flag" : "pt-flag pt-flag--wave"} data-testid="flag">
          <line x1={hole.x} y1={hole.y} x2={hole.x} y2={hole.y - pole} class="pt-pole" />
          <path
            d={`M ${hole.x} ${hole.y - pole} h 16 l -4.5 5 l 4.5 5 h -16 z`}
            class="pt-pennant"
          />
        </g>
      </g>
    </g>
  );
}
