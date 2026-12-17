import type { Seat } from "@web-games/two-player-core";
import {
  BACK_ZONE,
  NET_Y,
  TABLE_LENGTH,
  TABLE_WIDTH,
} from "@web-games/two-player-core/games/102-table-tennis";
import { SEAT_COLOUR } from "./colours";
import { type TableFrame, VIEW_LEFT, VIEW_RIGHT } from "./frame";

const FLOOR = "#EADDB9";
const FLOOR_BACK = "#DCCB9D";
const FELT = "#2F9C6E";
const FELT_LIGHT = "#3BAE7E";
const EDGE = "#F1F8EA";

const NET_STRIPES = 26;

/** The net: a low striped band across the table with a post at each end. */
function Net() {
  const left = -4;
  const width = TABLE_WIDTH + 8;
  const stripe = width / NET_STRIPES;
  return (
    <g data-testid="net">
      <rect x={left} y={NET_Y - 0.4} width={width} height={4} rx={1} fill="#000" opacity={0.18} />
      <rect x={left} y={NET_Y - 1.8} width={width} height={3.2} rx={0.8} fill="#fff" />
      {Array.from({ length: NET_STRIPES / 2 }, (_, i) => (
        <rect
          key={i}
          x={left + stripe * (2 * i + 1)}
          y={NET_Y - 1.8}
          width={stripe}
          height={3.2}
          fill="#8A93B5"
          opacity={0.55}
        />
      ))}
      <circle cx={left} cy={NET_Y} r={1.8} fill="#4C547A" />
      <circle cx={left + width} cy={NET_Y} r={1.8} fill="#4C547A" />
    </g>
  );
}

/** The sand floor, the rounded table with its light border and lines, and the net. */
export function Table({ seat, frame }: { seat: Seat; frame: TableFrame }) {
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  const w = frame.width / frame.scale;
  const h = frame.height / frame.scale;
  return (
    <g data-testid="table">
      <rect x={frame.x0 - 1} y={frame.y0 - 1} width={w + 2} height={h + 2} fill={FLOOR} />
      <rect
        x={VIEW_LEFT - 20}
        y={TABLE_LENGTH}
        width={VIEW_RIGHT - VIEW_LEFT + 40}
        height={BACK_ZONE + 30}
        fill={FLOOR_BACK}
      />
      <rect
        x={-1.5}
        y={1.2}
        width={TABLE_WIDTH + 3}
        height={TABLE_LENGTH + 3}
        rx={5}
        fill="#000"
        opacity={0.2}
      />
      <rect
        x={-1.5}
        y={-1.5}
        width={TABLE_WIDTH + 3}
        height={TABLE_LENGTH + 3}
        rx={5}
        fill={EDGE}
      />
      <rect x={0} y={0} width={TABLE_WIDTH} height={TABLE_LENGTH} rx={3.5} fill={FELT} />
      <rect
        x={0}
        y={NET_Y}
        width={TABLE_WIDTH}
        height={TABLE_LENGTH - NET_Y}
        rx={3.5}
        fill={FELT_LIGHT}
        opacity={0.5}
      />
      <rect
        x={2.5}
        y={2.5}
        width={TABLE_WIDTH - 5}
        height={TABLE_LENGTH - 5}
        rx={2}
        fill="none"
        stroke="#fff"
        stroke-width={0.6}
        opacity={0.75}
      />
      <line
        x1={TABLE_WIDTH / 2}
        x2={TABLE_WIDTH / 2}
        y1={2.5}
        y2={TABLE_LENGTH - 2.5}
        stroke="#fff"
        stroke-width={0.7}
        opacity={0.8}
      />
      <rect
        x={14}
        y={TABLE_LENGTH - 3.4}
        width={TABLE_WIDTH - 28}
        height={2}
        rx={1}
        fill={SEAT_COLOUR[seat]}
      />
      <rect x={14} y={1.4} width={TABLE_WIDTH - 28} height={2} rx={1} fill={SEAT_COLOUR[rival]} />
      <Net />
    </g>
  );
}
