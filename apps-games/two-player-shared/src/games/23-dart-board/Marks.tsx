import type { Throw } from "@web-games/two-player-core/games/23-dart-board";
import { toPicture } from "./geometry";
import { popupText } from "./labels";

/**
 * A dart in the board: the tip at the landing point, a short barrel and a flight in the colour of
 * the seat that threw it. A dart of a busted turn is faded and crossed out.
 */
export function StuckDart({
  dart,
  fresh,
  still,
  voided,
}: {
  dart: Pick<Throw, "index" | "seat" | "x" | "y" | "value" | "sudden">;
  fresh: boolean;
  still: boolean;
  voided: boolean;
}) {
  const at = toPicture(dart);
  const classes = ["db-dart"];
  if (fresh && !still) classes.push("db-dart--land");
  if (voided) classes.push("db-dart--void");
  return (
    <g
      transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`}
      data-testid={`dart-${dart.index}`}
      data-seat={dart.seat}
      data-value={dart.value}
      data-void={voided ? "true" : "false"}
    >
      <g class={classes.join(" ")}>
        <line x1="0" y1="0" x2="13" y2="-17" class="db-dart__shaft" />
        <circle r="2.2" class="db-dart__tip" />
        <path
          d="M10 -13 L21 -18 L19 -26 L13 -21 L9 -26 Z"
          class={`db-dart__flight db-dart__flight--${dart.seat}`}
        />
        {dart.sudden ? <circle r="8" class="db-sudden" /> : null}
        {voided ? <path d="M-6 -6 L6 6 M6 -6 L-6 6" class="db-dart__cross" /> : null}
        {fresh ? <circle r="10" class="db-latest" /> : null}
      </g>
    </g>
  );
}

/** The sight: a ring with a dot for the aiming seat, a faint dashed ring on the board of the waiting seat. */
export function Sight({ at, own }: { at: { x: number; y: number }; own: boolean }) {
  const place = toPicture(at);
  return (
    <g
      transform={`translate(${place.x.toFixed(1)} ${place.y.toFixed(1)})`}
      data-testid={own ? "sight" : "rival-sight"}
      data-x={at.x.toFixed(2)}
      data-y={at.y.toFixed(2)}
      class={own ? "db-sight" : "db-sight db-sight--rival"}
    >
      <circle r="13" class="db-sight__halo" />
      <circle r="13" class="db-sight__ring" />
      {own ? <circle r="2.4" class="db-sight__dot" /> : null}
    </g>
  );
}

/** What the dart that just landed scored, floating above it. */
export function Popup({ dart, mine }: { dart: Throw; mine: boolean }) {
  const at = toPicture(dart);
  const y = Math.max(34, at.y - 40);
  return (
    <text
      x={Math.min(330, Math.max(60, at.x))}
      y={y}
      text-anchor="middle"
      class={`db-popup db-popup--${dart.seat}${mine ? " db-popup--mine" : ""}`}
      data-testid="popup"
    >
      {popupText(dart)}
    </text>
  );
}
