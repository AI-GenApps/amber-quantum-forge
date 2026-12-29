import type { Seat } from "@web-games/two-player-core";
import {
  BACK_ZONE,
  NET_Y,
  TABLE_LENGTH,
  TABLE_WIDTH,
} from "@web-games/two-player-core/games/102-table-tennis";
import { SEAT_COLOUR } from "./colours";
import { type TableFrame, VIEW_LEFT, VIEW_RIGHT, VIEW_TOP } from "./frame";

const FLOOR = "#EADDB9";
const FLOOR_BACK = "#DCCB9D";
const FELT = "#2F9C6E";
const FELT_LIGHT = "#3BAE7E";
const EDGE = "#F1F8EA";

/**
 * The net is the score bar between the two halves: a striped band in each half would read as two
 * nets. Each half draws only its half of the two posts, cut off where the bar begins.
 */
function Net({ online }: { online: boolean }) {
  const y = online ? NET_Y : VIEW_TOP;
  return (
    <g data-testid="net">
      {online && (
        <g>
          <line x1={-4} x2={TABLE_WIDTH + 4} y1={y} y2={y} stroke="#4C547A" stroke-width="4" />
          <line
            x1={-4}
            x2={TABLE_WIDTH + 4}
            y1={y}
            y2={y}
            stroke={EDGE}
            stroke-width="2"
            stroke-dasharray="1 1"
          />
        </g>
      )}
      <circle cx={-4} cy={y} r={3.2} fill="#4C547A" />
      <circle cx={TABLE_WIDTH + 4} cy={y} r={3.2} fill="#4C547A" />
    </g>
  );
}

/** The sand floor, the rounded table with its light border and lines, and the net. */
export function Table({
  seat,
  frame,
  online = false,
}: {
  online?: boolean;
  seat: Seat;
  frame: TableFrame;
}) {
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
      <Net online={online} />
    </g>
  );
}
