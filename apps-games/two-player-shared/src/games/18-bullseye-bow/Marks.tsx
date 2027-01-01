import type { StuckArrow } from "@web-games/two-player-core/games/18-bullseye-bow";
import { toPicture } from "./geometry";
import { text } from "./messages";

/** An arrow seen end-on, stuck in the face: a coloured nock, teal fletching and a short shadow. */
export function StuckMark({
  arrow,
  fresh,
  still,
}: {
  arrow: StuckArrow;
  fresh: boolean;
  still: boolean;
}) {
  const at = toPicture(arrow);
  return (
    <g
      transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`}
      data-testid={`stuck-${arrow.shot}`}
      data-seat={arrow.seat}
      data-points={arrow.points}
    >
      <g class={fresh && !still ? "bb-stuck bb-stuck--land" : "bb-stuck"}>
        <line x1="0" y1="0" x2="6" y2="6" class="bb-shadow" />
        <g class="bb-fletch">
          <line x1="-7.5" y1="0" x2="7.5" y2="0" />
          <line x1="0" y1="-7.5" x2="0" y2="7.5" />
        </g>
        <circle r="4" class={`bb-nock bb-nock--${arrow.seat}`} />
        {arrow.sudden ? <circle r="7.5" class="bb-sudden" /> : null}
        {fresh ? <circle r="10" class="bb-latest" /> : null}
      </g>
    </g>
  );
}

/** The sight of the seat that is aiming: a butter ring with a cross, or a faint ring for the rival. */
export function Sight({ at, own }: { at: { x: number; y: number }; own: boolean }) {
  const point = toPicture(at);
  return (
    <g
      transform={`translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`}
      data-testid={own ? "sight" : "rival-sight"}
      data-x={at.x.toFixed(2)}
      data-y={at.y.toFixed(2)}
      class={own ? "bb-sight" : "bb-sight bb-sight--rival"}
    >
      <circle r="12" />
      {own ? (
        <>
          <line x1="-18" y1="0" x2="-6" y2="0" />
          <line x1="6" y1="0" x2="18" y2="0" />
          <line x1="0" y1="-18" x2="0" y2="-6" />
          <line x1="0" y1="6" x2="0" y2="18" />
        </>
      ) : null}
    </g>
  );
}

/** The score of the arrow that just landed, floating above it. */
export function Popup({ arrow, mine }: { arrow: StuckArrow; mine: boolean }) {
  const at = toPicture(arrow);
  const y = Math.max(34, at.y - 16);
  const label = arrow.sudden ? text.closer : arrow.points > 0 ? `+${arrow.points}` : text.miss;
  return (
    <text
      x={at.x}
      y={y}
      text-anchor="middle"
      class={`bb-popup bb-popup--${arrow.seat}${mine ? " bb-popup--mine" : ""}`}
      data-testid="popup"
    >
      {label}
    </text>
  );
}
