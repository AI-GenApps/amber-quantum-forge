import {
  AIM_MAX,
  type Battle,
  CANNON_MAX_X,
  CANNON_MIN_X,
  CANNON_SPEED,
  FIXED_ONE,
  type Input,
} from "@web-games/crowd-cannon-core";
import { fitArena } from "../arena/layout";
import { ESCAPE_ENABLED } from "../portal/flag";

/** Like the bots and the recorded log, the player is read every third tick (20 Hz). */
export const SAMPLE_TICKS = 3;

const SPAN = CANNON_MAX_X - CANNON_MIN_X;

/** Arena x in units to the quantised aim 0..1023 the core replays. */
export const aimFromArenaX = (x: number): number =>
  Math.max(0, Math.min(AIM_MAX, Math.round(((x - CANNON_MIN_X) * AIM_MAX) / SPAN)));

/** The aim that would put the cannon at `cx` (Q8 fixed point). */
export const aimOfCannon = (cx: number): number => aimFromArenaX(cx / FIXED_ONE);

/** How far a held arrow key moves the aim per sample: exactly the cannon's top speed. */
export const KEY_AIM_STEP = Math.round((SAMPLE_TICKS * CANNON_SPEED * AIM_MAX) / SPAN);

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Arena x in units under a pointer at `clientX`, for an arena host of `rect` (letterboxed and centred). */
export const arenaXFromPointer = (clientX: number, rect: Rect): number => {
  const layout = fitArena(rect.width, rect.height);
  return (clientX - rect.left - layout.offsetX) / layout.scale;
};

const LEFT_KEYS = new Set(["ArrowLeft", "a", "A"]);
const RIGHT_KEYS = new Set(["ArrowRight", "d", "D"]);
const CHAMPION_KEYS = new Set([" ", "Spacebar", "Enter"]);
const SWAP_KEYS = new Set(["s", "S", "q", "Q", "Shift"]);

/** What a key press means in the battle. */
export type KeyAction = "left" | "right" | "champion" | "swap" | "pause" | null;

export const keyAction = (key: string): KeyAction => {
  if (LEFT_KEYS.has(key)) return "left";
  if (RIGHT_KEYS.has(key)) return "right";
  if (CHAMPION_KEYS.has(key)) return "champion";
  if (SWAP_KEYS.has(key)) return "swap";
  // Escape pauses everywhere but in the Playgama build, which must ignore it (its rule 1.5.2).
  if ((key === "Escape" && ESCAPE_ENABLED) || key === "p" || key === "P") return "pause";
  return null;
};

/**
 * The human player's input. Pointer and keys only change a target; `read` turns it into the
 * per-tick `Input`, sampled every {@link SAMPLE_TICKS} ticks with taps latched until the next sample,
 * so a whole run fits the replay limit.
 */
export class HumanInput {
  private aim = -1;
  private held = 512;
  private left = false;
  private right = false;
  private champion = false;
  private swap = false;
  /** True once the player moved the aim by hand (the tutorial listens for it). */
  moved = false;

  setAim(aimX: number): void {
    this.aim = Math.max(0, Math.min(AIM_MAX, Math.round(aimX)));
    this.moved = true;
  }

  pointerTo(clientX: number, rect: Rect): void {
    this.setAim(aimFromArenaX(arenaXFromPointer(clientX, rect)));
  }

  key(action: KeyAction, down: boolean): void {
    if (action === "left") this.left = down;
    else if (action === "right") this.right = down;
    else if (down && action === "champion") this.champion = true;
    else if (down && action === "swap") this.swap = true;
  }

  tapChampion(): void {
    this.champion = true;
  }

  tapSwap(): void {
    this.swap = true;
  }

  /** The input of the current tick of `battle`. */
  read = (battle: Battle): Input => {
    if (this.aim < 0) this.aim = aimOfCannon(battle.cx);
    if (battle.tick % SAMPLE_TICKS !== 0) {
      return { aimX: this.held, fireChampion: false, swap: false };
    }
    if (this.left !== this.right) {
      this.aim = Math.max(
        0,
        Math.min(AIM_MAX, this.aim + (this.left ? -KEY_AIM_STEP : KEY_AIM_STEP)),
      );
      this.moved = true;
    }
    this.held = this.aim;
    const input = { aimX: this.held, fireChampion: this.champion, swap: this.swap };
    this.champion = false;
    this.swap = false;
    return input;
  };
}

/** The landscape layout (the same switch as the stylesheet): HUD panels beside the arena. */
export const LANDSCAPE_QUERY = "(min-aspect-ratio: 6/5)";

/**
 * Whether a pointer event moves the aim. Touch and pen aim while pressed (and on the press); a mouse
 * aims on hover too, as before, except in the landscape layout, where hovering over the side panels
 * must not drag the horn to the arena's edge: there it aims over the arena or while a button is held.
 */
export const pointerAims = (event: {
  readonly pointerType: string;
  readonly buttons: number;
  readonly type: string;
  readonly overArena: boolean;
  readonly landscape: boolean;
}): boolean => {
  if (event.pointerType !== "mouse") return event.buttons !== 0 || event.type === "pointerdown";
  if (event.buttons !== 0 || !event.landscape) return true;
  return event.overArena;
};
