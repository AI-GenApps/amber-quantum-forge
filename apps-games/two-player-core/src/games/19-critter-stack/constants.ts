/**
 * The stack world, in units, y growing downwards. The platform top sits at y = 100; a piece whose
 * centre falls below FALL_Y has gone over the edge. One fixed step is 1/60 s.
 */
export const WORLD_WIDTH = 120;
export const PLATFORM_LEFT = 32;
export const PLATFORM_RIGHT = 88;
export const PLATFORM_TOP = 100;
export const PLATFORM_THICKNESS = 5;
export const FALL_Y = 112;
export const GRAVITY = 60;
export const FRICTION = 0.6;
export const RESTITUTION = 0.1;
export const SUBSTEPS = 2;
export const DT = 1 / 60;

/** The hovering piece sits this far above the highest point of the tower. */
export const HOVER_GAP = 28;
/** The hover x range, and how fast the piece slides, in units per second. */
export const HOVER_MIN_X = 20;
export const HOVER_MAX_X = 100;
export const SLIDE_SPEED = 80;
export const TURN_STEPS = 8 * 60;
/** Every piece below this speed for this long, or the cap below, ends a settle. */
export const CALM_SPEED = 1.5;
export const CALM_STEPS = 36;
export const SETTLE_CAP_STEPS = 4 * 60;
/** A tower this tall without a fall is a drawn replay. */
export const PIECE_CAP = 24;
export const TURN_ANGLE_STEPS = 8;
export const MAX_SPEED = 200;
