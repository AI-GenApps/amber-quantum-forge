import { pushGlim } from "./battle";
import {
  BELL,
  CANNON_Y,
  ENEMY_DAMAGE,
  ENEMY_RADIUS,
  FIXED_ONE,
  GOLEM,
  HERON,
  KNIGHT,
  MAX_FRIENDLY_UNITS,
  NO_CHAMPION,
  TOWER_Y,
  WEAVER,
} from "./constants";
import { hurtEnemy } from "./contacts";
import { type Battle, EV_CHAMPION, EV_QUAKE } from "./types";

/** Champion numbers (`game-design.md` section 7). Speeds are Q8 units per tick. */
const GOLEM_HP = 600;
const GOLEM_RADIUS = 34;
const GOLEM_LIFETIME = 1200;
export const WEAVER_TICKS = 360;
const WEAVER_GLIMS = 40;
const KNIGHT_HP = 250;
const KNIGHT_RADIUS = 22;
const KNIGHT_SPEED = 2048;
export const KNIGHT_LANCE = 1200;
export const BELL_HOLD = 300;
const BELL_Y = 1000;
const BELL_RADIUS = 320;
export const HERON_TICKS = 480;

const note = (b: Battle, kind: number, a: number, c: number): void => {
  if (b.events.length < 4096) b.events.push(EV_CHAMPION, kind, a, c);
};

const near = (dx: number, dy: number, reach: number): boolean => dx * dx + dy * dy <= reach * reach;

/** Releases the equipped champion at the cannon. The caller checked the meter and the slot. */
export const releaseChampion = (b: Battle): void => {
  const kind = b.stats.champion;
  b.charge = 0;
  b.chKind = kind;
  b.chX = b.cx;
  b.chY = (CANNON_Y - 30) * FIXED_ONE;
  b.chT = 0;
  b.chCd = 0;
  b.chHp = kind === GOLEM ? GOLEM_HP : kind === KNIGHT ? KNIGHT_HP : 0;
  for (let j = 0; j < b.ek.length; j += 1) b.ek[j] = 0;
  note(b, kind, b.chX, b.chY);
  if (kind === WEAVER) {
    // Bloom: a fan of glims, half warm and half cool.
    const glimHp = b.stats.glimHp;
    for (let i = 0; i < WEAVER_GLIMS && b.gx.length < MAX_FRIENDLY_UNITS; i += 1) {
      const y = b.chY - (i % 4) * 14 * FIXED_ONE;
      pushGlim(
        b,
        b.cx,
        y,
        y,
        (2 * i - (WEAVER_GLIMS - 1)) * 8,
        -1280,
        glimHp,
        b.level.tint ? i & 1 : 0,
        0,
      );
    }
  }
};

const damageTower = (b: Battle, amount: number): void => {
  b.towerHp -= amount;
};

const clear = (b: Battle): void => {
  b.chKind = NO_CHAMPION;
};

/** One tick of the active champion. */
export const updateChampion = (b: Battle): void => {
  if (b.chKind === NO_CHAMPION) return;
  b.chT += 1;
  const t = b.chT;
  const enemies = b.ex.length;
  switch (b.chKind) {
    case GOLEM: {
      const atTower = b.chY <= (TOWER_Y + 40) * FIXED_ONE;
      if (!atTower) b.chY -= 512;
      if (t % 12 === 0) {
        for (let j = 0; j < enemies; j += 1) {
          if ((b.ehp[j] as number) <= 0) continue;
          const reach = (GOLEM_RADIUS + (ENEMY_RADIUS[b.et[j] as number] as number)) * FIXED_ONE;
          if (!near((b.ex[j] as number) - b.chX, (b.ey[j] as number) - b.chY, reach)) continue;
          b.chHp -= ENEMY_DAMAGE[b.et[j] as number] as number;
          hurtEnemy(b, j, 20, false);
        }
        if (atTower) damageTower(b, 20);
      }
      if (t % 90 === 0) {
        if (b.events.length < 4096) b.events.push(EV_QUAKE, b.chX, b.chY, 150);
        for (let j = 0; j < enemies; j += 1) {
          if ((b.ehp[j] as number) <= 0) continue;
          if (near((b.ex[j] as number) - b.chX, (b.ey[j] as number) - b.chY, 150 * FIXED_ONE)) {
            hurtEnemy(b, j, 30, false);
          }
        }
        if (atTower) damageTower(b, 30);
      }
      if (b.chHp <= 0 || t >= GOLEM_LIFETIME) clear(b);
      break;
    }
    case WEAVER:
      if (t >= WEAVER_TICKS) clear(b);
      break;
    case KNIGHT: {
      b.chY -= KNIGHT_SPEED;
      for (let j = 0; j < enemies; j += 1) {
        if ((b.ehp[j] as number) <= 0 || b.ek[j] === 1) continue;
        const reach = (KNIGHT_RADIUS + (ENEMY_RADIUS[b.et[j] as number] as number)) * FIXED_ONE;
        if (!near((b.ex[j] as number) - b.chX, (b.ey[j] as number) - b.chY, reach)) continue;
        b.ek[j] = 1;
        b.chHp -= ENEMY_DAMAGE[b.et[j] as number] as number;
        hurtEnemy(b, j, 40, false);
      }
      if (b.chHp <= 0) clear(b);
      else if (b.chY <= TOWER_Y * FIXED_ONE) {
        damageTower(b, KNIGHT_LANCE);
        note(b, KNIGHT, b.chX, b.chY);
        clear(b);
      }
      break;
    }
    case BELL: {
      const holdY = BELL_Y * FIXED_ONE;
      if (b.chY > holdY) {
        b.chY = Math.max(holdY, b.chY - 2048);
        break;
      }
      b.chCd += 1;
      const left = BELL_HOLD - b.chCd;
      for (let j = 0; j < enemies; j += 1) {
        if ((b.ehp[j] as number) <= 0) continue;
        if (
          near((b.ex[j] as number) - b.chX, (b.ey[j] as number) - b.chY, BELL_RADIUS * FIXED_ONE)
        ) {
          b.ef[j] = Math.max(b.ef[j] as number, left + 1);
        }
      }
      if (b.chCd >= BELL_HOLD) {
        // The toll: everything the bell froze takes 20, then the freeze ends.
        for (let j = 0; j < enemies; j += 1) {
          if ((b.ef[j] as number) > 0) {
            b.ef[j] = 0;
            hurtEnemy(b, j, 20, false);
          }
        }
        if (b.events.length < 4096) b.events.push(EV_QUAKE, b.chX, b.chY, BELL_RADIUS);
        clear(b);
      }
      break;
    }
    case HERON: {
      if (t % 10 === 0) {
        // The three enemies nearest the cannon line: highest y, ties to the lowest id.
        let a = -1;
        let c = -1;
        let d = -1;
        const better = (j: number, k: number): boolean =>
          k < 0 || (b.ey[j] as number) > (b.ey[k] as number);
        for (let j = 0; j < enemies; j += 1) {
          if ((b.ehp[j] as number) <= 0) continue;
          if (better(j, a)) {
            d = c;
            c = a;
            a = j;
          } else if (better(j, c)) {
            d = c;
            c = j;
          } else if (better(j, d)) d = j;
        }
        for (const j of [a, c, d]) {
          if (j >= 0) {
            note(b, HERON, b.ex[j] as number, b.ey[j] as number);
            hurtEnemy(b, j, 20, false);
          }
        }
      }
      if (t >= HERON_TICKS) clear(b);
      break;
    }
    default:
      break;
  }
};
