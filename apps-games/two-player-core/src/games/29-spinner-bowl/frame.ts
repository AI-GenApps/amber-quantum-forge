import type { Seat } from "../../match/seats";
import type { Vec } from "./types";

/**
 * Seat frame to world frame and back. Seat 1 is the world frame; seat 2 sits at the top turned a
 * half turn, so both x and y flip. The map is its own inverse.
 */
export const turn = (seat: Seat, v: Vec): Vec => (seat === "p1" ? v : { x: -v.x, y: -v.y });
