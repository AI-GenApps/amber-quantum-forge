import type { PerSeat, Seat } from "../../match/seats";
import {
  ACCEL,
  CARRY_SPEED,
  COURT_L,
  COURT_W,
  DT,
  MID_Y,
  PLAYER_R,
  PLAYER_SPEED,
} from "./constants";
import type { Player } from "./types";

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Is `y` inside the half `seat` owns (seat 1 from the centre line down, seat 2 above)? */
export const inOwnHalf = (seat: Seat, y: number): boolean =>
  seat === "p1" ? y >= MID_Y : y < MID_Y;

const approach = (v: number, target: number): number => {
  const gap = target - v;
  return Math.abs(gap) <= ACCEL * DT ? target : v + Math.sign(gap) * ACCEL * DT;
};

/** Keeps a player on the court, and a player without the ball (not walking home) in its own half. */
export const confine = (seat: Seat, player: Player, carrying: boolean): Player => {
  const x = clamp(player.x, PLAYER_R, COURT_W - PLAYER_R);
  const y = clamp(player.y, PLAYER_R, COURT_L - PLAYER_R);
  const home =
    carrying || !inOwnHalf(seat, player.y)
      ? y
      : seat === "p1"
        ? Math.max(y, MID_Y)
        : Math.min(y, MID_Y - 0.001);
  return {
    ...player,
    x,
    y: home,
    vx: x === player.x ? player.vx : 0,
    vy: home === player.y ? player.vy : 0,
  };
};

/**
 * One step of a player: its velocity moves toward the stick's target (a carrier is slower), and a
 * player left in the rival's half without the ball walks home.
 */
export const movePlayer = (seat: Seat, player: Player, carrying: boolean): Player => {
  const speed = carrying ? CARRY_SPEED : PLAYER_SPEED;
  const lost = !carrying && !inOwnHalf(seat, player.y);
  const vx = approach(player.vx, player.sx * speed);
  const vy = approach(
    player.vy,
    lost ? (seat === "p1" ? PLAYER_SPEED : 0 - PLAYER_SPEED) : player.sy * speed,
  );
  return confine(
    seat,
    { ...player, x: player.x + vx * DT, y: player.y + vy * DT, vx, vy },
    carrying,
  );
};

/** Two players that overlap are pushed apart by half the overlap each. */
export const separate = (players: PerSeat<Player>): PerSeat<Player> => {
  const { p1: a, p2: b } = players;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const gap = Math.hypot(dx, dy);
  const overlap = 2 * PLAYER_R - gap;
  if (overlap <= 0) return players;
  // exactly on top of each other: push along the court
  const ux = gap === 0 ? 0 : dx / gap;
  const uy = gap === 0 ? 1 : dy / gap;
  const push = overlap / 2;
  return {
    p1: { ...a, x: a.x - ux * push, y: a.y - uy * push },
    p2: { ...b, x: b.x + ux * push, y: b.y + uy * push },
  };
};
