import { isBell, MAX_ANGLE } from "@web-games/two-player-core/games/59-hammer-strike";
import {
  angleForScore,
  band,
  LABEL_RADIUS,
  MALLET_PIVOT,
  NEEDLE,
  PIVOT,
  polar,
  RADIUS,
  slicePath,
  sliceScore,
  TICK_SCORES,
} from "./dial";
import { text } from "./messages";

const SLICE_INDEXES = Array.from({ length: 20 }, (_, i) => i);

/** The strength tower seen as a fan: butter wedges that warm toward the centre line, a tick every 10 and a number every 20. */
export function Scale() {
  return (
    <g class="ham-scale">
      {SLICE_INDEXES.map((slice) => (
        <path
          key={slice}
          class={`ham-slice ham-slice--${band(sliceScore(slice))}`}
          d={slicePath(slice)}
        />
      ))}
      <path
        class="ham-rim"
        d={`M${PIVOT.x},${PIVOT.y} L${polar(-MAX_ANGLE, RADIUS).x},${polar(-MAX_ANGLE, RADIUS).y} A${RADIUS},${RADIUS} 0 0 1 ${polar(MAX_ANGLE, RADIUS).x},${polar(MAX_ANGLE, RADIUS).y} Z`}
      />
      {TICK_SCORES.flatMap((score) =>
        [-1, 1].map((side) => {
          const angle = side * angleForScore(score);
          const inner = polar(angle, RADIUS - 9);
          const outer = polar(angle, RADIUS);
          const label = polar(angle, LABEL_RADIUS);
          return (
            <g key={`${score}${side}`}>
              <line class="ham-tick" x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />
              {score % 20 === 0 ? (
                <text class="ham-num" x={label.x} y={label.y + 4} text-anchor="middle">
                  {score}
                </text>
              ) : null}
            </g>
          );
        }),
      )}
      <line class="ham-centre" x1={PIVOT.x} y1={PIVOT.y} x2={PIVOT.x} y2={PIVOT.y - RADIUS - 12} />
    </g>
  );
}

/** The teal bell above the 100 mark; it swings when a strike rings it. */
export function Bell({ ringing, still }: { ringing: boolean; still: boolean }) {
  const y = PIVOT.y - RADIUS - 24;
  return (
    <g
      transform={`translate(${PIVOT.x} ${y})`}
      data-testid="hammer-bell"
      data-ringing={ringing ? "true" : "false"}
    >
      <g class={ringing && !still ? "ham-bell ham-bell--ring" : "ham-bell"}>
        <path class="ham-bell__body" d="M-13,9 C-13,-5 -8,-14 0,-14 C8,-14 13,-5 13,9 Z" />
        <rect class="ham-bell__lip" x="-15" y="8" width="30" height="5" rx="2.5" />
        <circle class="ham-bell__clapper" cx="0" cy="16" r="3.4" />
        <circle class="ham-bell__top" cx="0" cy="-16" r="2.6" />
      </g>
    </g>
  );
}

/** The thin needle on its pivot box, turned `angle` degrees from straight up. */
export function Needle({
  angle,
  struck,
  hit,
}: {
  angle: number;
  struck: boolean;
  hit: number | null;
}) {
  const tip = polar(angle, NEEDLE);
  return (
    <g
      data-testid="hammer-needle"
      data-angle={angle.toFixed(1)}
      data-struck={struck ? "true" : "false"}
    >
      <line class="ham-needle" x1={PIVOT.x} y1={PIVOT.y} x2={tip.x} y2={tip.y} />
      <circle
        class={struck ? "ham-tip ham-tip--struck" : "ham-tip"}
        cx={tip.x}
        cy={tip.y}
        r={struck ? 7 : 4.5}
      />
      {struck && isBell(hit) ? <circle class="ham-star" cx={tip.x} cy={tip.y} r="13" /> : null}
    </g>
  );
}

/** The dark box at the foot with the word STRIKE and the needle's cap. */
export function PivotBox({ dim }: { dim: boolean }) {
  return (
    <g class={dim ? "ham-box ham-box--dim" : "ham-box"}>
      <rect class="ham-box__body" x={PIVOT.x - 38} y={PIVOT.y - 6} width="76" height="38" rx="9" />
      <text class="ham-box__word" x={PIVOT.x} y={PIVOT.y + 21} text-anchor="middle">
        {text.strike}
      </text>
      <circle class="ham-cap" cx={PIVOT.x} cy={PIVOT.y} r="7" />
    </g>
  );
}

/** A round-headed wooden mallet in the seat colour, turned `angle` degrees about its grip. */
export function Mallet({ angle, seat }: { angle: number; seat: "p1" | "p2" }) {
  return (
    <g
      transform={`translate(${MALLET_PIVOT.x} ${MALLET_PIVOT.y}) rotate(${angle.toFixed(1)})`}
      data-testid={`hammer-mallet-${seat}`}
      data-angle={angle.toFixed(1)}
    >
      <rect class="ham-handle" x="-4.5" y="-62" width="9" height="70" rx="4.5" />
      <g transform="translate(0 -68)">
        <rect class="ham-head" x="-25" y="-17" width="50" height="34" rx="15" />
        <rect class="ham-band" x="-25" y="-5" width="50" height="10" />
        <ellipse class="ham-shine" cx="-11" cy="-9" rx="7" ry="3" />
      </g>
    </g>
  );
}
