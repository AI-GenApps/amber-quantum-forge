/** Cop and Robber numbers. Distances are room units, time is in 60 Hz steps. */
export const ROOM_W = 100;
export const ROOM_H = 160;

/** Two solid plants, the only cover. The room is symmetric by a half turn. */
export const PLANT_R = 12;
export const PLANTS = [
  { x: 50, y: 36 },
  { x: 50, y: 124 },
] as const;

/** The role, not the seat, decides the corner. */
export const ROBBER_START = { x: 14, y: 14 } as const;
export const COP_START = { x: 86, y: 146 } as const;

export const ROBBER_R = 4;
export const COP_R = 5;
/** Top speeds in units per second; the robber is slowed inside the cone. */
export const ROBBER_SPEED = 34;
export const ROBBER_SLOWED = 26;
export const COP_SPEED = 35;

/** The flashlight: 50 degrees wide, 38 long, turning at 270 degrees per second. */
export const CONE_HALF = (25 * Math.PI) / 180;
export const CONE_LEN = 38;
export const TURN_PER_STEP = (270 * Math.PI) / 180 / 60;
/** A stick shorter than this does not turn the light. */
export const STICK_DEAD = 0.05;

export const MAX_COINS = 4;
/** A coin is placed at least this far from the plants' surface and from both actors. */
export const COIN_GAP = 14;
export const COIN_SPACING = 10;
export const COIN_MARGIN = 8;
export const COIN_PICK_R = 6;
export const COIN_RESPAWN_TICKS = 36;
export const SEQUENCE_LENGTH = 48;

/** The cop touches the robber: centre distance under this. */
export const CATCH_R = 9;

/** 25 s legs and a 2 s pause with the role swap. */
export const LEG_TICKS = 1500;
export const SWAP_TICKS = 120;
