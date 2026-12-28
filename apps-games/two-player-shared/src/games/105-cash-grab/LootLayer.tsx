import type { Seat } from "@web-games/two-player-core";
import {
  COIN_RADIUS,
  type Finger,
  type LootView,
  NOTE_HEIGHT,
} from "@web-games/two-player-core/games/105-cash-grab";
import { PALETTE } from "../../theme";
import { SEAT_COLOUR } from "./colours";
import { Coin, Note } from "./Loot";

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

export interface LootLayerProps {
  seat: Seat;
  loot: readonly LootView[];
  fingers: readonly Finger[];
  reducedMotion: boolean;
}

/** One piece: a shadow, the drawing, and a ring in the holder's colour while it is held. */
function Piece({
  seat,
  piece,
  reducedMotion,
}: {
  seat: Seat;
  piece: LootView;
  reducedMotion: boolean;
}) {
  const held = piece.holder !== null;
  const colour = piece.holder === "rival" ? SEAT_COLOUR[rivalOf(seat)] : SEAT_COLOUR[seat];
  const radius = piece.kind === "coin" ? COIN_RADIUS + 6 : NOTE_HEIGHT / 2 + 4;
  const claimed = held && !piece.lifted;
  return (
    <g
      data-testid={`loot-${seat}-${piece.id}`}
      data-kind={piece.kind}
      data-x={piece.x}
      data-y={piece.y}
      data-holder={piece.holder ?? "none"}
      data-lifted={piece.lifted ? "true" : "false"}
      transform={`translate(${piece.x} ${piece.y})`}
    >
      <ellipse
        cy={piece.lifted ? 7 : 3}
        rx={piece.kind === "coin" ? COIN_RADIUS : 26}
        ry={piece.kind === "coin" ? COIN_RADIUS * 0.9 : 38}
        fill="#000"
        opacity={piece.lifted ? 0.4 : 0.25}
      />
      <g transform={piece.lifted ? "translate(0 -4)" : undefined}>
        {piece.kind === "coin" ? <Coin /> : <Note />}
      </g>
      {held ? (
        <g data-testid={`loot-ring-${seat}-${piece.id}`}>
          {piece.kind === "coin" ? (
            <circle
              r={radius}
              fill="none"
              stroke={colour}
              stroke-width={2.4}
              stroke-dasharray={claimed ? "5 4" : undefined}
            />
          ) : (
            <rect
              x={-30}
              y={-radius}
              width={60}
              height={radius * 2}
              rx={12}
              fill="none"
              stroke={colour}
              stroke-width={2.4}
              stroke-dasharray={claimed ? "5 4" : undefined}
            />
          )}
          {claimed && !reducedMotion ? (
            <circle r={4} fill={PALETTE.butter} class="cash__pulse" />
          ) : null}
        </g>
      ) : null}
      {!held && piece.dropped ? <circle r={2.4} cy={-radius + 2} fill={PALETTE.mist} /> : null}
    </g>
  );
}

/** Every piece on the table, then this seat's own fingers on top. */
export function LootLayer({ seat, loot, fingers, reducedMotion }: LootLayerProps) {
  return (
    <g data-testid={`loot-layer-${seat}`}>
      {loot.map((piece) => (
        <Piece key={piece.id} seat={seat} piece={piece} reducedMotion={reducedMotion} />
      ))}
      {fingers.map((finger) => (
        <g
          key={finger.id}
          data-testid={`finger-${seat}-${finger.id}`}
          transform={`translate(${finger.x} ${finger.y})`}
        >
          <circle r={13} fill={SEAT_COLOUR[seat]} opacity={0.28} />
          <circle r={4} fill={PALETTE.paper} opacity={0.9} />
        </g>
      ))}
    </g>
  );
}
