/**
 * Mini Soccer in world units, y growing downwards. The pitch is 100 wide and 180 high; seat 1
 * defends the bottom goal, seat 2 the top one. Every view is turned into the seat's own frame
 * (own goal at the bottom), so one bot and one view serve both seats.
 */
export const PITCH_WIDTH = 100;
export const PITCH_HEIGHT = 180;
export const CENTER_X = PITCH_WIDTH / 2;
export const CENTER_Y = PITCH_HEIGHT / 2;

export const DT = 1 / 60;
export const SUBSTEPS = 3;
export const SUB_DT = DT / SUBSTEPS;

/** Goal mouths: 32 wide, centred, with a net pocket 8 deep behind the line. */
export const GOAL_WIDTH = 32;
export const GOAL_LEFT = CENTER_X - GOAL_WIDTH / 2;
export const GOAL_RIGHT = CENTER_X + GOAL_WIDTH / 2;
export const POCKET_DEPTH = 8;

export const PLAYER_RADIUS = 7;
export const PLAYER_MASS = 5;
export const PLAYER_SPEED = 52;
export const PLAYER_ACCEL = 260;
export const PLAYER_BRAKE = 180;
export const PLAYER_BOUNCE = 0.5;

export const KEEPER_RADIUS = 6;
export const KEEPER_SPEED = 38;
/** The keeper follows the ball's x as it was 0.15 s ago. */
export const KEEPER_LAG_TICKS = 9;
/** The keeper's row: its edge touches the goal line. */
export const KEEPER_Y = KEEPER_RADIUS;

export const BALL_RADIUS = 3.5;
export const BALL_DECEL = 24;
export const BALL_REST_SPEED = 2;
export const BALL_MAX_SPEED = 140;
export const WALL_BOUNCE = 0.7;
export const KICK_BOUNCE = 0.6;
/** Running through the ball at over 20 units a second strikes it with this extra push. */
export const NUDGE_FROM_SPEED = 20;
export const NUDGE_SPEED = 30;

/** Where the pieces start (seat 1's frame; seat 2 is a half turn). */
export const FIELD_START_Y = 130;
export const KICKOFF_NUDGE = 10;
export const PAUSE_TICKS = 90;

/** 90 s of play, then up to 20 s of golden goal. */
export const MATCH_TICKS = 90 * 60;
export const OVERTIME_TICKS = 20 * 60;
