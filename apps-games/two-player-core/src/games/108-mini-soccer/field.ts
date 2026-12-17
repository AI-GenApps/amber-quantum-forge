import { GOAL_LEFT, GOAL_RIGHT, PITCH_HEIGHT, PITCH_WIDTH, POCKET_DEPTH } from "./constants";

export interface Wall {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
}

const wall = (ax: number, ay: number, bx: number, by: number): Wall => ({ ax, ay, bx, by });

/** What closes the pitch for the ball: the sides, the end lines either side of each mouth, the nets. */
export const WALLS: readonly Wall[] = [
  wall(0, 0, 0, PITCH_HEIGHT),
  wall(PITCH_WIDTH, 0, PITCH_WIDTH, PITCH_HEIGHT),
  wall(0, PITCH_HEIGHT, GOAL_LEFT, PITCH_HEIGHT),
  wall(GOAL_RIGHT, PITCH_HEIGHT, PITCH_WIDTH, PITCH_HEIGHT),
  wall(0, 0, GOAL_LEFT, 0),
  wall(GOAL_RIGHT, 0, PITCH_WIDTH, 0),
  wall(GOAL_LEFT, PITCH_HEIGHT, GOAL_LEFT, PITCH_HEIGHT + POCKET_DEPTH),
  wall(GOAL_RIGHT, PITCH_HEIGHT, GOAL_RIGHT, PITCH_HEIGHT + POCKET_DEPTH),
  wall(GOAL_LEFT, PITCH_HEIGHT + POCKET_DEPTH, GOAL_RIGHT, PITCH_HEIGHT + POCKET_DEPTH),
  wall(GOAL_LEFT, 0, GOAL_LEFT, -POCKET_DEPTH),
  wall(GOAL_RIGHT, 0, GOAL_RIGHT, -POCKET_DEPTH),
  wall(GOAL_LEFT, -POCKET_DEPTH, GOAL_RIGHT, -POCKET_DEPTH),
];
