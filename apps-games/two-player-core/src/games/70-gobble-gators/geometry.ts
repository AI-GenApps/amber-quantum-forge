import type { Seat } from "../../match/seats";
import { CENTRE_Y, REST_SPEED, TABLE_HEIGHT, TABLE_WIDTH } from "./config";
import type { Ball } from "./types";

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The bottom half (y at or below the centre line) is seat 1's, the top half seat 2's. */
export const halfOfY = (y: number): Seat => (y >= CENTRE_Y ? "p1" : "p2");

/** A point in a seat's own frame: seat 2 sees the table turned half a turn. */
export const toSeatFrame = (seat: Seat, point: Point): Point =>
  seat === "p1" ? point : { x: TABLE_WIDTH - point.x, y: TABLE_HEIGHT - point.y };

export const isResting = (ball: Ball): boolean => Math.hypot(ball.vx, ball.vy) < REST_SPEED;
